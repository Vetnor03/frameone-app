#include "FirmwareUpdater.h"

#include <WiFi.h>
#include <HTTPClient.h>
#include <Update.h>
#include <ArduinoJson.h>
#include <WiFiClientSecure.h>
#include <esp_ota_ops.h>

#include "DeviceIdentity.h"
#include "BackendTrust.h"

// =========================
// Tunables
// =========================
const unsigned long FirmwareUpdater::CHECK_INTERVAL_MS   = 6UL * 60UL * 60UL * 1000UL; // 6h
const unsigned long FirmwareUpdater::RETRY_AFTER_FAIL_MS = 30UL * 60UL * 1000UL;       // 30m
const unsigned long FirmwareUpdater::BOOT_DELAY_MS       = 45UL * 1000UL;               // wait a bit after boot

// =========================
// Static state
// =========================
String FirmwareUpdater::_baseUrl = "";
String FirmwareUpdater::_fwVersion = "";

bool FirmwareUpdater::_started = false;
bool FirmwareUpdater::_busy = false;
bool FirmwareUpdater::_forceCheck = false;
bool FirmwareUpdater::_bootCheckDone = false;

unsigned long FirmwareUpdater::_nextCheckMs = 0;
unsigned long FirmwareUpdater::_lastAttemptMs = 0;

// =========================
// Public API
// =========================
void FirmwareUpdater::begin(const char* baseUrl, const char* fwVersion) {
  _baseUrl = baseUrl ? String(baseUrl) : String("");
  _fwVersion = fwVersion ? String(fwVersion) : String("");
  _started = true;
  _busy = false;
  _forceCheck = false;
  _bootCheckDone = false;
  _lastAttemptMs = 0;

  // First boot check happens after a short delay so WiFi/time/first render can settle.
  _nextCheckMs = millis() + BOOT_DELAY_MS;

  log("begin() current FW = " + _fwVersion);
}

FirmwareUpdater::CheckResult FirmwareUpdater::loop() {
  if (!_started || _busy || !shouldCheckNow()) return CheckResult::NotRun;
  return performCheck();
}

const char* FirmwareUpdater::resultLabel(CheckResult result) {
  switch (result) {
    case CheckResult::UpToDate: return "up_to_date";
    case CheckResult::ManifestFailed: return "manifest_failed";
    case CheckResult::InvalidManifest: return "invalid_manifest";
    case CheckResult::DownloadFailed: return "download_failed";
    case CheckResult::InsufficientSpace: return "insufficient_space";
    case CheckResult::WriteFailed: return "write_failed";
    case CheckResult::InstallFailed: return "install_failed";
    case CheckResult::Installed: return "installed_pending_reboot";
    default: return "not_run";
  }
}

void FirmwareUpdater::requestCheckNow() {
  _forceCheck = true;
}

bool FirmwareUpdater::isBusy() {
  return _busy;
}

unsigned long FirmwareUpdater::nextCheckAtMs() {
  return _nextCheckMs;
}

// =========================
// Core
// =========================
bool FirmwareUpdater::shouldCheckNow() {
  if (!WiFi.isConnected()) return false;

  const unsigned long now = millis();

  if (_forceCheck) return true;

  // millis-safe
  if ((long)(now - _nextCheckMs) >= 0) return true;

  return false;
}

FirmwareUpdater::CheckResult FirmwareUpdater::performCheck() {
  _busy = true;
  _forceCheck = false;
  _lastAttemptMs = millis();
  log("checking backend for firmware...");

  String latestVersion;
  bool updateAvailable = false;
  String binUrl;
  CheckResult result = CheckResult::ManifestFailed;

  if (!fetchManifest(latestVersion, updateAvailable, binUrl)) {
    log("manifest check failed");
  } else {
    int major, minor, patch;
    const bool validVersions =
      parseVersionTriplet(_fwVersion, major, minor, patch) &&
      parseVersionTriplet(latestVersion, major, minor, patch);
    const bool newer = validVersions && isNewerVersion(_fwVersion, latestVersion);
    log("manifest latest_version=" + latestVersion + " update_available=" + String(updateAvailable ? "true" : "false"));
    if (!validVersions || (updateAvailable && (!newer || binUrl.length() == 0 ||
                                                !BackendTrust::isTrustedBackendUrl(binUrl)))) {
      log("invalid OTA offer");
      result = CheckResult::InvalidManifest;
    } else if (!updateAvailable) {
      // A staged rollout may deliberately withhold a newer version.
      result = CheckResult::UpToDate;
      _bootCheckDone = true;
    } else {
      log("OTA available -> " + binUrl);
      result = installFromUrl(binUrl);
    }
  }

  scheduleNext(result == CheckResult::UpToDate || result == CheckResult::Installed
    ? CHECK_INTERVAL_MS : RETRY_AFTER_FAIL_MS);
  _busy = false;
  log(String("result=") + resultLabel(result));
  return result;
}

bool FirmwareUpdater::fetchManifest(String& latestVersion, bool& updateAvailable, String& binUrl) {
  latestVersion = "";
  updateAvailable = false;
  binUrl = "";

  if (_baseUrl.length() == 0) {
    log("baseUrl empty");
    return false;
  }

  if (_fwVersion.length() == 0) {
    log("fwVersion empty");
    return false;
  }

  HTTPClient http;
  WiFiClientSecure secureClient;

  String url = _baseUrl;
  if (url.endsWith("/")) url.remove(url.length() - 1);

  url += "/api/device/firmware";
  url += "?device_id=" + DeviceIdentity::getDeviceId();
  url += "&current_version=" + _fwVersion;

  log("GET " + url);

  if (!BackendTrust::isTrustedBackendUrl(url) || !BackendTrust::ensureClock()) {
    log("manifest: trusted HTTPS origin or TLS clock unavailable");
    return false;
  }
  BackendTrust::configure(secureClient);

  http.setConnectTimeout(12000);
  http.setTimeout(15000);
  http.setReuse(false);
  // A redirect must not move the manifest/credentials to an untrusted host.
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);

  if (!http.begin(secureClient, url)) {
    log("http.begin() failed for manifest");
    return false;
  }

  http.addHeader("Accept", "application/json");
  http.addHeader("Cache-Control", "no-cache");
  http.addHeader("Accept-Encoding", "identity");

  const int code = http.GET();
  log("manifest HTTP code=" + String(code));

  if (code != HTTP_CODE_OK) {
    String body = http.getString();
    if (body.length() > 0) {
      log("manifest response bytes=" + String(body.length()));
    }
    http.end();
    return false;
  }

  String body = http.getString();
  http.end();

  log("manifest response bytes=" + String(body.length()));

  if (body.length() == 0) {
    log("manifest body empty");
    return false;
  }

  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, body);

  if (err) {
    log(String("manifest JSON parse failed: ") + err.c_str());
    return false;
  }

  if (!doc["latest_version"].is<const char*>() || !doc["update_available"].is<bool>()) {
    log("manifest missing or invalid required fields");
    return false;
  }
  latestVersion   = doc["latest_version"].as<const char*>();
  updateAvailable = doc["update_available"].as<bool>();
  binUrl          = doc["url"] | "";

  log("manifest latest_version=" + latestVersion);
  log(String("manifest update_available=") + (updateAvailable ? "true" : "false"));
  log("manifest url=" + binUrl);

  if (latestVersion.length() == 0) {
    log("manifest missing latest_version");
    return false;
  }

  return true;
}

FirmwareUpdater::CheckResult FirmwareUpdater::installFromUrl(const String& url) {
  if (url.length() == 0) return CheckResult::DownloadFailed;
  if (!WiFi.isConnected()) return CheckResult::DownloadFailed;

  if (!BackendTrust::isTrustedBackendUrl(url) || !BackendTrust::ensureClock()) {
    log("bin: trusted HTTPS origin or TLS clock unavailable");
    return CheckResult::DownloadFailed;
  }

  HTTPClient http;
  WiFiClientSecure secureClient;
  BackendTrust::configure(secureClient);

  http.setConnectTimeout(15000);
  http.setTimeout(30000);
  http.setReuse(false);
  // Refuse redirects to unverified firmware URLs.
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);

  if (!http.begin(secureClient, url)) {
    log("http.begin() failed for bin");
    return CheckResult::DownloadFailed;
  }

  http.addHeader("Accept", "application/octet-stream");
  http.addHeader("Cache-Control", "no-cache");
  http.addHeader("Accept-Encoding", "identity");

  const int code = http.GET();
  if (code != HTTP_CODE_OK) {
    log("bin HTTP code=" + String(code));
    http.end();
    return CheckResult::DownloadFailed;
  }

  const int contentLength = http.getSize();
  if (contentLength <= 0) {
    log("server did not provide valid Content-Length");
    http.end();
    return CheckResult::DownloadFailed;
  }

  log("bin size=" + String(contentLength));

  // Inspect the actual inactive app slot. Subtracting a sector from an
  // unsigned free-space estimate can underflow on a non-OTA partition scheme.
  const esp_partition_t* target = esp_ota_get_next_update_partition(nullptr);
  const esp_partition_t* running = esp_ota_get_running_partition();
  if (!target || !running || target->address == running->address ||
      static_cast<size_t>(contentLength) > target->size) {
    log("missing or insufficient inactive OTA partition");
    http.end();
    return CheckResult::InsufficientSpace;
  }
  log("inactive OTA slot bytes=" + String((unsigned long)target->size));

  if (!Update.begin((size_t)contentLength, U_FLASH)) {
    log(String("Update.begin failed: ") + Update.errorString());
    http.end();
    return CheckResult::InstallFailed;
  }

  Update.onProgress([](size_t done, size_t total) {
    static unsigned long lastLog = 0;
    const unsigned long now = millis();
    if (now - lastLog > 1000 || done == total) {
      lastLog = now;
      Serial.printf("[FW] OTA %u / %u (%u%%)\n",
                    (unsigned)done,
                    (unsigned)total,
                    total ? (unsigned)((done * 100U) / total) : 0U);
    }
    delay(1); // yield a bit during long flash
  });

  WiFiClient& stream = http.getStream();

  const size_t written = Update.writeStream(stream);
  if (written != (size_t)contentLength) {
    log("written != contentLength");
    log("written=" + String((unsigned long)written));
    log("expected=" + String(contentLength));
    Update.abort();
    http.end();
    return CheckResult::WriteFailed;
  }

  if (!Update.end()) {
    log(String("Update.end failed: ") + Update.errorString());
    Update.abort();
    http.end();
    return CheckResult::InstallFailed;
  }

  if (!Update.isFinished()) {
    log("Update not finished");
    Update.abort();
    http.end();
    return CheckResult::InstallFailed;
  }

  http.end();

  log("OTA slot finalized; reboot required");
  return CheckResult::Installed;
}

// =========================
// Helpers
// =========================
bool FirmwareUpdater::isNewerVersion(const String& currentVersion, const String& latestVersion) {
  int cMaj = 0, cMin = 0, cPat = 0;
  int lMaj = 0, lMin = 0, lPat = 0;

  const bool cOk = parseVersionTriplet(currentVersion, cMaj, cMin, cPat);
  const bool lOk = parseVersionTriplet(latestVersion, lMaj, lMin, lPat);

  // Reject malformed offers. Never interpret a different arbitrary string
  // as a newer firmware version.
  if (!cOk || !lOk) return false;

  if (lMaj != cMaj) return lMaj > cMaj;
  if (lMin != cMin) return lMin > cMin;
  return lPat > cPat;
}

bool FirmwareUpdater::parseVersionTriplet(const String& s, int& major, int& minor, int& patch) {
  major = minor = patch = 0;

  String t = s;
  t.trim();
  if (t.startsWith("v") || t.startsWith("V")) {
    t.remove(0, 1);
  }

  int firstDot = t.indexOf('.');
  if (firstDot < 0) return false;

  int secondDot = t.indexOf('.', firstDot + 1);
  if (secondDot < 0) return false;

  const String a = t.substring(0, firstDot);
  const String b = t.substring(firstDot + 1, secondDot);
  const String c = t.substring(secondDot + 1);

  const String parts[] = {a, b, c};
  for (const auto& part : parts) {
    if (part.length() == 0 || part.length() > 9) return false;
    if (part.length() > 1 && part[0] == '0') return false;
    for (unsigned int i = 0; i < part.length(); ++i)
      if (part[i] < '0' || part[i] > '9') return false;
  }

  major = a.toInt();
  minor = b.toInt();
  patch = c.toInt();
  return true;
}

void FirmwareUpdater::scheduleNext(unsigned long msFromNow) {
  _nextCheckMs = millis() + msFromNow;
}

void FirmwareUpdater::log(const String& msg) {
  Serial.println("[FW] " + msg);
}