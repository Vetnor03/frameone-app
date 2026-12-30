#include "Config.h"
#include "Types.h"
#include "BackendApi.h"
#include "ScreenPairing.h"
#include "DeviceIdentity.h"
#include "WiFiManager.h"
#include "ProvisioningPortal.h"
#include "NetClient.h"
#include "FrameConfig.h"
#include "Layout.h"
#include "UpdateChecker.h"
#include "LiveUpdate.h"
#include "MqttPushPilot.h"
#include "DisplayCore.h"
#include "Theme.h"
#include "TimeSync.h"
#include "BatteryManager.h"
#include "HardwareProfile.h"
#include "SmartRefresh.h"
#if TEMP_REFRESH_AUDIT_ENABLED
#include "TempRefreshAudit.h" // TEMP_REFRESH_AUDIT temporary instrumentation
#endif

// Modules
#include "ModuleDate.h"
#include "ModuleWeather.h"
#include "ModuleSurf.h"
#include "ModuleReminders.h"
#include "ModuleNews.h"
#include "ModuleCountdown.h"
#include "ModuleGroceries.h"
#include "ModuleSoccer.h"
#include "ModuleStocks.h"
#include "FirmwareUpdater.h"
#include "OtaSchedule.h"

#include <WiFi.h>
#include <Preferences.h>
#include <time.h>
#include <esp_sleep.h>
#include <esp_wifi.h>
#include <driver/gpio.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <inttypes.h>
#include <new>
#include <utility>

// Change this string whenever you want to force one redraw after flashing/OTA
static const char* FW_VER = "v2.7.7";

// Public app page shown during pairing
static const char* APP_LOGIN_URL = "https://re-mind.no/login";

// Both modes schedule background content exclusively from module deadlines.
// Instant mode additionally polls ONLY the explicit app Update command every
// 10 s. Unchanged command state never fetches content or touches e-paper.
// On battery, use connected automatic light sleep where available; otherwise
// discover app commands with 10 s deep-sleep wake-ups.
static const uint32_t MANUAL_UPDATE_POLL_MS = 10000;
static const uint32_t MANUAL_RENDER_RETRY_START_MS = 1000;
// While MQTT is subscribed, a missed QoS0 publish previously waited up to
// 15 minutes. Recover with a bounded 2-minute HTTPS safety probe; the normal
// disconnected path retains its 10-second cadence.
static const uint32_t MQTT_MISSED_HINT_RECOVERY_MS = 120000UL;
static const uint32_t REALTIME_FAILURE_BACKOFF_MS = 5000;

// Battery Wi-Fi guard: a paired frame must never burn the battery by
// associating forever after the AP/router disappears. Battery operation gets
// two short attempts per wake. After three consecutive failed wake cycles,
// preserve the current e-paper image and sleep with the timer disabled until
// USB power is inserted or the frame is manually reset.
static const uint32_t WIFI_CONNECT_ATTEMPT_TIMEOUT_MS = 8000;
static const uint32_t WIFI_RETRY_GAP_MS = 500;
static const uint8_t WIFI_CONNECT_ATTEMPTS_PER_WAKE = 2;
static const uint8_t WIFI_FAILED_WAKE_CYCLES_BEFORE_OFFLINE = 3;

// Battery safety must not depend on whichever network/content loop happens to
// be running. Any long-lived battery-powered awake state re-samples the gauge
// at this cadence and immediately enters recharge sleep at the cutoff.
static const uint32_t BATTERY_AWAKE_SAFETY_INTERVAL_MS = 30000;
static const int OTA_MIN_BATTERY_PERCENT = 30;
static const float OTA_MIN_BATTERY_V = 3.65f;
static bool g_otaStateLoaded = false;
static String g_otaCompletedDay;
static uint32_t g_otaRetryAt = 0;
static uint8_t g_otaFailures = 0;
static bool g_otaUsbCheckRequested = false;
// Do not ask the e-paper rail for a full refresh while the charger is still
// rescuing a cell below the normal empty point. Preserve the existing image
// until the cell has at least reached this level.
static const float RECOVERY_DISPLAY_MIN_V = 3.35f;
static const float RECHARGE_DISPLAY_MIN_V = 3.20f;

// Survives ESP32 deep sleep, but intentionally resets on reset/power loss.
RTC_DATA_ATTR static time_t g_nextScheduledWake = 0;
// Persist the next Dynamic Layout boundary across ESP32 deep-sleep resets.
RTC_DATA_ATTR static time_t g_dynamicTransitionAt = 0;
static constexpr time_t DYNAMIC_LAYOUT_WAKE_GRACE_SECONDS = 15 * 60;
RTC_DATA_ATTR static time_t g_revisionRetryNotBefore = 0;
// Power Save is retained across timer wakes so the frame can choose the correct
// wake policy before making any routine network request.
RTC_DATA_ATTR static bool g_powerSaverMode = false;
// Retained across dynamically scheduled deep-sleep wake cycles. A cold boot may redraw
// once, but ordinary setup-pending probes never refresh unchanged e-paper.
RTC_DATA_ATTR static bool setupPendingScreenDisplayed = false;
// Retained only across deep-sleep wakes. A cold boot/reset deliberately clears
// the guard so a user always has a local recovery path without needing cloud
// connectivity.
RTC_DATA_ATTR static uint8_t g_wifiFailedWakeCycles = 0;
RTC_DATA_ATTR static bool g_wifiOfflineLock = false;
// Recovery-charging UI is painted once, then retained while the frame sleeps
// and periodically checks whether the depleted cell is safe to run again.
RTC_DATA_ATTR static bool g_recoveryChargingScreenDisplayed = false;

// Hardware-specific USB source indication.
#if defined(FRAME_IS_ALFRED_V1_2)
static constexpr int POWER_SENSE_PIN = HardwareProfile::kPgoodN;
#else
static constexpr int POWER_SENSE_PIN = HardwareProfile::kPowerSense;
#endif

// Keep one config globally to avoid stack overflow
static FrameConfig g_cfg;
static SmartRenderState g_smartState;
RTC_DATA_ATTR static time_t g_revisionCheckedAt = 0;

// Only initialize the display if we actually need to draw
static bool g_displayReady = false;
static bool g_bootConfigReady = false;
static uint32_t g_powerRetryAtMs = 0;
static bool g_powerRefreshPending = false;
static bool g_lastEvaluationDrew = false;
// One-shot, in-memory timing only during explicit manual updates.
static ManualUpdateTimings g_manualTiming{};
static bool g_captureManualRenderTimings = false;
static uint32_t g_manualTimingAttempts = 0;
// Set only after an MQTT hint causes a successful authenticated revision probe.
static uint64_t g_mqttHintVerifiedRevision = 0;
static uint64_t g_mqttResyncVerifiedRevision = 0;


enum SetupStep {
  SETUP_STEP_NONE = 0,
  SETUP_STEP_WIFI = 1,
  SETUP_STEP_PAIRING = 2
};

enum PairingResult {
  PAIRING_PAIRED = 0,
  PAIRING_EXPIRED = 1,
  PAIRING_FAILED = 2
};

enum InteractiveModeResult {
  INTERACTIVE_FINISHED,
  INTERACTIVE_NORMAL_SYNC_DUE,
};

struct PowerSenseDebug {
  int raw;
  int highCount;
  bool usbPresent;
  bool stable;
};

// USB power temporarily overrides the selected Power Save setting. Unplugging
// returns to scheduled deep sleep without changing the setting in the app.
static bool interactiveModeEnabled(bool usbPresent) {
  return usbPresent || !g_powerSaverMode;
}

static void setPowerSaverMode(bool enabled) {
  if (g_powerSaverMode == enabled) return;
  g_powerSaverMode = enabled;

  const time_t now = time(nullptr);
  if (now >= 1000000000 && g_smartState.moduleCount > 0) {
    g_nextScheduledWake = now + SmartRefresh::secondsUntilNextWake(
      g_smartState, now, g_revisionCheckedAt, false, false);
  }

  Serial.println(g_powerSaverMode
    ? "Power mode: Power Saver selected (USB overrides sleep)"
    : "Power mode: Normal (persistent Wi-Fi + live updates)");
}

#if defined(FRAME_IS_ALFRED_V1_2)
// While battery ALS is active, PGOOD_N must wake the blocked interactive task
// immediately when USB is inserted. Otherwise Windows can attempt enumeration
// while the S3 USB PHY is still clock-gated in light sleep.
static TaskHandle_t g_interactiveWaitTask = nullptr;

static void IRAM_ATTR onInteractiveUsbPowerEdge() {
  BaseType_t higherPriorityTaskWoken = pdFALSE;
  TaskHandle_t task = g_interactiveWaitTask;
  if (task != nullptr) {
    vTaskNotifyGiveFromISR(task, &higherPriorityTaskWoken);
    if (higherPriorityTaskWoken == pdTRUE) portYIELD_FROM_ISR();
  }
}

static bool waitForBatteryIdleCadenceOrUsbConnect(uint32_t waitMs) {
  g_interactiveWaitTask = xTaskGetCurrentTaskHandle();
  ulTaskNotifyTake(pdTRUE, 0);  // discard any stale edge notification

  pinMode(POWER_SENSE_PIN, INPUT);
  attachInterrupt(
    digitalPinToInterrupt(POWER_SENSE_PIN),
    onInteractiveUsbPowerEdge,
    FALLING
  );

  const esp_err_t gpioWakeErr =
    gpio_wakeup_enable((gpio_num_t)POWER_SENSE_PIN, GPIO_INTR_LOW_LEVEL);
  const esp_err_t sleepWakeErr =
    gpioWakeErr == ESP_OK ? esp_sleep_enable_gpio_wakeup() : gpioWakeErr;

  bool usbConnected = digitalRead(POWER_SENSE_PIN) == LOW;

  // Close the race where USB was inserted between the main power sample and
  // arming the falling-edge interrupt. A task notification makes the 10-second
  // idle wait abort immediately on the PGOOD_N falling edge.
  if (!usbConnected &&
      gpioWakeErr == ESP_OK &&
      sleepWakeErr == ESP_OK) {
    usbConnected =
      ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(waitMs)) > 0;
    if (!usbConnected) usbConnected = digitalRead(POWER_SENSE_PIN) == LOW;
  } else if (!usbConnected) {
    // Wake-source setup is only a USB-enumeration aid; preserve the proven
    // 10-second battery cadence if it is unavailable.
    delay(waitMs);
    usbConnected = digitalRead(POWER_SENSE_PIN) == LOW;
  }

  // Important: do this here, immediately after the PGOOD_N wake, instead of
  // waiting for the next loop's ~100 ms debounced power sample. Windows starts
  // USB enumeration as soon as VBUS is present; leaving automatic light sleep
  // enabled during that debounce window can make the S3 USB PHY miss the first
  // descriptor requests and appear as "USB device not recognized".
  if (usbConnected) {
    WiFiManagerV2::applyOperationalPowerPolicy(true, true);
  }

  gpio_wakeup_disable((gpio_num_t)POWER_SENSE_PIN);
  detachInterrupt(digitalPinToInterrupt(POWER_SENSE_PIN));
  g_interactiveWaitTask = nullptr;
  return usbConnected;
}
#endif

static bool dynamicLayoutDueNow() {
  const time_t now = time(nullptr);
  return g_dynamicTransitionAt > 0 && now >= 1000000000 &&
    now >= g_dynamicTransitionAt &&
    (g_revisionRetryNotBefore <= 0 || now >= g_revisionRetryNotBefore);
}

// Prefer an existing module wake within the next 15 minutes; otherwise make
// one extra wake at the end of the grace window (not four fixed extra wakes).
static time_t combinedScheduledWake() {
  const time_t now = time(nullptr);
  if (g_dynamicTransitionAt <= 0 || now < 1000000000) return g_nextScheduledWake;
  if (g_dynamicTransitionAt <= now) {
    if (g_revisionRetryNotBefore > now) return g_revisionRetryNotBefore;
    return now;
  }
  const time_t latest = g_dynamicTransitionAt + DYNAMIC_LAYOUT_WAKE_GRACE_SECONDS;
  if (g_nextScheduledWake >= g_dynamicTransitionAt && g_nextScheduledWake <= latest)
    return g_nextScheduledWake;
  if (g_nextScheduledWake > 0 && g_nextScheduledWake < g_dynamicTransitionAt)
    return g_nextScheduledWake;
  return latest;
}

static bool scheduledSyncDueNow() {
  const time_t now = time(nullptr);
  return dynamicLayoutDueNow() ||
    (g_nextScheduledWake > 0 && now >= 1000000000 && now >= g_nextScheduledWake);
}

static uint32_t interactiveWaitMs(uint32_t maximumMs) {
  const time_t now = time(nullptr);
  const time_t next = g_dynamicTransitionAt > 0 ? combinedScheduledWake() : g_nextScheduledWake;
  if (next <= 0 || now < 1000000000 || next <= now) {
    return next > 0 && now >= next ? 0 : maximumMs;
  }
  const uint64_t untilScheduledMs = (uint64_t)(next - now) * 1000ULL;
  return untilScheduledMs < maximumMs ? (uint32_t)untilScheduledMs : maximumMs;
}

static bool waitForInteractiveCadence(bool usbPresent, uint32_t maximumMs) {
  const uint32_t waitMs = interactiveWaitMs(maximumMs);
  if (waitMs == 0) return false;

  if (usbPresent) {
    // USB is already powering the MCU. Check the physical edge independently
    // of the network cadence, without issuing additional network requests.
    const uint32_t started = millis();
    while ((uint32_t)(millis() - started) < waitMs) {
#if defined(FRAME_IS_ALFRED_V1_2)
      if (digitalRead(POWER_SENSE_PIN) == HIGH) return true;
#else
      if (digitalRead(POWER_SENSE_PIN) == LOW) return true;
#endif
      const uint32_t elapsed = millis() - started;
      if (elapsed >= waitMs) break;
      const uint32_t remaining = waitMs - elapsed;
      delay(remaining < 50U ? remaining : 50U);
    }
    return false;
  }
#if defined(FRAME_IS_ALFRED_V1_2)
  return waitForBatteryIdleCadenceOrUsbConnect(waitMs);
#else
  delay(waitMs);
  return false;
#endif
}


static void ensureDisplay() {
  if (!g_displayReady) {
    DisplayCore::begin();
    g_displayReady = true;
  }
}

static void shutdownDisplay() {
#if defined(FRAME_IS_ALFRED_V1_2)
  DisplayCore::end();
  g_displayReady = false;
#endif
}
static void prepareDisplayForSleep() {
  shutdownDisplay();

  // Never convert an e-paper hold fault into an infinite awake battery drain.
  // Retry the pin/hold sequence a few times; if it still cannot be verified,
  // shut the radio down and continue into deep sleep as the safer failure mode.
  for (uint8_t attempt = 1; attempt <= 3; ++attempt) {
    if (DisplayCore::prepareForDeepSleep()) return;
    Serial.printf(
      "EPD sleep preparation failed (%u/3); retrying safe LOW hold\n",
      (unsigned int)attempt
    );
    delay(25);
  }

  Serial.println(
    "CRITICAL: EPD LOW hold could not be verified; forcing radio off and "
    "continuing to deep sleep instead of remaining awake"
  );
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_OFF);
}

static const uint64_t PWR_SENSE_WAKE_MASK = (1ULL << POWER_SENSE_PIN);


static bool isDeepSleepWake() {
  return esp_sleep_get_wakeup_cause() != ESP_SLEEP_WAKEUP_UNDEFINED;
}

static void recoverDisplayAfterShelfWake() {
  Serial.println("Shelf/setup wake detected — running display recovery refresh");
  ensureDisplay();

  auto& d = DisplayCore::get();
  d.setFullWindow();

  d.firstPage();
  do {
    d.fillScreen(GxEPD_BLACK);
  } while (d.nextPage());

  d.firstPage();
  do {
    d.fillScreen(GxEPD_WHITE);
  } while (d.nextPage());

  DisplayCore::forceNextFullRefresh(true);
  shutdownDisplay();
  Serial.println("Display recovery refresh complete");
}


static bool enablePowerSenseWakeForNextSleep(bool currentlyUsbPresent) {
  esp_err_t err;
#if defined(FRAME_IS_ALFRED_V1_2)
  // GPIO17 is an ESP32-S3 RTC-capable pin. PGOOD_N is LOW with USB present.
  if (currentlyUsbPresent) {
    err = esp_sleep_enable_ext1_wakeup(PWR_SENSE_WAKE_MASK, ESP_EXT1_WAKEUP_ANY_HIGH);
    Serial.println("EXT1 target: wake on USB unplug (PGOOD_N HIGH)");
  } else {
    err = esp_sleep_enable_ext1_wakeup(PWR_SENSE_WAKE_MASK, ESP_EXT1_WAKEUP_ANY_LOW);
    Serial.println("EXT1 target: wake on USB plug in (PGOOD_N LOW)");
  }
#else
  if (currentlyUsbPresent) {
    err = esp_sleep_enable_ext1_wakeup(PWR_SENSE_WAKE_MASK, ESP_EXT1_WAKEUP_ALL_LOW);
    Serial.println("EXT1 target: wake on USB unplug (LOW)");
  } else {
    err = esp_sleep_enable_ext1_wakeup(PWR_SENSE_WAKE_MASK, ESP_EXT1_WAKEUP_ANY_HIGH);
    Serial.println("EXT1 target: wake on USB plug in (HIGH)");
  }
#endif

  if (err == ESP_OK) {
    Serial.println("✅ EXT1 wake enabled on power sense pin");
    return true;
  }

  Serial.print("⚠️ EXT1 wake enable failed: ");
  Serial.println((int)err);
  return false;
}

static void logWakeReason() {
  esp_sleep_wakeup_cause_t cause = esp_sleep_get_wakeup_cause();

  Serial.print("Wake reason: ");
  switch (cause) {
    case ESP_SLEEP_WAKEUP_TIMER:
      Serial.println("timer");
      break;
    case ESP_SLEEP_WAKEUP_EXT1:
      Serial.println("ext1");
      break;
    case ESP_SLEEP_WAKEUP_UNDEFINED:
      Serial.println("cold boot / reset");
      break;
    default:
      Serial.print("other(");
      Serial.print((int)cause);
      Serial.println(")");
      break;
  }

  if (cause == ESP_SLEEP_WAKEUP_EXT1) {
    uint64_t mask = esp_sleep_get_ext1_wakeup_status();
    Serial.print("EXT1 wake status mask: ");
    Serial.println((unsigned long)mask);
  }
}

static void goToSleepForUs(uint64_t us, bool usbPresent) {
  Serial.print("Sleeping ");
  Serial.print((unsigned long)(us / 1000000ULL));
  Serial.println(" seconds...");

  prepareDisplayForSleep();
  esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL);
  esp_sleep_enable_timer_wakeup(us);
  enablePowerSenseWakeForNextSleep(usbPresent);

  esp_deep_sleep_start();
}

static uint64_t nextDeepSleepDurationUs() {
  const time_t now = time(nullptr);
  const time_t checkedAt = g_revisionCheckedAt > 0 ? g_revisionCheckedAt : now;
  uint32_t seconds = SmartRefresh::secondsUntilNextWake(
    g_smartState, now, checkedAt, false, false);
  if (seconds <= 1 && g_revisionRetryNotBefore > now)
    seconds = (uint32_t)(g_revisionRetryNotBefore - now);
  // Invalid/unset wall time or scheduler state falls back to the revision
  // Invalid-clock/bootstrap fallback only, never a periodic content check.
  if (now < 1000000000 || seconds == 0) seconds = SmartRefresh::REVISION_SAFETY_SECONDS;
  const time_t dynamicWake = combinedScheduledWake();
  if (now >= 1000000000 && dynamicWake > 0 && dynamicWake < now + (time_t)seconds)
    seconds = dynamicWake <= now ? 1 : (uint32_t)(dynamicWake - now);
  // A date-only Power Saver layout may otherwise wake only at midnight
  // and never reach the OTA window. Add at most one maintenance wake per
  // local day while paired and connected, without changing content deadlines.
  // Shelf/recharge/offline lock use their own sleep paths, not this timer.
  if (g_powerSaverMode && WiFi.isConnected() && DeviceIdentity::hasToken()) {
    const time_t maintenanceWake = OtaSchedule::nextDailyWake(now);
    if (maintenanceWake > now && maintenanceWake < now + (time_t)seconds)
      seconds = (uint32_t)(maintenanceWake - now);
  }
  // Connected light sleep is preferred. The deep-sleep fallback still wakes
  // for manual commands within 10 seconds, without scheduling content work.
  if (!g_powerSaverMode && seconds > SmartRefresh::MANUAL_PROBE_SECONDS)
    seconds = SmartRefresh::MANUAL_PROBE_SECONDS;
  return (uint64_t)seconds * 1000000ULL;
}

static void goToSleep(bool usbPresent) {
  // A fully sleeping radio cannot see a cloud manual-update request. Alfred's
  // connected/light-sleep path retains fast polling; true deep sleep wakes only
  // for the combined module/revision deadline or the independent EXT1 event.
  Serial.println(g_powerSaverMode
    ? "Power Saver: sleeping until next scheduled deadline"
    : "LiveUpdate: dynamic deep sleep");
  const uint64_t durationUs = nextDeepSleepDurationUs();
  goToSleepForUs(durationUs, usbPresent);
}

static void goToShelfSleep(bool usbPresent) {
  Serial.println("Shelf sleep: timer disabled, waiting for power-sense wake if supported...");

  prepareDisplayForSleep();
  esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL);
  enablePowerSenseWakeForNextSleep(usbPresent);

  esp_deep_sleep_start();
}

// Persist independently of RTC memory: unplugging/resetting must not resume a pilot.
static bool g_pilotResumed = false;

static bool pilotEndedLocally() {
  Preferences prefs;
  prefs.begin("frame", true);
  const bool ended = prefs.getBool("pilot_end", false);
  prefs.end();
  return ended;
}

static void enterPilotEndedShelf(bool usbPresent) {
  Preferences prefs;
  prefs.begin("frame", false);
  // Latch before drawing; retry an interrupted draw on the next physical wake.
  prefs.putBool("pilot_end", true);
  prefs.putBool("pilot_resume", true);
  const bool drawn = prefs.getBool("pilot_drawn", false);
  prefs.end();
  if (!drawn) {
    // The panel no longer contains the dashboard represented by cached hashes.
    Preferences displayPrefs;
    displayPrefs.begin("smart_refresh", false);
    displayPrefs.remove("layout");
    displayPrefs.end();
    ensureDisplay();
    DisplayCore::drawPilotEndedScreen();
    shutdownDisplay();
    prefs.begin("frame", false);
    prefs.putBool("pilot_drawn", true);
    prefs.end();
  }
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_OFF);
  goToShelfSleep(usbPresent);
}

static bool probeWithPilotControl(const String& token, LiveUpdateState& state, bool forceNetwork = false) {
  if (!LiveUpdate::probe(token, state, forceNetwork)) return false;
  if (state.hasPilotState && state.pilotEnded) {
    enterPilotEndedShelf(readPowerSenseDebug().usbPresent);
  } else if (state.hasPilotState && state.wifiSetupPending) {
    const PowerSenseDebug before = readPowerSenseDebug();
    if (before.stable && before.usbPresent && LiveUpdate::claimWifiSetup(token)) {
      const PowerSenseDebug after = readPowerSenseDebug();
      if (after.stable && after.usbPresent) {
        ensureDisplay();
        ProvisioningPortal::runBlocking();
        ESP.restart();
      }
    }
  }
  return true;
}

static void goToRechargeSleep(bool usbPresent) {
  Serial.println("Battery empty: timer disabled, waiting for USB power-sense wake...");

  prepareDisplayForSleep();
  esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL);
  enablePowerSenseWakeForNextSleep(usbPresent);

  esp_deep_sleep_start();
}

static void goToRecoveryChargingSleep(bool usbPresent) {
  static const uint64_t RECOVERY_RECHECK_US = 60ULL * 1000000ULL;
  Serial.println("Recovery charging: sleeping 60 seconds before battery recheck...");

  prepareDisplayForSleep();
  esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL);
  esp_sleep_enable_timer_wakeup(RECOVERY_RECHECK_US);
  // While USB is present, also wake immediately if the cable is removed.
  enablePowerSenseWakeForNextSleep(usbPresent);

  esp_deep_sleep_start();
}


static void resetWifiFailureGuard(const char* reason) {
  if (g_wifiFailedWakeCycles == 0 && !g_wifiOfflineLock) return;

  Serial.print("WiFi battery guard: reset (");
  Serial.print(reason);
  Serial.println(")");
  g_wifiFailedWakeCycles = 0;
  g_wifiOfflineLock = false;
}

static bool connectSavedBatteryBounded() {
  for (uint8_t attempt = 1; attempt <= WIFI_CONNECT_ATTEMPTS_PER_WAKE; ++attempt) {
    Serial.printf(
      "WiFi battery guard: connect attempt %u/%u\n",
      (unsigned int)attempt,
      (unsigned int)WIFI_CONNECT_ATTEMPTS_PER_WAKE
    );

    if (WiFiManagerV2::connectSaved(WIFI_CONNECT_ATTEMPT_TIMEOUT_MS)) {
      return true;
    }

    if (attempt < WIFI_CONNECT_ATTEMPTS_PER_WAKE) {
      // Stop the failed association before the one permitted retry. This also
      // prevents the Arduino Wi-Fi stack from continuing to roam in the gap.
      WiFi.disconnect(false);
      delay(WIFI_RETRY_GAP_MS);
    }
  }
  return false;
}

static void resetTextStateForDashboard() {
  auto& d = DisplayCore::get();
  d.setTextSize(1);
  d.setFont(nullptr);
  d.setTextColor(Theme::ink());
}

// --------------------------------------
// Power sense helpers
// --------------------------------------
static PowerSenseDebug readPowerSenseDebug() {
  pinMode(POWER_SENSE_PIN, INPUT);
  delay(5);

  PowerSenseDebug out{};
  out.raw = digitalRead(POWER_SENSE_PIN);

  int highCount = 0;
  const int samples = 10;
  for (int i = 0; i < samples; i++) {
    if (digitalRead(POWER_SENSE_PIN) == HIGH) highCount++;
    delay(10);
  }

  out.highCount = highCount;

  // Use a sampled majority. Alfred PGOOD_N is active LOW; the classic
  // PWR_SENS input remains active HIGH.
#if defined(FRAME_IS_ALFRED_V1_2)
  out.usbPresent = (highCount < 3);  // BQ_PGOOD_N is active LOW.
#else
  out.usbPresent = (highCount >= 7);
#endif
  out.stable = (highCount <= 1 || highCount >= 9);

  return out;
}

static void logPowerSenseDebug(const BatteryState& batt, const PowerSenseDebug& pwr) {
  Serial.println();
  Serial.println("=== POWER DEBUG ===");

  Serial.print("battery_percent: ");
  Serial.println(batt.percent);

  Serial.print("battery_voltage: ");
  Serial.println(String(batt.smoothedVoltage, 3));

  Serial.print("battery_isCharging: ");
  Serial.println(batt.isCharging ? "true" : "false");

  Serial.print("battery_learned_full: ");
  Serial.println(String(BatteryManager::getLearnedFullVoltage(), 3));

  Serial.print("battery_full_samples: ");
  Serial.println(BatteryManager::getLearnedFullSampleCount());

  Serial.print("pwr_sense_pin: ");
  Serial.println(POWER_SENSE_PIN);

  Serial.print("pwr_sense_raw: ");
  Serial.println(pwr.raw);

  Serial.print("pwr_sense_stable: ");
  Serial.print(pwr.highCount);
  Serial.println("/10");

  Serial.print("pwr_sense_interpreted: ");
  if (pwr.highCount >= 9) {
    Serial.println("HIGH");
  } else if (pwr.highCount <= 1) {
    Serial.println("LOW");
  } else {
    Serial.println("UNSTABLE");
  }

  Serial.print("pwr_sense_is_stable: ");
  Serial.println(pwr.stable ? "true" : "false");

  Serial.print("is_usb_present: ");
  Serial.println(pwr.usbPresent ? "true" : "false");

  Serial.println("===================");
  Serial.println();
}

static void showRechargeAndSleep(const BatteryState& batt, const PowerSenseDebug& pwr) {
  Serial.println("🔋 Battery empty -> show recharge screen and skip Wi-Fi/backend work");
  logPowerSenseDebug(batt, pwr);

  g_recoveryChargingScreenDisplayed = false;

  // A cosmetic "Battery empty" refresh is useful near the normal cutoff, but
  // must never deepen an already severe/unknown discharge. E-paper keeps the
  // previous image without power, so below this floor we preserve it and sleep.
  if (!isnan(batt.rawVoltage) && batt.rawVoltage >= RECHARGE_DISPLAY_MIN_V) {
    Theme::set(THEME_DARK);
    ensureDisplay();
    DisplayCore::drawRechargeScreen();
    shutdownDisplay();
  } else {
    Serial.println(
      "Battery too low/unknown for recharge-screen refresh; preserving existing e-paper image"
    );
  }

  goToRechargeSleep(pwr.usbPresent);
}

static void showRecoveryChargingAndSleep(
  const BatteryState& batt,
  const PowerSenseDebug& pwr
) {
  Serial.println("🔌 Deep-discharge recovery -> charge quietly before normal USB mode");
  logPowerSenseDebug(batt, pwr);

  // E-paper retains the image with zero panel power, so repaint only on entry.
  // The one-minute timer wakes only to sample the battery.
  if (!g_recoveryChargingScreenDisplayed) {
    if (isnan(batt.rawVoltage) || batt.rawVoltage < RECOVERY_DISPLAY_MIN_V) {
      Serial.println(
        "Recovery cell still below display-safe voltage; preserving existing e-paper image"
      );
    } else {
      Theme::set(THEME_DARK);
      ensureDisplay();
      DisplayCore::drawChargingRecoveryScreen();
      shutdownDisplay();
      g_recoveryChargingScreenDisplayed = true;
    }
  } else {
    Serial.println("Recovery charging screen already displayed; skipping e-paper refresh");
  }

  goToRecoveryChargingSleep(pwr.usbPresent);
}

static bool enforceBatteryCutoffDuringAwake(
  const char* context,
  BatteryState& batt,
  const PowerSenseDebug& pwr
) {
  // Sample on BOTH battery and USB. A weak/failed charger can leave PGOOD_N
  // asserted while the cell is actually discharging, and a gauge failure must
  // never be hidden just because USB is believed present.
  batt = BatteryManager::readAndUpdate(pwr.usbPresent);
  if (!batt.requiresRecharge && !batt.recoveryCharging) return true;

  Serial.print("🔋 Battery safety watchdog: protection reached during ");
  Serial.println(context ? context : "awake operation");
  BatteryManager::logState("safety-cutoff", batt);

  // Stop the radio before the display/sleep transition so no background scan
  // or association can compete with recovery.
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_OFF);
  if (batt.recoveryCharging) {
    showRecoveryChargingAndSleep(batt, pwr);
  } else {
    showRechargeAndSleep(batt, pwr);
  }
  return false;
}

static void sleepAfterBatteryWifiFailure() {
  if (g_wifiFailedWakeCycles < 255) ++g_wifiFailedWakeCycles;

  Serial.printf(
    "WiFi battery guard: failed wake cycle %u/%u\n",
    (unsigned int)g_wifiFailedWakeCycles,
    (unsigned int)WIFI_FAILED_WAKE_CYCLES_BEFORE_OFFLINE
  );

  // Do not leave the station scanning while display power is being shut down.
  WiFi.disconnect(true, false);
  WiFi.mode(WIFI_OFF);

  // A cable may have been inserted or the battery depleted during the
  // bounded association attempts. Recheck before any display or sleep work.
  PowerSenseDebug power = readPowerSenseDebug();
  if (!power.stable) power = readPowerSenseDebug();
  BatteryState battery{};
  if (!enforceBatteryCutoffDuringAwake("Wi-Fi offline", battery, power)) return;
  if (power.stable && power.usbPresent) {
    ESP.restart(); // enter the normal protected USB reconnect/setup route
    return;
  }

  if (g_wifiFailedWakeCycles >= WIFI_FAILED_WAKE_CYCLES_BEFORE_OFFLINE) {
    g_wifiOfflineLock = true;
    // Avoid an expensive/unsafe cosmetic refresh with unstable power or a
    // depleted gauge. Mark the old dashboard stale BEFORE replacing it so
    // the next successful sync fully redraws even if nothing else changed.
    if (power.stable && !power.usbPresent &&
        !isnan(battery.rawVoltage) && battery.rawVoltage >= RECOVERY_DISPLAY_MIN_V) {
      UpdateChecker::saveFirmwareVersion("wifi-offline");
      setupPendingScreenDisplayed = false;
      ensureDisplay();
      ScreenPairing::showWifiDisconnected();
      shutdownDisplay();
    }
    Serial.println("WiFi battery guard: offline shelf lock armed until USB or reset");
    // A plug-in during the full e-paper cycle must not be missed.
    const PowerSenseDebug afterDisplay = readPowerSenseDebug();
    if (afterDisplay.usbPresent && afterDisplay.stable) {
      ESP.restart();
      return;
    }
    goToShelfSleep(false);
    return;
  }

  // Normal mode will make the next bounded probe on its usual deep-sleep
  // cadence. Power Saver will wait for its normal scheduled deadline.
  goToSleep(false);
}

// --------------------------------------
// Device status post (wake heartbeat)
// --------------------------------------
static void postDeviceStatus(
  const BatteryState& batt,
  const PowerSenseDebug& pwr,
  bool didRender,
  const char* otaResult = nullptr
) {
  if (batt.percent < 0) {
    Serial.println("Device status skipped: no valid battery sample");
    return;
  }

  int code = 0;
  String body;

  String url = String(BASE_URL) + "/api/device/status";

  String json = "{";
  json += "\"device_id\":\"" + DeviceIdentity::getDeviceId() + "\",";
  json += "\"current_version\":\"" + String(FW_VER) + "\",";
  json += "\"battery_percent\":" + String(batt.percent) + ",";
  json += "\"battery_voltage\":" + String(batt.smoothedVoltage, 3) + ",";
  json += "\"is_charging\":" + String(batt.isCharging ? "true" : "false") + ",";
  json += "\"is_usb_present\":" + String(pwr.usbPresent ? "true" : "false") + ",";
  json += "\"pwr_sense_raw\":" + String(pwr.raw) + ",";
  json += "\"pwr_sense_stable\":" + String(pwr.highCount) + ",";
  json += "\"power_mode\":\"" + String(g_powerSaverMode && !pwr.usbPresent ? "power_saver_deep_sleep" : WiFiManagerV2::operationalPowerMode()) + "\",";
  const esp_sleep_wakeup_cause_t statusWakeCause = esp_sleep_get_wakeup_cause();
  const char* statusWakeReason =
    statusWakeCause == ESP_SLEEP_WAKEUP_TIMER ? "timer" :
    statusWakeCause == ESP_SLEEP_WAKEUP_EXT1 ? "ext1" :
    statusWakeCause == ESP_SLEEP_WAKEUP_UNDEFINED ? "cold_boot" : "other";
  json += "\"wake_reason\":\"" + String(statusWakeReason) + "\",";
  json += "\"did_render\":" + String(didRender ? "true" : "false");
  if (otaResult) json += ",\"ota_result\":\"" + String(otaResult) + "\"";
  json += "}";

  NetClient::httpPostAuthJson(
    url,
    DeviceIdentity::getToken(),
    json,
    code,
    body
  );

  Serial.print("Status report HTTP: ");
  Serial.println(code);
  Serial.print("status response bytes=");
  Serial.println(body.length());
}

static void loadOtaState() {
  if (g_otaStateLoaded) return;
  Preferences prefs;
  // Existing ota_day records are compatible with the new success-only marker.
  // A previous firmware may have marked a failed attempt today; a USB gesture
  // or the following day will recover without clearing all user preferences.
  if (prefs.begin("frame", true)) {
    g_otaCompletedDay = prefs.getString("ota_day", "");
    g_otaRetryAt = prefs.getULong("ota_retry_at", 0);
    g_otaFailures = prefs.getUChar("ota_failures", 0);
    prefs.end();
  }
  g_otaStateLoaded = true;
}

static bool recordOtaAttempt(uint32_t now) {
  // Save a bounded retry slot BEFORE doing network/flash work. A power loss
  // or watchdog restart must not turn a failed image into a boot-time storm.
  g_otaFailures = OtaSchedule::nextFailureCount(g_otaFailures);
  g_otaRetryAt = now + OtaSchedule::retryDelaySeconds(g_otaFailures);
  Preferences prefs;
  if (!prefs.begin("frame", false)) return false;
  const bool persisted = prefs.putULong("ota_retry_at", g_otaRetryAt) == sizeof(uint32_t) &&
                         prefs.putUChar("ota_failures", g_otaFailures) == sizeof(uint8_t);
  prefs.end();
  return persisted;
}

static void markOtaCheckedToday(const String& day) {
  g_otaCompletedDay = day;
  g_otaRetryAt = 0;
  g_otaFailures = 0;
  Preferences prefs;
  if (prefs.begin("frame", false)) {
    prefs.putString("ota_day", day);
    prefs.putULong("ota_retry_at", 0);
    prefs.putUChar("ota_failures", 0);
    prefs.end();
  }
}

// --------------------------------------
// Pairing
// --------------------------------------
static PairingResult ensurePairedNoReboot(bool forceFreshPairCode = false) {
  if (DeviceIdentity::hasToken()) {
    Serial.println("✅ Token in flash -> paired");
    return PAIRING_PAIRED;
  }

  // Initial setup/pairing is charger-only. This prevents any backend timeout
  // or abandoned pairing window from becoming a battery-powered awake state.
  const PowerSenseDebug initialPairingPower = readPowerSenseDebug();
  if (!initialPairingPower.usbPresent) {
    Serial.println("Pairing requires USB power -> passive pairing shelf");
    return PAIRING_EXPIRED;
  }

  Serial.print("device_id: ");
  Serial.println(DeviceIdentity::getDeviceId());

  for (int i = 0; i < 5; i++) {
    PairStatusResponse st;
    bool ok = BackendApi::pairStatus(st);

    if (ok && st.paired) {
      if (st.device_token.length() > 0) {
        DeviceIdentity::saveToken(st.device_token);
      }

      if (DeviceIdentity::hasToken()) {
        return PAIRING_PAIRED;
      }
    }

    delay(500);
    const PowerSenseDebug retryPairingPower = readPowerSenseDebug();
    if (!retryPairingPower.usbPresent) {
      Serial.println("Pairing: USB removed during initial status checks");
      return PAIRING_EXPIRED;
    }
  }

  if (forceFreshPairCode) {
    Serial.println("🔁 Charger state changed during setup -> request fresh pairing code");
  }

  PairStartResponse startResp;
  if (!BackendApi::pairStart(startResp)) {
    return PAIRING_FAILED;
  }

  ensureDisplay();
  ScreenPairing::showPairCode(
    startResp.pair_code.c_str(),
    startResp.expires_in_sec,
    APP_LOGIN_URL
  );
  shutdownDisplay();

  unsigned long maxPollMs =
    (startResp.expires_in_sec > 0)
      ? (unsigned long)(startResp.expires_in_sec + 20) * 1000UL
      : 5UL * 60UL * 1000UL;

  unsigned long t0 = millis();

  while ((millis() - t0) < maxPollMs) {
    delay(3000);

    // Pairing can remain open for minutes. Keep the low-battery cutoff alive
    // even though the normal scheduler is not running during this loop.
    const PowerSenseDebug pairingPwr = readPowerSenseDebug();
    if (!pairingPwr.usbPresent) {
      Serial.println("Pairing: USB removed -> return to passive pairing shelf");
      return PAIRING_EXPIRED;
    }

    PairStatusResponse poll;
    bool pollOk = BackendApi::pairStatus(poll);

    if (pollOk && poll.paired) {
      if (poll.device_token.length() > 0) {
        DeviceIdentity::saveToken(poll.device_token);
      }

      if (DeviceIdentity::hasToken()) {
        return PAIRING_PAIRED;
      }
    }
  }

  Serial.println("⌛ Pairing window expired without a claim; entering passive pairing shelf");
  return PAIRING_EXPIRED;
}

static void showPairingShelfAndSleep(bool usbPresent) {
  ensureDisplay();
  ScreenPairing::showPairingShelf();
  shutdownDisplay();

  Preferences prefs;
  prefs.begin("frame", false);
  prefs.putBool("pair_shelf", true);
  prefs.end();

  goToShelfSleep(usbPresent);
}

static bool recoverPairingIfTokenLost(const char* reason, bool usbPresent) {
  if (DeviceIdentity::hasToken()) return false;

  Serial.print("🔐 Token lost: ");
  Serial.println(reason);

  PairingResult pairing = ensurePairedNoReboot();
  if (pairing == PAIRING_PAIRED) {
    delay(400);
    ESP.restart();
    return true;
  }

  if (pairing == PAIRING_EXPIRED) {
    showPairingShelfAndSleep(usbPresent);
    return true;
  }

  ensureDisplay();
  ScreenPairing::showError("Could not pair frame");
  shutdownDisplay();
  goToSleep(usbPresent);
  return true;
}

static void runOtaCheckIfDue(const BatteryState& batt, const PowerSenseDebug& pwr) {
  if (!WiFi.isConnected() || (uint32_t)WiFi.localIP() == 0 ||
      !DeviceIdentity::hasToken() || !pwr.stable) return;
  const time_t clockNow = time(nullptr);
  if (clockNow < (time_t)OtaSchedule::kEarliestValidTime) return;
  struct tm localNow{};
  if (!localtime_r(&clockNow, &localNow)) return;
  char day[11] = {};
  if (strftime(day, sizeof(day), "%Y-%m-%d", &localNow) != 10) return;
  loadOtaState();
  const uint32_t now = (uint32_t)clockNow;
  if (!OtaSchedule::isDue(now, localNow.tm_hour, g_otaCompletedDay == day,
                          pwr.usbPresent && g_otaUsbCheckRequested, g_otaRetryAt)) return;

  // Retain the existing reserve threshold. Never flash during recharge
  // recovery or with an invalid/unstable power measurement.
  if (!OtaSchedule::safePower(pwr.stable, pwr.usbPresent, batt.requiresRecharge,
      batt.recoveryCharging, batt.percent, batt.rawVoltage,
      OTA_MIN_BATTERY_PERCENT, OTA_MIN_BATTERY_V)) {
    static bool lowPowerLogged = false;
    if (!lowPowerLogged) {
      Serial.println("[FW] OTA deferred: unstable or insufficient battery reserve");
      lowPowerLogged = true;
    }
    return;
  }
  const PowerSenseDebug latestPower = readPowerSenseDebug();
  if (!latestPower.stable || latestPower.usbPresent != pwr.usbPresent) return;
  const BatteryState latestBattery = BatteryManager::readAndUpdate(latestPower.usbPresent);
  if (!OtaSchedule::safePower(latestPower.stable, latestPower.usbPresent,
      latestBattery.requiresRecharge, latestBattery.recoveryCharging,
      latestBattery.percent, latestBattery.rawVoltage,
      OTA_MIN_BATTERY_PERCENT, OTA_MIN_BATTERY_V)) return;

  if (!recordOtaAttempt(now)) {
    Serial.println("[FW] could not persist retry state; deferring OTA safely");
    return;
  }
  // Do not consume a USB-forced request until we actually start an attempt.
  g_otaUsbCheckRequested = false;
  FirmwareUpdater::begin(BASE_URL, FW_VER);
  FirmwareUpdater::requestCheckNow();
  const auto result = FirmwareUpdater::loop();
  if (result == FirmwareUpdater::CheckResult::UpToDate ||
      result == FirmwareUpdater::CheckResult::Installed) {
    // A verified no-update response or a fully finalized image is the only
    // time a daily check is considered successful.
    markOtaCheckedToday(day);
  }

  // One bounded, best-effort diagnostic at an actual attempt; nothing new on
  // ordinary wakeups. A later status advertising the new version confirms boot.
  postDeviceStatus(latestBattery, latestPower, false, FirmwareUpdater::resultLabel(result));
  if (result == FirmwareUpdater::CheckResult::Installed) {
    Serial.println("[FW] finalized OTA; restarting into candidate");
    delay(500);
    ESP.restart();
  }
  // Failures retain the persistent cooldown. Retries piggyback on ordinary
  // wakes (including daily maintenance); no immediate retry loop or redraw.
}

static bool renderLoadedDashboard(const BatteryState& batt, const PowerSenseDebug& pwr) {
  g_dynamicTransitionAt = g_cfg.dynamicTransitionAt;
  DisplayCore::setBatteryStatus(batt.percent, batt.isCharging, pwr.usbPresent);
  const uint32_t renderStartedAtMs = millis();
  ModuleDate::setConfig(&g_cfg);
  ModuleWeather::setConfig(&g_cfg);
  ModuleSurf::setConfig(&g_cfg);
  ModuleCountdown::setConfig(&g_cfg);
  ModuleGroceries::setConfig(&g_cfg);
  ModuleReminders::setConfig(&g_cfg);
  ModuleNews::setConfig(&g_cfg);
  ModuleSoccer::setConfig(&g_cfg);
  ModuleStocks::setConfig(&g_cfg);
  const uint8_t reminderProfiles = Layout::reminderProfileMask(g_cfg.layout, g_cfg);
  ModuleReminders::setRequiredProfiles(reminderProfiles);
  const SlotModule* activeAssignments = g_cfg.layout == LAYOUT_CUSTOM && g_cfg.customLayout.renderable
    ? g_cfg.customLayout.assigns : g_cfg.assigns;
  const int activeAssignmentCount = g_cfg.layout == LAYOUT_CUSTOM && g_cfg.customLayout.renderable
    ? g_cfg.customLayout.assignCount : g_cfg.assignCount;
  bool remindersActive = reminderProfiles != 0;
  for (int i = 0; i < activeAssignmentCount; ++i) {
    if (strncmp(activeAssignments[i].module, "reminders", 9) == 0) { remindersActive = true; break; }
  }
  const uint32_t remindersPreloadStartedAtMs = millis();
  if (remindersActive) ModuleReminders::preload();
  const uint32_t remindersPreloadMs = millis() - remindersPreloadStartedAtMs;
  if (g_captureManualRenderTimings) g_manualTiming.remindersPreloadMs = remindersPreloadMs;
  Serial.printf("Render timing reminders_preload_ms=%lu active=%u\n",
    (unsigned long)remindersPreloadMs, remindersActive ? 1U : 0U);

  bool newsActive = false;
  for (int i = 0; i < activeAssignmentCount; ++i) {
    if (strcmp(activeAssignments[i].module, "news") == 0) { newsActive = true; break; }
  }
  const uint32_t newsPreloadStartedAtMs = millis();
  if (newsActive) ModuleNews::preload();
  const uint32_t newsPreloadMs = millis() - newsPreloadStartedAtMs;
  if (g_captureManualRenderTimings) g_manualTiming.newsPreloadMs = newsPreloadMs;
  Serial.printf("Render timing news_preload_ms=%lu active=%u\n",
    (unsigned long)newsPreloadMs, newsActive ? 1U : 0U);

  uint8_t soccerAssignments = 0;
  const uint32_t soccerPreloadStartedAtMs = millis();
  for (int i = 0; i < activeAssignmentCount; ++i) {
    if (strncmp(activeAssignments[i].module, "soccer", 6) != 0) continue;
    ModuleSoccer::preload(String(activeAssignments[i].module));
    soccerAssignments++;
  }
  const uint32_t soccerPreloadMs = millis() - soccerPreloadStartedAtMs;
  if (g_captureManualRenderTimings) g_manualTiming.soccerPreloadMs = soccerPreloadMs;
  Serial.printf("Render timing soccer_preload_ms=%lu active_assignments=%u\n",
    (unsigned long)soccerPreloadMs, (unsigned int)soccerAssignments);

  ensureDisplay();
  Theme::set(g_cfg.theme);
  resetTextStateForDashboard();

  // GxEPD2's paged update is synchronous: returning from drawWithContent means
  // the BUSY-controlled physical panel update has completed.
  const uint32_t displayStartedAtMs = millis();
  Layout::drawWithContent(g_cfg.layout, g_cfg);
  shutdownDisplay();
  ModuleReminders::finishRender();
  UpdateChecker::recordDrawnUsb(pwr.usbPresent);
  g_powerRetryAtMs = 0;
  g_powerRefreshPending = false;
  if (g_captureManualRenderTimings) {
    g_manualTiming.displayMs = millis() - displayStartedAtMs;
    g_manualTiming.renderTotalMs = millis() - renderStartedAtMs;
  }
  Serial.printf(
    "Render timing epaper_and_composition_ms=%lu\n",
    (unsigned long)(millis() - displayStartedAtMs)
  );
  Serial.printf(
    "Render timing total_ms=%lu\n",
    (unsigned long)(millis() - renderStartedAtMs)
  );
  Serial.printf("LiveUpdate timing display_update_ms=%lu\n",
    (unsigned long)(millis() - displayStartedAtMs));
  Serial.printf("LiveUpdate timing render_total_ms=%lu\n",
    (unsigned long)(millis() - renderStartedAtMs));
  return true;
}

static bool renderSmartDashboard(const BatteryState& batt, const PowerSenseDebug& pwr,
                                 const SmartRenderState& desired, const SmartDisplayPlan& plan) {
  g_lastEvaluationDrew = plan.type != SmartDisplayPlan::NONE;
  if (plan.type == SmartDisplayPlan::NONE) return true;

  // A full render already performs all module setup/preload inside
  // renderLoadedDashboard(). Do not prepare modules here first: doing so clears
  // and refetches module caches a second time (notably Reminders).
  if (plan.type == SmartDisplayPlan::FULL) {
    const bool success = renderLoadedDashboard(batt, pwr);
    if (success) {
      SmartRefresh::commitSuccessfulDisplay(desired, plan);
      if (g_pilotResumed) {
        Preferences prefs;
        prefs.begin("frame", false);
        prefs.remove("pilot_resume");
        prefs.end();
        g_pilotResumed = false;
      }
    }
    return success;
  }

  DisplayCore::setBatteryStatus(batt.percent, batt.isCharging, pwr.usbPresent);
  ModuleDate::setConfig(&g_cfg); ModuleWeather::setConfig(&g_cfg); ModuleSurf::setConfig(&g_cfg);
  ModuleCountdown::setConfig(&g_cfg);
  ModuleGroceries::setConfig(&g_cfg);
  ModuleReminders::setConfig(&g_cfg); ModuleNews::setConfig(&g_cfg); ModuleSoccer::setConfig(&g_cfg); ModuleStocks::setConfig(&g_cfg);
  ModuleReminders::setRequiredProfiles(Layout::reminderProfileMask(g_cfg.layout, g_cfg));
  bool remindersDirty = false;
  bool newsDirty = false;
  for (uint8_t i = 0; i < desired.moduleCount; ++i) {
    if (!plan.dirty[i]) continue;
    if (desired.modules[i].key == "reminders") remindersDirty = true;
    if (desired.modules[i].key == "news") newsDirty = true;
  }
  if (remindersDirty) ModuleReminders::preload();
  if (newsDirty) ModuleNews::preload();
  ensureDisplay(); Theme::set(g_cfg.theme); resetTextStateForDashboard();

  bool success = true;
  for (uint8_t i = 0; i < plan.regionCount && success; ++i)
    success = Layout::drawRegionWithContent(g_cfg.layout, g_cfg, plan.regions[i], false);
  shutdownDisplay();
  ModuleReminders::finishRender();

  // Never publish hashes/counters until every synchronous panel operation has completed.
  if (success) SmartRefresh::commitSuccessfulDisplay(desired, plan);
  return success;
}

static uint64_t explicitTimingRevision = 0;
static uint32_t explicitTimingStartedAtMs = 0;
static uint32_t explicitRevisionObservedAtMs = 0;

// The worker owns NetClient's shared HTTPS session while the loop task
// exclusively owns the e-paper/SPI and currently displayed g_cfg. All results
// are staged until the task notification joins both operations.
struct ManualUpdatePrefetch {
  FrameConfig stagedConfig{};
  SmartRenderState desired{};
  String token;
  TaskHandle_t waiter = nullptr;
  FrameConfigApi::FetchResult configResult = FrameConfigApi::FETCH_ERROR;
  bool renderStateOk = false;
  uint32_t configMs = 0;
  uint32_t renderStateMs = 0;
  uint32_t totalMs = 0;
};

static void manualUpdatePrefetchTask(void* arg) {
  ManualUpdatePrefetch* job = static_cast<ManualUpdatePrefetch*>(arg);
  const uint32_t startedAt = millis();
  const uint32_t configStartedAt = millis();
  job->configResult = FrameConfigApi::fetchWithStatus(job->stagedConfig, job->token);
  job->configMs = millis() - configStartedAt;
  if (job->configResult == FrameConfigApi::FETCH_OK) {
    const uint32_t renderStartedAt = millis();
    job->renderStateOk = SmartRefresh::fetchRenderState(job->token, "all", job->desired);
    job->renderStateMs = millis() - renderStartedAt;
  }
  job->totalMs = millis() - startedAt;
  // No job/network data is touched after this join notification.
  xTaskNotifyGive(job->waiter);
  vTaskDelete(nullptr);
}

static bool fetchAndRenderExplicit(
  const BatteryState& batt,
  const PowerSenseDebug& pwr,
  uint64_t revision
) {
  if (explicitTimingRevision != revision) g_manualTimingAttempts = 0;
  explicitTimingRevision = revision;
  explicitTimingStartedAtMs = millis();
  g_manualTiming = ManualUpdateTimings{};
  g_manualTiming.attempts = ++g_manualTimingAttempts;
  g_manualTiming.probeToPendingMs = explicitRevisionObservedAtMs
    ? explicitTimingStartedAtMs - explicitRevisionObservedAtMs : 0;
  g_manualTiming.mqttSubscribed = MqttPushPilot::connected() ? 1 : 0;
  g_manualTiming.mqttHintReceived = g_mqttHintVerifiedRevision == revision ? 1 : 0;
  g_manualTiming.mqttSubscriptionResync = g_mqttResyncVerifiedRevision == revision ? 1 : 0;
  Serial.printf(
    "LiveUpdate timing probe_to_pending_ms=%lu\n",
    (unsigned long)g_manualTiming.probeToPendingMs
  );
  // Start authenticated HTTPS fetch before drawing the physical Updating
  // feedback. A short-lived worker isolates g_cfg and the shared HTTP session.
  // If task/heap allocation fails, retain the existing sequential fallback.
  ManualUpdatePrefetch* prefetch = new (std::nothrow) ManualUpdatePrefetch();
  bool parallelFetch = false;
  if (prefetch) {
    prefetch->token = DeviceIdentity::getToken();
    prefetch->waiter = xTaskGetCurrentTaskHandle();
    TaskHandle_t workerTask = nullptr;
    parallelFetch = xTaskCreatePinnedToCore(
      manualUpdatePrefetchTask, "manual-fetch", 16384,
      prefetch, 1, &workerTask, 0) == pdPASS;
    if (!parallelFetch) {
      delete prefetch;
      prefetch = nullptr;
      Serial.println("LiveUpdate: worker unavailable; sequential fallback");
    }
  } else {
    Serial.println("LiveUpdate: no worker memory; sequential fallback");
  }

  // The user must still see the Updating screen as immediate physical feedback.
  if (interactiveModeEnabled(pwr.usbPresent)) {
    ensureDisplay();
    Theme::set(g_cfg.theme);
    DisplayCore::drawUpdatingScreen();
    shutdownDisplay();
    Serial.println("LiveUpdate: Updating screen displayed");
  }
  g_manualTiming.updatingScreenMs = millis() - explicitTimingStartedAtMs;
  g_manualTiming.parallelFetch = parallelFetch ? 1 : 0;

  SmartRenderState desired;
  FrameConfigApi::FetchResult result = FrameConfigApi::FETCH_ERROR;
  bool renderStateOk = false;
  if (parallelFetch) {
    const uint32_t waitStartedAtMs = millis();
    // Do not abandon a running worker; it owns NetClient until the join.
    ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    g_manualTiming.fetchWaitMs = millis() - waitStartedAtMs;
    g_manualTiming.configFetchMs = prefetch->configMs;
    g_manualTiming.renderStateFetchMs = prefetch->renderStateMs;
    result = prefetch->configResult;
    renderStateOk = prefetch->renderStateOk;
    if (result == FrameConfigApi::FETCH_OK && renderStateOk) {
      g_cfg = prefetch->stagedConfig;
      desired = std::move(prefetch->desired);
    }
    Serial.printf(
      "LiveUpdate: parallel fetch total_ms=%lu after_feedback_wait_ms=%lu\n",
      (unsigned long)prefetch->totalMs,
      (unsigned long)g_manualTiming.fetchWaitMs);
    delete prefetch;
  } else {
    const uint32_t startedAt = millis();
    result = FrameConfigApi::fetchWithStatus(g_cfg, DeviceIdentity::getToken());
    g_manualTiming.configFetchMs = millis() - startedAt;
    if (result == FrameConfigApi::FETCH_OK) {
      const uint32_t renderStartedAt = millis();
      renderStateOk = SmartRefresh::fetchRenderState(
        DeviceIdentity::getToken(), "all", desired);
      g_manualTiming.renderStateFetchMs = millis() - renderStartedAt;
    }
  }
  Serial.printf(
    "LiveUpdate timing config_fetch_ms=%lu render_state_fetch_ms=%lu\n",
    (unsigned long)g_manualTiming.configFetchMs,
    (unsigned long)g_manualTiming.renderStateFetchMs);
  if (result != FrameConfigApi::FETCH_OK) {
    Serial.printf("LiveUpdate: revision %" PRIu64 " frame fetch failed\n", revision);
    return false;
  }
  if (!renderStateOk) return false;
  g_dynamicTransitionAt = g_cfg.dynamicTransitionAt;
  setupPendingScreenDisplayed = false;
  SmartDisplayPlan displayPlan = SmartRefresh::plan(desired, false);

  // The app's Update button is an explicit user request for the freshest
  // visible values. Background hashes intentionally ignore insignificant
  // Weather/Surf jitter, but manual Update must bypass that suppression and
  // perform one screen-wide render with the latest fetched source values.
  displayPlan.type = SmartDisplayPlan::FULL;
  displayPlan.regionCount = 1;
  displayPlan.regions[0] = Cell{0, 0, 800, 480, 0, 0, 0, 4, 4, CELL_XL};
#if TEMP_REFRESH_AUDIT_ENABLED
  const uint64_t TEMP_REFRESH_AUDIT_backendBefore = SmartRefresh::displayedRevision();
  const String TEMP_REFRESH_AUDIT_previous = SmartRefresh::TEMP_REFRESH_AUDIT_physicalRenderHash(desired);
#endif
  // New servers deliver the exact News titles with their render hash, so
  // preload must NOT refetch a different snapshot. Older servers keep the
  // previous on-demand source request as a compatibility fallback.
  if (!desired.newsSnapshotReady) ModuleNews::invalidate();
  g_captureManualRenderTimings = true;
  const bool rendered = renderSmartDashboard(batt, pwr, desired, displayPlan);
  g_captureManualRenderTimings = false;
  const uint32_t postRenderStartedAtMs = millis();
#if TEMP_REFRESH_AUDIT_ENABLED
  TempRefreshAudit::TEMP_REFRESH_AUDIT_record("manual_refresh", "all", desired,
    TEMP_REFRESH_AUDIT_previous, displayPlan, rendered, TEMP_REFRESH_AUDIT_backendBefore,
    revision, batt, pwr.usbPresent, "interactive", FW_VER);
  // TEMP_REFRESH_AUDIT manual work is an explicit opportunity to drain a batch.
  TempRefreshAudit::TEMP_REFRESH_AUDIT_flushPiggyback(DeviceIdentity::getToken(), true);
#endif
  if (!rendered) return false;
  // The manual display used cached Surf data. Keep any earlier Surf source
  // deadline rather than pretending the manual redraw refreshed the forecast.
  SmartRefresh::preserveManualSurfFreshness(g_smartState, desired);
  SmartRefresh::mergeScheduler(g_smartState, desired, true);
  g_revisionCheckedAt = time(nullptr);
  g_nextScheduledWake = g_revisionCheckedAt + SmartRefresh::secondsUntilNextWake(
    g_smartState, g_revisionCheckedAt, g_revisionCheckedAt, false, false);
  SmartRefresh::saveScheduler(g_smartState, g_revisionCheckedAt);
  ContentRevisionState contentRevision;
  if (SmartRefresh::probeRevision(DeviceIdentity::getToken(), SmartRefresh::displayedRevision(), contentRevision))
    SmartRefresh::saveDisplayedRevision(contentRevision.revision);
  LiveUpdate::saveRenderedAwaitingAck(revision);
  // A successful physical render also satisfies the one-time renderer-version
  // maintenance redraw, even if its revision ACK needs a network retry.
  UpdateChecker::saveFirmwareVersion(FW_VER);
  g_manualTiming.postRenderMs = millis() - postRenderStartedAtMs;
  g_manualTiming.ready = true;
  Serial.printf("LiveUpdate: revision %" PRIu64 " evaluated; display=%s\n", revision,
                g_lastEvaluationDrew ? "updated" : "unchanged");
  return true;
}

static bool refreshContentSignatureBestEffort() {
  String renderedSignature;
  if (UpdateChecker::fetchContentSignature(DeviceIdentity::getToken(), renderedSignature)) {
    UpdateChecker::saveContentSignature(renderedSignature);
    return true;
  } else {
    Serial.println("LiveUpdate: rendered content signature could not be persisted");
    return false;
  }
}

static bool retryRenderedAck(uint64_t backendDisplayed) {
  uint64_t rendered = LiveUpdate::getRenderedAwaitingAck();
  if (rendered == 0) return true;
  if (backendDisplayed >= rendered) {
    LiveUpdate::clearRenderedAwaitingAckThrough(backendDisplayed);
    return true;
  }

  const uint32_t ackStartedAtMs = millis();
  const bool reportManualTiming = rendered == explicitTimingRevision && g_manualTiming.ready;
  if (reportManualTiming) g_manualTiming.beforeAckMs = ackStartedAtMs - explicitTimingStartedAtMs;
  if (LiveUpdate::acknowledge(DeviceIdentity::getToken(), rendered,
                              reportManualTiming ? &g_manualTiming : nullptr)) {
    LiveUpdate::clearRenderedAwaitingAckThrough(rendered);
    Serial.printf("LiveUpdate: ACK %" PRIu64 " success\n", rendered);
    if (rendered == explicitTimingRevision) {
      Serial.printf(
        "LiveUpdate timing ack_ms=%lu\n",
        (unsigned long)(millis() - ackStartedAtMs)
      );
      Serial.printf(
        "LiveUpdate timing total_ms=%lu\n",
        (unsigned long)(millis() - explicitTimingStartedAtMs)
      );
      explicitTimingRevision = 0;
      g_manualTiming.ready = false;
    }
    return true;
  }

  Serial.printf("LiveUpdate: ACK %" PRIu64 " failed, retrying without redraw\n", rendered);
  return false;
}

static void runFirmwareMaintenanceIfNeeded(
  const BatteryState& batt,
  const PowerSenseDebug& pwr
) {
  if (!UpdateChecker::shouldForceRedrawForFirmware(FW_VER)) return;

  // This endpoint reads the committed device_settings row. Browser drafts are
  // local-only and therefore cannot participate in this boot maintenance pass.
  FrameConfigApi::FetchResult result =
    FrameConfigApi::fetchWithStatus(g_cfg, DeviceIdentity::getToken());
  if (result != FrameConfigApi::FETCH_OK) {
    Serial.println("Renderer maintenance config unavailable; will retry next boot");
    return;
  }

  DisplayCore::forceNextFullRefresh(true);
  const bool maintenanceRendered = renderLoadedDashboard(batt, pwr);
#if TEMP_REFRESH_AUDIT_ENABLED
  TempRefreshAudit::TEMP_REFRESH_AUDIT_recordIntentionalRefresh(
    "firmware_maintenance", "Intentional full refresh after renderer version change",
    maintenanceRendered, batt, pwr.usbPresent, "startup", FW_VER);
  TempRefreshAudit::TEMP_REFRESH_AUDIT_flushPiggyback(DeviceIdentity::getToken(), pwr.usbPresent);
#endif
  if (!maintenanceRendered) return;
  UpdateChecker::saveFirmwareVersion(FW_VER);
  postDeviceStatus(batt, pwr, true);
  refreshContentSignatureBestEffort();
  Serial.println("Renderer version changed; maintenance redraw complete");
}

static void deferFailedScheduledRefresh(const char* reason) {
  // Transient server outages must not repeatedly wake a battery-powered frame.
  // This changes only failed-request retries, not module deadlines or redraws.
  const uint32_t retrySeconds = g_powerSaverMode ? 30UL * 60UL : 60UL;
  g_revisionRetryNotBefore = time(nullptr) + retrySeconds;
  g_nextScheduledWake = g_revisionRetryNotBefore;
  Serial.printf("SmartRefresh: %s; retry in %lu seconds\n", reason, (unsigned long)retrySeconds);
}

// Plugging or unplugging the charger is also the user's physical display-reset
// gesture. Always perform a full-screen dashboard refresh: never partial-update
// a power edge, and never let it advance the normal content-check clock.
// An actual full render clears the pending flag in renderLoadedDashboard.
static void refreshPowerOverlayIfNeeded(const BatteryState& batt, const PowerSenseDebug& pwr) {
  if (!g_powerRefreshPending || !pwr.stable || setupPendingScreenDisplayed) return;
  if (g_powerRetryAtMs && (int32_t)(millis() - g_powerRetryAtMs) < 0) return;
  if (!WiFi.isConnected() || (uint32_t)WiFi.localIP() == 0) return;

  // Startup already fetched a committed config. A live edge must fetch again.
  // fetchWithStatus resets its output before I/O, so never pass the current
  // dashboard directly and never put the large config on the loop stack.
  if (!g_bootConfigReady) {
    FrameConfig* staged = new (std::nothrow) FrameConfig{};
    if (!staged || FrameConfigApi::fetchWithStatus(*staged, DeviceIdentity::getToken()) != FrameConfigApi::FETCH_OK) {
      delete staged;
      g_powerRetryAtMs = millis() + 10000UL;
      return;
    }
    g_cfg = *staged;
    delete staged;
    setPowerSaverMode(g_cfg.powerSaver);
  }
  g_bootConfigReady = false;
  SmartRenderState desired;
  const bool snapshotOk = SmartRefresh::fetchRenderState(DeviceIdentity::getToken(), "all", desired);
  if (!snapshotOk || !desired.newsSnapshotReady) ModuleNews::invalidate();

  // A second edge may have arrived during HTTPS. Leave it to the power
  // handler instead of starting a long refresh with a known-wrong icon.
  const PowerSenseDebug latest = readPowerSenseDebug();
  if (!latest.stable || latest.usbPresent != pwr.usbPresent) return;
  DisplayCore::forceNextFullRefresh(true);
  const bool powerRendered = renderLoadedDashboard(batt, pwr);
  if (powerRendered && snapshotOk) {
    SmartDisplayPlan full;
    full.type = SmartDisplayPlan::FULL;
    SmartRefresh::commitSuccessfulDisplay(desired, full);
  }
#if TEMP_REFRESH_AUDIT_ENABLED
  TempRefreshAudit::TEMP_REFRESH_AUDIT_recordIntentionalRefresh(
    pwr.usbPresent ? "charger_connected" : "charger_disconnected",
    "Intentional full refresh for local battery/USB overlay and display reset gesture",
    powerRendered, batt, pwr.usbPresent, "charger_edge", FW_VER);
  // TEMP_REFRESH_AUDIT USB may drain immediately; battery retains records until
  // the normal threshold without delaying this operational path.
  TempRefreshAudit::TEMP_REFRESH_AUDIT_flushPiggyback(DeviceIdentity::getToken(), pwr.usbPresent);
#endif
  if (powerRendered) {
    const PowerSenseDebug completed = readPowerSenseDebug();
    if (!completed.stable || completed.usbPresent != pwr.usbPresent) return;
    postDeviceStatus(batt, pwr, true);
    Serial.println("Power state change: full-screen dashboard reset refresh complete");
  }
}

static InteractiveModeResult runInteractiveMode(
  BatteryState& batt,
  PowerSenseDebug& pwr,
  LiveUpdateState& state
) {
  Serial.println("LiveUpdate: entering interactive mode");
  if (!WiFiManagerV2::applyOperationalPowerPolicy(pwr.usbPresent, true) && !pwr.usbPresent) {
    Serial.println("LiveUpdate: connected light sleep unavailable; use dynamic deep-sleep fallback");
    return INTERACTIVE_FINISHED;
  }

  uint8_t usbReconnectFailures = 0;
  uint64_t lastRequested = state.requestedRevision;
  uint64_t lastDisplayed = state.displayedRevision;
  uint32_t configRetryMs = MANUAL_RENDER_RETRY_START_MS;
  uint32_t lastBatterySafetyCheckAtMs = millis();
  uint32_t lastOtaPollAtMs = millis() - OtaSchedule::kIdlePollMs;
#if FRAME_MQTT_PILOT_ENABLED
  // MQTT service is local socket processing, NOT an HTTPS revision request.
  // Track it independently so a stale 10-second HTTP probe clock cannot
  // cause a hot-loop while a broker subscription is active.
  uint32_t lastMqttServiceAtMs = 0;
  uint32_t lastDebouncedPowerReadAtMs = 0;
#endif

  while (true) {
    // Independent safety watchdog: even if Wi-Fi is healthy and the connected
    // idle loop runs for hours, the battery cutoff is still enforced.
    if ((uint32_t)(millis() - lastBatterySafetyCheckAtMs) >= BATTERY_AWAKE_SAFETY_INTERVAL_MS) {
      const PowerSenseDebug safetyPwr = readPowerSenseDebug();
      if (!enforceBatteryCutoffDuringAwake("interactive mode", batt, safetyPwr)) {
        return INTERACTIVE_FINISHED;
      }
      // Never consume an edge here: the handler below owns persistence,
      // the mandatory full redraw and the operational power-policy change.
      if (safetyPwr.stable && safetyPwr.usbPresent == pwr.usbPresent) pwr = safetyPwr;
      lastBatterySafetyCheckAtMs = millis();
    }

#if FRAME_MQTT_PILOT_ENABLED
    // The old loop's 100ms USB debounce on every 1-second MQTT service
    // would waste CPU and defeat automatic light sleep. Sample cheaply and
    // debounce every 10s or immediately when either raw edge is detected.
#if defined(FRAME_IS_ALFRED_V1_2)
    const bool rawUsbPresent = digitalRead(POWER_SENSE_PIN) == LOW;
#else
    const bool rawUsbPresent = digitalRead(POWER_SENSE_PIN) == HIGH;
#endif
    const bool debounceNow = !pwr.stable || lastDebouncedPowerReadAtMs == 0 ||
      (uint32_t)(millis() - lastDebouncedPowerReadAtMs) >= MANUAL_UPDATE_POLL_MS ||
      rawUsbPresent != pwr.usbPresent;
    const PowerSenseDebug sampledPower = debounceNow ? readPowerSenseDebug() : pwr;
    if (debounceNow) lastDebouncedPowerReadAtMs = millis();
#else
    const PowerSenseDebug sampledPower = readPowerSenseDebug();
#endif
    if (sampledPower.stable && !pwr.stable && sampledPower.usbPresent == pwr.usbPresent) {
      pwr = sampledPower;
      UpdateChecker::saveUsbPresent(pwr.usbPresent);
      if (UpdateChecker::usbRedrawNeeded(pwr.usbPresent)) g_powerRefreshPending = true;
    }
    if (sampledPower.stable && sampledPower.usbPresent != pwr.usbPresent) {
      pwr = sampledPower;
      batt = BatteryManager::readAndUpdate(pwr.usbPresent);
      bool hadPrevious = false;
      UpdateChecker::detectAndPersistUsbStateChange(pwr.usbPresent, true, hadPrevious);
      g_powerRefreshPending = true;
      g_powerRetryAtMs = 0;
      Serial.println(pwr.usbPresent ? "USB connected" : "USB disconnected");
      if (pwr.usbPresent) g_otaUsbCheckRequested = true;
      if (batt.requiresRecharge) {
        showRechargeAndSleep(batt, pwr);
        return INTERACTIVE_FINISHED;
      }
      if (batt.recoveryCharging) {
        showRecoveryChargingAndSleep(batt, pwr);
        return INTERACTIVE_FINISHED;
      }

      // On USB insertion, stop automatic light sleep before doing any lengthy
      // display/network work so the native USB PHY can enumerate immediately.
      if (pwr.usbPresent) {
        WiFiManagerV2::applyOperationalPowerPolicy(true, true);
        if (!WiFi.isConnected() || (uint32_t)WiFi.localIP() == 0) {
          // Use the same bounded recovery on a live USB insertion as on wake.
          ESP.restart();
          return INTERACTIVE_FINISHED;
        }
      }

      // A charger edge remains a deliberate full-screen reset gesture. On
      // unplug, complete it before entering the battery policy/fallback.
      refreshPowerOverlayIfNeeded(batt, pwr);
      // Reconcile an opposite edge during the fetch or physical panel cycle
      // before switching to battery sleep or waiting on the next probe.
      const PowerSenseDebug afterRefresh = readPowerSenseDebug();
      if (afterRefresh.stable && afterRefresh.usbPresent != pwr.usbPresent) continue;

      if (!pwr.usbPresent) {
        if (!WiFiManagerV2::applyOperationalPowerPolicy(false, true)) {
          Serial.println("LiveUpdate: unplugged after full-screen reset -> dynamic deep-sleep fallback");
          return INTERACTIVE_FINISHED;
        }
        // Correct the one-shot power-edge status telemetry after the battery
        // policy has actually become active.
        postDeviceStatus(batt, pwr, false);
        if (g_powerSaverMode) {
          Serial.println("Power Saver: USB removed; returning to scheduled deep sleep");
          return INTERACTIVE_FINISHED;
        }
      }
    }
    const bool wifiReady = WiFi.status() == WL_CONNECTED &&
      (!pwr.usbPresent || (uint32_t)WiFi.localIP() != 0);
    if (!pwr.usbPresent || wifiReady) usbReconnectFailures = 0;
    if (!wifiReady) {
      if (!pwr.usbPresent) {
        Serial.println("LiveUpdate: Wi-Fi disconnected on battery; starting bounded reconnect");
        if (!connectSavedBatteryBounded()) {
          Serial.println("WiFi battery guard: live reconnect attempts exhausted");
          sleepAfterBatteryWifiFailure();
          return INTERACTIVE_FINISHED;
        }
        resetWifiFailureGuard("live Wi-Fi reconnected");
      } else {
        Serial.println("LiveUpdate: Wi-Fi disconnected on USB; reconnecting");
        if (!WiFiManagerV2::connectSaved(12000)) {
          // Re-enter the bounded startup checks before offering the protected
          // portal. A server outage alone cannot reach this Wi-Fi branch.
          const PowerSenseDebug retryPower = readPowerSenseDebug();
          if (!retryPower.stable || !retryPower.usbPresent) {
            usbReconnectFailures = 0;
            continue;
          }
          if (++usbReconnectFailures >= 2) {
            ESP.restart();
            return INTERACTIVE_FINISHED;
          }
          delay(REALTIME_FAILURE_BACKOFF_MS);
          continue;
        }
      }

      usbReconnectFailures = 0;
      // connectSaved() re-enters STA mode and begins a new connection, so
      // restore the source-aware operational power policy after every reconnect.
      if (!WiFiManagerV2::applyOperationalPowerPolicy(pwr.usbPresent, true) && !pwr.usbPresent) {
        Serial.println("LiveUpdate: reconnect succeeded but connected light sleep is unavailable");
        return INTERACTIVE_FINISHED;
      }
      Serial.println("LiveUpdate: Wi-Fi reconnected");
    }
    if (scheduledSyncDueNow()) {
      Serial.println("LiveUpdate: scheduled module deadline became due while interactive");
      // Preserve manual update priority if a command coincides with a module deadline.
      LiveUpdateState deadlineState{};
      if (probeWithPilotControl(DeviceIdentity::getToken(), deadlineState)) {
        state = deadlineState;
      }
      return INTERACTIVE_NORMAL_SYNC_DUE;
    }
    uint64_t awaitingAck = LiveUpdate::getRenderedAwaitingAck();
    if (retryRenderedAck(state.displayedRevision)) {
      if (awaitingAck > state.displayedRevision) {
        state.displayedRevision = awaitingAck;
        // Physical status and signature bookkeeping are deliberately after
        // durable physical ACK, including when the first ACK attempt failed.
        postDeviceStatus(batt, pwr, true);
        refreshContentSignatureBestEffort();
      }
    }

    uint64_t rendered = LiveUpdate::getRenderedAwaitingAck();
    if (state.requestedRevision > state.displayedRevision &&
        state.requestedRevision > rendered) {
      const uint64_t revisionToDisplay = state.requestedRevision;
      if (explicitRevisionObservedAtMs == 0) explicitRevisionObservedAtMs = millis();
      Serial.printf("LiveUpdate: revision %" PRIu64 " pending\n", revisionToDisplay);

      // The low-power connected-idle policy is for discovery. Once a manual
      // revision is observed, temporarily run the radio/CPU at realtime speed
      // for config/content fetches, e-paper preparation and the revision ACK.
      WiFiManagerV2::beginRealtimeNetworkBurst();
      const bool explicitRendered =
        fetchAndRenderExplicit(batt, pwr, revisionToDisplay);

      bool explicitAcked = false;
      if (explicitRendered && retryRenderedAck(state.displayedRevision)) {
        state.displayedRevision = revisionToDisplay;
        refreshContentSignatureBestEffort();
        explicitRevisionObservedAtMs = 0;
        explicitAcked = true;
        setPowerSaverMode(g_cfg.powerSaver);
      }

      if (g_powerSaverMode && !pwr.usbPresent && explicitAcked) {
        // Do not add a status-only network round-trip here. The update is
        // already durably acknowledged; Power Save should go straight to sleep.
        Serial.println("Power Saver: explicit update committed; leaving interactive mode for deep sleep");
        return INTERACTIVE_FINISHED;
      }

      const bool operationalPolicyRestored =
        WiFiManagerV2::applyOperationalPowerPolicy(pwr.usbPresent, true);
      if (!pwr.usbPresent && !operationalPolicyRestored) {
        Serial.println("LiveUpdate: update burst complete but connected light sleep restore failed");
        return INTERACTIVE_FINISHED;
      }

      if (!explicitRendered) {
        // The revision remains pending. Stay interactive and retry with a
        // bounded backoff rather than turning one transient fetch into sleep.
        delay(configRetryMs);
        configRetryMs = (configRetryMs >= 2500U)
          ? 5000U
          : configRetryMs * 2U;
      } else {
        configRetryMs = MANUAL_RENDER_RETRY_START_MS;
        if (explicitAcked) {
          // Report after restoring ALS so telemetry records the steady-state
          // power mode rather than the short realtime burst.
          postDeviceStatus(batt, pwr, true);
        }
      }
    }

    // Preserve pending physical ACKs and give explicit revisions priority.
    if (LiveUpdate::getRenderedAwaitingAck() == 0 &&
        state.requestedRevision <= state.displayedRevision) {
      refreshPowerOverlayIfNeeded(batt, pwr);
      // OTA is maintenance, not a content deadline. Check on the existing
      // idle cadence; do not add extra battery wakeups or interrupt a manual ACK.
      if ((uint32_t)(millis() - lastOtaPollAtMs) >= OtaSchedule::kIdlePollMs) {
        lastOtaPollAtMs = millis();
        runOtaCheckIfDue(batt, pwr);
      }
    }

    // Exactly one cheap revision probe per idle cadence. Rendering above is
    // synchronous, so a revision arriving during it is observed serially here.
    // If USB was inserted during battery ALS, return to the top immediately
    // so the source-aware USB policy disables light sleep before any network
    // request or e-paper work can delay host enumeration.
#if FRAME_MQTT_PILOT_ENABLED
    // Always service MQTT every second on USB. Battery only accelerates
    // during app activity. LiveUpdate still throttles fallback HTTPS probes.
    const uint32_t probeCadenceMs =
      pwr.usbPresent || MqttPushPilot::appActivityIsActive() ? 1000UL : MANUAL_UPDATE_POLL_MS;
    const uint32_t lastProbeStartedAtMs = lastMqttServiceAtMs;
#else
    const uint32_t probeCadenceMs = MANUAL_UPDATE_POLL_MS;
    const uint32_t lastProbeStartedAtMs = LiveUpdate::lastNetworkProbeStartedAtMs();
#endif
    const uint32_t sinceProbeStartedMs =
      lastProbeStartedAtMs == 0 ? probeCadenceMs : millis() - lastProbeStartedAtMs;
    const uint32_t remainingProbeWaitMs =
      sinceProbeStartedMs >= probeCadenceMs ? 0 : probeCadenceMs - sinceProbeStartedMs;
    if (remainingProbeWaitMs > 0 &&
        waitForInteractiveCadence(pwr.usbPresent, remainingProbeWaitMs)) continue;
    // A hard module deadline may have landed inside the normal 1 s / 10 s idle
    // wait. Return to the top before issuing another manual-update probe so the
    // scheduled module work runs at its intended boundary.
    if (scheduledSyncDueNow()) continue;

    // The experimental push path keeps HTTPS as an authoritative verifier.
    // While subscribed, avoid the 10-second HTTPS no-change probes; missed
    // messages are recovered by a bounded periodic safety probe.
#if FRAME_MQTT_PILOT_ENABLED
    lastMqttServiceAtMs = millis();
#endif
    const bool pushConnected = MqttPushPilot::poll(DeviceIdentity::getToken(), pwr.usbPresent);
    MqttPushPilot::maintainActivityPowerPolicy(pwr.usbPresent);
    const bool pushHint = MqttPushPilot::takeNotification();
    const bool subscriptionResync = MqttPushPilot::takeSubscriptionResync();
    const uint32_t lastProbeMs = LiveUpdate::lastNetworkProbeStartedAtMs();
    const uint32_t nowProbeMs = millis();
    const bool safetyProbeDue = lastProbeMs == 0 ||
      (uint32_t)(nowProbeMs - lastProbeMs) >= MQTT_MISSED_HINT_RECOVERY_MS;
    if (pushConnected && !pushHint && !subscriptionResync && !safetyProbeDue) continue;

    LiveUpdateState next{};
    const uint32_t probeStartedAtMs = millis();
    if (!probeWithPilotControl(DeviceIdentity::getToken(), next,
                          pushHint || subscriptionResync)) {
      if (pushHint) MqttPushPilot::restoreNotification();
      if (subscriptionResync) MqttPushPilot::restoreSubscriptionResync();
      Serial.println("LiveUpdate: interactive probe failed; staying awake");
      delay(REALTIME_FAILURE_BACKOFF_MS);
      continue;
    }

    if (pushHint && next.requestedRevision > next.displayedRevision) {
      g_mqttHintVerifiedRevision = next.requestedRevision;
    }
    if (subscriptionResync && next.requestedRevision > next.displayedRevision) {
      g_mqttResyncVerifiedRevision = next.requestedRevision;
      Serial.println("MQTT reconnect: recovered pending display revision by HTTPS");
    }
    if (next.requestedRevision != lastRequested ||
        next.displayedRevision != lastDisplayed) {
      if (next.requestedRevision > next.displayedRevision) {
        explicitRevisionObservedAtMs = probeStartedAtMs;
      }
      Serial.printf(
        "LiveUpdate: probe requested=%" PRIu64 " displayed=%" PRIu64 "\n",
        next.requestedRevision, next.displayedRevision
      );
      lastRequested = next.requestedRevision;
      lastDisplayed = next.displayedRevision;
    }
    state = next;
  }
}

// --------------------------------------
// Setup
// --------------------------------------
void setup() {
#if defined(FRAME_IS_ALFRED_V1_2)
  // V4 cold boot: TXB0108 OE and EPD_VCC must both stay LOW until
  // DisplayCore::begin() powers the panel and enables GPIO14 in order.
  digitalWrite(HardwareProfile::kEpdOutputEnable, LOW);
  pinMode(HardwareProfile::kEpdOutputEnable, OUTPUT);
  digitalWrite(HardwareProfile::kEpdOutputEnable, LOW);
  digitalWrite(HardwareProfile::kEpdPower, LOW);
  pinMode(HardwareProfile::kEpdPower, OUTPUT);
  digitalWrite(HardwareProfile::kEpdPower, LOW);
  gpio_deep_sleep_hold_dis();
  gpio_hold_dis((gpio_num_t)HardwareProfile::kEpdOutputEnable);
  gpio_hold_dis((gpio_num_t)HardwareProfile::kEpdPower);
  digitalWrite(HardwareProfile::kEpdOutputEnable, LOW);
  digitalWrite(HardwareProfile::kEpdPower, LOW);
#endif
  Serial.begin(115200);
  delay(200);
#if defined(FRAME_IS_ALFRED_V1_2)
  Serial.printf("ALFRED V4 PSRAM configured/detected: %u bytes\n", ESP.getPsramSize());
#endif

  logWakeReason();

  DeviceIdentity::begin();
  WiFiManagerV2::begin();
  UpdateChecker::begin();
  BatteryManager::begin();

  PowerSenseDebug pwrEarly = readPowerSenseDebug();
  if (!pwrEarly.stable) pwrEarly = readPowerSenseDebug();
  {
    Preferences prefs;
    prefs.begin("frame", true);
    g_pilotResumed = prefs.getBool("pilot_resume", false);
    prefs.end();
  }
  if (pilotEndedLocally()) {
    // Only a USB-powered wake may contact the server to request reactivation.
    // A failure/missing field keeps the latch and the existing closing screen.
    LiveUpdateState pilotState{};
    const bool resume = pwrEarly.usbPresent &&
      WiFiManagerV2::connectSaved(12000) &&
      LiveUpdate::probe(DeviceIdentity::getToken(), pilotState, true) &&
      pilotState.hasPilotState && !pilotState.pilotEnded;
    if (!resume) {
      enterPilotEndedShelf(pwrEarly.usbPresent);
      return;
    }
    Preferences prefs;
    prefs.begin("frame", false);
    prefs.remove("pilot_end");
    prefs.remove("pilot_drawn");
    prefs.end();
    // Force a fresh dashboard after reactivation, even if revisions match.
    g_pilotResumed = true;
  }
  BatteryState battEarly = BatteryManager::readAndUpdate(pwrEarly.usbPresent);
  BatteryManager::logState("early", battEarly);
  const bool hadPreviousUsbState = UpdateChecker::hasLastUsbPresent();
  const bool previousUsbPresent = hadPreviousUsbState ? UpdateChecker::getLastUsbPresent() : pwrEarly.usbPresent;
  bool dummyHadPrevious = false;
  const bool chargerStateChanged = UpdateChecker::detectAndPersistUsbStateChange(
    pwrEarly.usbPresent,
    pwrEarly.stable,
    dummyHadPrevious
  );
  g_powerRefreshPending = chargerStateChanged ||
    (pwrEarly.stable && UpdateChecker::usbRedrawNeeded(pwrEarly.usbPresent));
  if (chargerStateChanged) {
    Serial.print("Power state changed (prev=");
    Serial.print(previousUsbPresent ? "plugged" : "battery");
    Serial.print(", now=");
    Serial.print(pwrEarly.usbPresent ? "plugged" : "battery");
    Serial.println(")");
  }

  const esp_sleep_wakeup_cause_t wakeCause = esp_sleep_get_wakeup_cause();
  g_otaUsbCheckRequested = pwrEarly.stable && pwrEarly.usbPresent &&
    (chargerStateChanged || wakeCause == ESP_SLEEP_WAKEUP_UNDEFINED);

  // USB insertion and a local reset are explicit recovery gestures. An
  // offline-locked paired frame otherwise remains completely passive on
  // battery: no timer wake, no Wi-Fi scan, no e-paper refresh.
  if (pwrEarly.usbPresent) {
    resetWifiFailureGuard("USB present");
  } else if (wakeCause == ESP_SLEEP_WAKEUP_UNDEFINED) {
    resetWifiFailureGuard("cold boot/reset");
  }

  if (g_wifiOfflineLock &&
      !pwrEarly.usbPresent &&
      WiFiManagerV2::hasCreds() &&
      DeviceIdentity::hasToken()) {
    Serial.println("WiFi battery guard: offline shelf lock active; staying passive");
    WiFi.disconnect(true, false);
    WiFi.mode(WIFI_OFF);
    goToShelfSleep(false);
    return;
  }

  // Cold boot initializes content; thereafter only module deadlines trigger
  // automatic source work. Manual probes and charger edges do not.
  bool normalSyncDue =
    g_pilotResumed || wakeCause == ESP_SLEEP_WAKEUP_UNDEFINED ||
    (g_nextScheduledWake > 0 && time(nullptr) >= g_nextScheduledWake) ||
    dynamicLayoutDueNow();
  if (normalSyncDue) Serial.println("SmartRefresh: cold boot or module deadline due");


  // Manufacturing/QA: read this in the serial monitor after flashing and
  // print the exact ID on the back label. Never display it on the shelf screen.
  Serial.print("RE:MIND BACK LABEL - Frame ID: ");
  Serial.println(DeviceIdentity::getDeviceId());
  Serial.print("device_id: ");
  Serial.println(DeviceIdentity::getDeviceId());

  if (battEarly.requiresRecharge) {
    showRechargeAndSleep(battEarly, pwrEarly);
    return;
  }

  if (battEarly.recoveryCharging) {
    // Do not start Wi-Fi, MQTT, backend requests or ordinary display work while
    // a deeply discharged cell is still recovering. Charging continues in
    // deep sleep and the timer rechecks the gauge once per minute.
    showRecoveryChargingAndSleep(battEarly, pwrEarly);
    return;
  }

  if (g_recoveryChargingScreenDisplayed) {
    Serial.println("Recovery charging complete -> resume normal plugged-in mode");
    g_recoveryChargingScreenDisplayed = false;
    // The screen currently contains the static Charging message. Force the
    // normal dashboard path to replace it once networking/config are ready.
    g_powerRefreshPending = true;
    DisplayCore::forceNextFullRefresh(true);
  }

  {
    bool hasWifi = WiFiManagerV2::hasCreds();
    bool hasToken = DeviceIdentity::hasToken();

    Preferences prefs;
    prefs.begin("frame", false);
    bool shelfDone = prefs.getBool("shelf_done", false);
    bool shelfPendingDisconnect = prefs.getBool("shelf_pending_disconnect", false);

    bool needsSetupRecovery =
      isDeepSleepWake() &&
      (
        !hasWifi ||
        !hasToken ||
        !shelfDone ||
        shelfPendingDisconnect
      );

    if (needsSetupRecovery) {
      recoverDisplayAfterShelfWake();
    }

    if (hasWifi || hasToken) {
      if (shelfPendingDisconnect) prefs.putBool("shelf_pending_disconnect", false);
    } else if (!shelfDone) {
      if (!pwrEarly.usbPresent) {
        Serial.println("Shelf screen ready: USB is disconnected");
        Theme::set(THEME_DARK);
        ensureDisplay();
        DisplayCore::drawShelfScreen();
        shutdownDisplay();
        prefs.putBool("shelf_done", true);
        prefs.putBool("shelf_pending_disconnect", false);
        prefs.end();
        goToShelfSleep(pwrEarly.usbPresent);
        return;
      }

      if (!shelfPendingDisconnect) {
        Serial.println("Shelf screen pending: waiting for USB disconnect after first upload");
        prefs.putBool("shelf_pending_disconnect", true);
      }
      prefs.end();
      goToShelfSleep(pwrEarly.usbPresent);
      return;
    }

    prefs.end();
  }

  {
    Preferences prefs;
    prefs.begin("frame", false);
    bool pairingShelf = prefs.getBool("pair_shelf", false);
    if (pairingShelf && !DeviceIdentity::hasToken() && isDeepSleepWake() && !pwrEarly.usbPresent) {
      Serial.println("Pairing shelf wake without charger reconnect -> stay passive");
      prefs.end();
      showPairingShelfAndSleep(pwrEarly.usbPresent);
      return;
    }
    if (pairingShelf) prefs.putBool("pair_shelf", false);
    prefs.end();
  }

  bool reconnectedViaProvisioning = false;
  bool setupFlowRefreshByCharger = false;
  SetupStep activeSetupStep = SETUP_STEP_NONE;
  const bool isCompletingWifiSetup =
    WiFiManagerV2::hasCreds() && !DeviceIdentity::hasToken();
  const bool pairedOperationalFrame =
    WiFiManagerV2::hasCreds() && DeviceIdentity::hasToken();

  // Setup/pairing keeps the established connection behavior. A paired frame on
  // battery uses the strict two-attempt guard instead.
  const bool startupWifiConnected =
    pairedOperationalFrame && !pwrEarly.usbPresent
      ? connectSavedBatteryBounded()
      : WiFiManagerV2::connectSaved(12000);

  if (!startupWifiConnected) {
    // Allow one more attempt on powered startup (12s + 5s + 12s).
    // A missing saved network must not trap a paired frame in a retry loop.
    if (pwrEarly.usbPresent && pairedOperationalFrame) {
      Serial.println("LiveUpdate: startup reconnect failed on USB; retrying once");
      delay(REALTIME_FAILURE_BACKOFF_MS);
      if (readPowerSenseDebug().usbPresent) WiFiManagerV2::connectSaved(12000);

      // Never trust the boot-time USB sample forever. If the cable is removed
      // during this USB retry, immediately switch to the
      // bounded battery reconnect policy. Also catch a weak/failed charger
      // whose PGOOD_N remains asserted while the cell falls into recovery.
      const PowerSenseDebug retryPower = readPowerSenseDebug();
      pwrEarly = retryPower;
      battEarly = BatteryManager::readAndUpdate(pwrEarly.usbPresent);

      if (battEarly.requiresRecharge) {
        showRechargeAndSleep(battEarly, pwrEarly);
        return;
      }
      if (battEarly.recoveryCharging) {
        showRecoveryChargingAndSleep(battEarly, pwrEarly);
        return;
      }
      if (!pwrEarly.usbPresent) {
        Serial.println("Startup reconnect: USB removed -> switch to bounded battery Wi-Fi policy");
        if (WiFi.status() != WL_CONNECTED && !connectSavedBatteryBounded()) {
          sleepAfterBatteryWifiFailure();
          return;
        }
      }
    }

    if (WiFi.status() != WL_CONNECTED || (uint32_t)WiFi.localIP() == 0) {
      if (pairedOperationalFrame && !pwrEarly.usbPresent) {
        Serial.println("WiFi battery guard: startup attempts exhausted; applying offline policy");
        sleepAfterBatteryWifiFailure();
        return;
      }

      activeSetupStep = SETUP_STEP_WIFI;

      // Captive-portal setup is deliberately charger-only. Otherwise a frame
      // with missing/invalid credentials can sit in an AP loop indefinitely on
      // battery. Reconnecting USB is the explicit gesture to resume setup.
      if (!pwrEarly.usbPresent) {
        Serial.println("Setup Wi-Fi required but USB is absent -> passive shelf sleep");
        WiFi.disconnect(true, false);
        WiFi.mode(WIFI_OFF);
        goToShelfSleep(false);
        return;
      }

      if (chargerStateChanged) {
        Serial.println("🔄 Charger change on Wi-Fi setup screen -> restart Wi-Fi setup flow and redraw");
        setupFlowRefreshByCharger = true;
      }
      ensureDisplay();
      ProvisioningPortal::runBlocking();
      g_displayReady = false;
      reconnectedViaProvisioning = true;
    }
  } else if (pairedOperationalFrame) {
    resetWifiFailureGuard("startup Wi-Fi connected");
  }

  if (isCompletingWifiSetup) {
    ensureDisplay();
    ScreenPairing::showWifiConnected();
    shutdownDisplay();
  }

  // Normal mode, including the USB override of Power Save, starts the
  // source-aware policy as soon as Wi-Fi has association + DHCP.
  const bool startupOperationalPolicyReady = interactiveModeEnabled(pwrEarly.usbPresent)
    ? WiFiManagerV2::applyOperationalPowerPolicy(pwrEarly.usbPresent, true)
    : false;
  if (interactiveModeEnabled(pwrEarly.usbPresent) &&
      !pwrEarly.usbPresent && !startupOperationalPolicyReady) {
    Serial.println("WiFi power policy: startup connected-idle unavailable; fallback remains armed");
  }

  TimeSync::ensure(8000);
  if (SmartRefresh::loadScheduler(g_smartState, g_revisionCheckedAt)) {
    const time_t restoredNow = time(nullptr);
    g_nextScheduledWake = restoredNow + SmartRefresh::secondsUntilNextWake(
      g_smartState, restoredNow, g_revisionCheckedAt, false, false);
    // A failed network refresh must not cause immediate retries after a sleep
    // or reconnect just because its original source deadline is overdue.
    if (g_revisionRetryNotBefore > restoredNow &&
        g_nextScheduledWake < g_revisionRetryNotBefore)
      g_nextScheduledWake = g_revisionRetryNotBefore;
    Serial.printf("SmartRefresh: restored %u module schedules\n", g_smartState.moduleCount);
  } else {
    g_nextScheduledWake = 0;
    Serial.println("SmartRefresh: scheduler unavailable; screen-wide re-evaluation required");
  }

  activeSetupStep = SETUP_STEP_PAIRING;
  PairingResult pairing = ensurePairedNoReboot(chargerStateChanged);
  if (pairing != PAIRING_PAIRED) {
    if (pairing == PAIRING_EXPIRED) {
      showPairingShelfAndSleep(pwrEarly.usbPresent);
      return;
    }

    ensureDisplay();
    ScreenPairing::showError("Could not pair frame");
    shutdownDisplay();
    goToSleep(pwrEarly.usbPresent);
    return;
  }

  activeSetupStep = SETUP_STEP_NONE;

  // Include Power Saver frames: discover lifecycle control on every normal wake,
  // before maintenance, onboarding or dashboard rendering can replace the screen.
  LiveUpdateState lifecycleState{};
  probeWithPilotControl(DeviceIdentity::getToken(), lifecycleState, true);

  // A claimed frame deliberately has no dashboard until onboarding commits its
  // canonical settings. Keep the pairing result useful rather than rendering
  // the frame-config endpoint's former arbitrary fallback dashboard.
  FrameConfigApi::FetchResult postPairConfig =
    FrameConfigApi::fetchWithStatus(g_cfg, DeviceIdentity::getToken());

  // A wake-time backend/network hiccup must never replace a valid e-paper
  // dashboard with a fatal setup screen. Retry briefly in-place first; if the
  // service is still unavailable, leave the physical pixels untouched and
  // retry from a clean wake.
  if (postPairConfig == FrameConfigApi::FETCH_ERROR) {
    const uint32_t retryDelaysMs[] = {2000UL, 5000UL};
    for (uint8_t attempt = 0; attempt < 2 && postPairConfig == FrameConfigApi::FETCH_ERROR; ++attempt) {
      Serial.printf(
        "frame-config transient failure; retry %u/2 in %lu ms\n",
        (unsigned int)(attempt + 1),
        (unsigned long)retryDelaysMs[attempt]
      );
      delay(retryDelaysMs[attempt]);
      postPairConfig = FrameConfigApi::fetchWithStatus(g_cfg, DeviceIdentity::getToken());
    }
  }

  if (postPairConfig == FrameConfigApi::FETCH_SETUP_PENDING) {
    if (!setupPendingScreenDisplayed) {
      ensureDisplay();
      ScreenPairing::showWaitingForSetup();
      shutdownDisplay();
      setupPendingScreenDisplayed = true;
    } else {
      Serial.println("Setup-pending screen already displayed; skipping e-paper redraw");
    }
  } else if (postPairConfig == FrameConfigApi::FETCH_UNPAIRED) {
    Serial.println("frame-config unpaired");
    if (recoverPairingIfTokenLost("initial frame fetch", pwrEarly.usbPresent)) return;
  } else if (postPairConfig == FrameConfigApi::FETCH_ERROR) {
    Serial.println("frame-config still unavailable; preserving existing e-paper content");
    Serial.println("Retrying frame-config on a clean wake in 10 seconds");
    goToSleepForUs(10ULL * 1000000ULL, pwrEarly.usbPresent);
  } else if (postPairConfig == FrameConfigApi::FETCH_OK) {
    setupPendingScreenDisplayed = false;
    g_bootConfigReady = true;
    setPowerSaverMode(g_cfg.powerSaver);
  }

  // Complete one-time renderer maintenance deterministically after networking
  // and pairing are ready, before starting revision listening.
  runFirmwareMaintenanceIfNeeded(
    BatteryManager::readAndUpdate(pwrEarly.usbPresent),
    pwrEarly
  );

  LiveUpdateState liveState{};
  bool liveProbeOk = false;
  if (interactiveModeEnabled(pwrEarly.usbPresent)) {
    const uint32_t liveProbeStartedAtMs = millis();
    liveProbeOk = probeWithPilotControl(DeviceIdentity::getToken(), liveState);
    if (liveProbeOk) {
      if (liveState.requestedRevision > liveState.displayedRevision) {
        explicitRevisionObservedAtMs = liveProbeStartedAtMs;
      }
      Serial.printf(
        "LiveUpdate: probe requested=%" PRIu64 " displayed=%" PRIu64 "\n",
        liveState.requestedRevision, liveState.displayedRevision
      );
      uint64_t awaitingAck = LiveUpdate::getRenderedAwaitingAck();
      if (retryRenderedAck(liveState.displayedRevision) &&
          awaitingAck > liveState.displayedRevision) {
        liveState.displayedRevision = awaitingAck;
        refreshContentSignatureBestEffort();
      }
    } else {
      Serial.println("LiveUpdate: probe failed");
    }
  } else {
    Serial.println("Power Saver: live update probe skipped");
  }

  const uint64_t locallyRendered = LiveUpdate::getRenderedAwaitingAck();
  bool explicitRevisionPending =
    liveProbeOk &&
    liveState.requestedRevision > liveState.displayedRevision &&
    liveState.requestedRevision > locallyRendered;

  if ((g_powerRefreshPending || interactiveModeEnabled(pwrEarly.usbPresent)) &&
      !explicitRevisionPending && LiveUpdate::getRenderedAwaitingAck() == 0) {
    PowerSenseDebug overlayPwr = readPowerSenseDebug();
    BatteryState overlayBatt = BatteryManager::readAndUpdate(overlayPwr.usbPresent);
    refreshPowerOverlayIfNeeded(overlayBatt, overlayPwr);
  }

  g_bootConfigReady = false;
  const bool connectedIdleReady = interactiveModeEnabled(pwrEarly.usbPresent)
    ? WiFiManagerV2::applyOperationalPowerPolicy(pwrEarly.usbPresent, true)
    : false;
  if (interactiveModeEnabled(pwrEarly.usbPresent) &&
      !pwrEarly.usbPresent && !connectedIdleReady && !normalSyncDue && !explicitRevisionPending) {
    // The connected-idle fallback still has an ordinary wake opportunity.
    // Don't let the lack of a content deadline suppress OTA here either.
    if (LiveUpdate::getRenderedAwaitingAck() == 0) {
      const PowerSenseDebug otaPower = readPowerSenseDebug();
      runOtaCheckIfDue(BatteryManager::readAndUpdate(otaPower.usbPresent), otaPower);
    }
    goToSleep(pwrEarly.usbPresent);
    return;
  }

run_normal_sync:
  bool renderedWithoutSignature = false;
  // A manual revision always wins over a coincident scheduled boundary.
  if (liveProbeOk && liveState.requestedRevision > liveState.displayedRevision &&
      liveState.requestedRevision > LiveUpdate::getRenderedAwaitingAck()) {
    PowerSenseDebug manualPwr = readPowerSenseDebug();
    BatteryState manualBatt = BatteryManager::readAndUpdate(manualPwr.usbPresent);
    if (fetchAndRenderExplicit(manualBatt, manualPwr, liveState.requestedRevision) &&
        retryRenderedAck(liveState.displayedRevision)) {
      liveState.displayedRevision = liveState.requestedRevision;
      setPowerSaverMode(g_cfg.powerSaver);
      postDeviceStatus(manualBatt, manualPwr, true);
      renderedWithoutSignature = !refreshContentSignatureBestEffort();
    }
  }

  // The just-completed physical render satisfies a coincident content boundary.
  // If signature bookkeeping failed, do not immediately duplicate that render;
  // the next revision-safety evaluation will conservatively re-evaluate it.
  if (renderedWithoutSignature) normalSyncDue = false;

  // Battery, recharge, pairing and OTA maintenance remain independent of the
  // display-content cadence. Manual-command discovery never fetches content.
  PowerSenseDebug pwr = readPowerSenseDebug();
  BatteryState batt = BatteryManager::readAndUpdate(pwr.usbPresent);
  BatteryManager::logState("post-wifi-pair", batt);
  logPowerSenseDebug(batt, pwr);
  DisplayCore::setBatteryStatus(batt.percent, batt.isCharging, pwr.usbPresent);
  if (batt.requiresRecharge) {
    showRechargeAndSleep(batt, pwr);
    return;
  }

  // A pending charger gesture must not be discarded when unplugging into
  // Power Save, including when the edge was observed during startup.
  // Power may have changed during setup, OTA checks or a manual render.
  // A pending cloud ACK is not a reason to leave the wrong icon on display.
  if (pwr.stable && (!UpdateChecker::hasLastUsbPresent() ||
                     UpdateChecker::getLastUsbPresent() != pwr.usbPresent)) {
    UpdateChecker::saveUsbPresent(pwr.usbPresent);
    if (pwr.usbPresent) g_otaUsbCheckRequested = true;
    WiFiManagerV2::applyOperationalPowerPolicy(pwr.usbPresent, true);
    g_powerRetryAtMs = 0;
  }
  if (pwr.stable && UpdateChecker::usbRedrawNeeded(pwr.usbPresent))
    g_powerRefreshPending = true;
  if (g_powerRefreshPending && pwr.stable) {
    refreshPowerOverlayIfNeeded(batt, pwr);
  }

  if (LiveUpdate::getRenderedAwaitingAck() == 0 &&
      (!liveProbeOk || liveState.requestedRevision <= liveState.displayedRevision)) {
    runOtaCheckIfDue(batt, pwr);
  }
  if (!normalSyncDue) {
    if (interactiveModeEnabled(pwr.usbPresent) &&
        runInteractiveMode(batt, pwr, liveState) == INTERACTIVE_NORMAL_SYNC_DUE) {
      normalSyncDue = true;
      goto run_normal_sync;
    }
    goToSleep(pwr.usbPresent);
    return;
  }

  ContentRevisionState revisionState;
  const uint64_t knownRevision = SmartRefresh::displayedRevision();
  String scheduledModules = SmartRefresh::dueModuleCsv(g_smartState, time(nullptr));
  // A period change affects the entire cell geometry and module set.
  // Coalesce it with any simultaneously due reminder/weather/module work.
  if (dynamicLayoutDueNow()) scheduledModules = "all";
  if (g_pilotResumed || (wakeCause == ESP_SLEEP_WAKEUP_UNDEFINED && !scheduledModules.length())) scheduledModules = "all";
  if (!SmartRefresh::probeRevision(DeviceIdentity::getToken(), knownRevision, revisionState)) {
    deferFailedScheduledRefresh("revision probe unavailable");
    Serial.println("Scheduled revision check unavailable; preserving display and sources");
  } else if (!revisionState.changed && !scheduledModules.length()) {
    g_revisionRetryNotBefore = 0;
    g_revisionCheckedAt = time(nullptr);
    g_nextScheduledWake = g_revisionCheckedAt + SmartRefresh::secondsUntilNextWake(
      g_smartState, g_revisionCheckedAt, g_revisionCheckedAt, false, false);
    SmartRefresh::saveScheduler(g_smartState, g_revisionCheckedAt);
    Serial.println("Scheduled revision unchanged; no config, source, or display work");
#if TEMP_REFRESH_AUDIT_ENABLED
    // TEMP_REFRESH_AUDIT: represent the cheap unchanged evaluation without
    // manufacturing source/render detail that was deliberately not fetched.
    SmartRenderState noDesiredState;
    SmartDisplayPlan noDisplayPlan;
    const String unchangedHash = SmartRefresh::TEMP_REFRESH_AUDIT_renderHash(noDesiredState);
    TempRefreshAudit::TEMP_REFRESH_AUDIT_record("scheduled_revision_poll", "", noDesiredState,
      unchangedHash, noDisplayPlan, true, knownRevision, revisionState.revision,
      batt, pwr.usbPresent, wakeCause == ESP_SLEEP_WAKEUP_TIMER ? "timer" : "startup", FW_VER);
    TempRefreshAudit::TEMP_REFRESH_AUDIT_flushPiggyback(DeviceIdentity::getToken(), pwr.usbPresent);
#endif
    postDeviceStatus(batt, pwr, false);
  } else {
    g_revisionRetryNotBefore = 0;
    String affected = SmartRefresh::unionModuleCsv(revisionState.affectedModules, scheduledModules);
    if (!affected.length()) affected = "all";
    bool configReady = true;
    if (affected == "all") {
      configReady = FrameConfigApi::fetchWithStatus(g_cfg, DeviceIdentity::getToken()) == FrameConfigApi::FETCH_OK;
      if (configReady) g_dynamicTransitionAt = g_cfg.dynamicTransitionAt;
    }
    if (!configReady) {
      deferFailedScheduledRefresh("config fetch failed");
      Serial.println("Changed layout/config fetch failed; preserving physical state");
    } else {
      SmartRenderState desired;
      if (!SmartRefresh::fetchRenderState(DeviceIdentity::getToken(), affected, desired, scheduledModules)) {
        deferFailedScheduledRefresh("render-state fetch failed");
        Serial.println("Affected render-state fetch failed; preserving freshness and hashes");
      } else {
        // Only scheduled Surf deadlines invalidate the ESP32's local Surf value.
        // Manual Update and unrelated module changes keep drawing the last
        // completed scheduled Surf result.
        ModuleSurf::invalidateScheduled(scheduledModules);
        SmartDisplayPlan displayPlan = SmartRefresh::plan(desired, false);
        // The render-state News snapshot is already the authoritative source
        // and repairs a retained local cache without needing a redraw. On an
        // older server, keep the prior fallback for changed News content only.
        if (!desired.newsSnapshotReady) {
          for (uint8_t i = 0; i < desired.moduleCount; ++i) {
            if (desired.modules[i].key == "news" && displayPlan.dirty[i]) {
              ModuleNews::invalidate();
              break;
            }
          }
        }
#if TEMP_REFRESH_AUDIT_ENABLED
        const String TEMP_REFRESH_AUDIT_previous = SmartRefresh::TEMP_REFRESH_AUDIT_physicalRenderHash(desired);
#endif
        const bool rendered = renderSmartDashboard(batt, pwr, desired, displayPlan);
#if TEMP_REFRESH_AUDIT_ENABLED
        TempRefreshAudit::TEMP_REFRESH_AUDIT_record(
          revisionState.changed ? "backend_revision_changed" : "scheduled_revision_poll",
          affected, desired, TEMP_REFRESH_AUDIT_previous, displayPlan, rendered,
          knownRevision, revisionState.revision, batt, pwr.usbPresent,
          wakeCause == ESP_SLEEP_WAKEUP_TIMER ? "timer" : (wakeCause == ESP_SLEEP_WAKEUP_EXT1 ? "charger_edge" : "startup"), FW_VER);
        // TEMP_REFRESH_AUDIT upload is only attempted here, immediately after
        // the already-required revision/render-state session is known active.
        TempRefreshAudit::TEMP_REFRESH_AUDIT_flushPiggyback(DeviceIdentity::getToken(), pwr.usbPresent);
#endif
        if (rendered) {
          const bool screenWide = affected == "all";
          SmartRefresh::mergeScheduler(g_smartState, desired, screenWide);
          SmartRefresh::saveDisplayedRevision(revisionState.revision);
          if (batt.percent >= 0) UpdateChecker::saveBatteryPercent(batt.percent);
          g_revisionCheckedAt = time(nullptr);
          g_nextScheduledWake = time(nullptr) + SmartRefresh::secondsUntilNextWake(
            g_smartState, time(nullptr), g_revisionCheckedAt, false, false);
          SmartRefresh::saveScheduler(g_smartState, g_revisionCheckedAt);
          postDeviceStatus(batt, pwr, displayPlan.type != SmartDisplayPlan::NONE);
          Serial.println(displayPlan.type == SmartDisplayPlan::NONE
            ? "Revision changed schedule/source state only; display untouched"
            : "Changed visible modules committed after display success");
        } else {
          deferFailedScheduledRefresh("physical display failed");
        }
      }
    }
  }

  normalSyncDue = false;
  if (interactiveModeEnabled(pwr.usbPresent) &&
      runInteractiveMode(batt, pwr, liveState) == INTERACTIVE_NORMAL_SYNC_DUE) {
    normalSyncDue = true;
    goto run_normal_sync;
  }
  goToSleep(pwr.usbPresent);

}

void loop() {}
