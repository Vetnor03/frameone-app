import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { runInNewContext } from 'node:vm'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const portal = read('frame/src/device/ProvisioningPortal.cpp')
const frame = read('frame/src/frame_v2.5.1.ino')
const screen = read('frame/src/display/ScreenPairing.cpp')

function compileRun(t, code) {
  const compiler = spawnSync('g++', ['--version'])
  if (compiler.error?.code === 'ENOENT') {
    t.skip('native C++ toolchain unavailable')
    return null
  }
  assert.equal(compiler.status, 0)
  const dir = mkdtempSync(join(tmpdir(), 'remind-wifi-recovery-'))
  try {
    const file = join(dir, 'test.cpp')
    const executable = join(dir, 'test')
    writeFileSync(file, code)
    const compiled = spawnSync('g++', ['-std=c++11', '-Wall', '-Wextra', file, '-o', executable], { encoding: 'utf8' })
    assert.equal(compiled.status, 0, compiled.stderr)
    const result = spawnSync(executable, [], { encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('actual scan, portal HTML and save handler preserve security and exact SSIDs', t => {
  // Compile the production functions verbatim using minimal host adapters for
  // the ESP32 Wi-Fi scan, WebServer and credential storage.
  const fragment = portal.slice(portal.indexOf('struct ScannedNetwork {'), portal.indexOf('static void handleNotFound()'))
  const output = compileRun(t, `
#include <algorithm>
#include <cassert>
#include <cstdint>
#include <iostream>
#include <map>
#include <string>
#include <vector>
struct String {
  std::string value;
  String() = default;
  String(const char* v) : value(v) {}
  size_t length() const { return value.size(); }
  void reserve(size_t n) { value.reserve(n); }
  char operator[](size_t i) const { return value[i]; }
  String& operator+=(const String& other) { value += other.value; return *this; }
  String& operator+=(char ch) { value += ch; return *this; }
  bool operator==(const String& other) const { return value == other.value; }
  friend String operator+(String a, const String& b) { return a += b; }
};
struct FakeWiFi {
  int result = 0, deletes = 0;
  std::vector<String> names;
  std::vector<int32_t> rssi;
  int scanNetworks(bool, bool) const { return result; }
  String SSID(int i) const { return names.at(i); }
  int32_t RSSI(int i) const { return rssi.at(i); }
  void scanDelete() { ++deletes; }
} WiFi;
struct FakeServer {
  int code=0;
  std::map<std::string,String> args;
  String body;
  String arg(const char* name) { return args[name]; }
  void sendHeader(const char*, const char*) {}
  void send(int c, const char*, const String& content) { code=c; body=content; }
} server;
bool usb = true;
bool usbPresentNow() { return usb; }
void delay(int) {}
bool restarted = false;
struct FakeEsp { void restart() { restarted=true; } } ESP;
namespace WiFiManagerV2 {
  String name, pass;
  int saves=0;
  void saveCreds(const String& n,const String& p) { name=n; pass=p; ++saves; }
}
${fragment}
int main() {
  std::vector<ScannedNetwork> entries;
  WiFi.names = {" weaker ", "Home<&'\\" ", " weaker ", ""};
  WiFi.rssi = {-85,-55,-40,-20}; WiFi.result=4;
  assert(scanNearbyNetworks(entries));
  assert(entries.size()==2 && entries[0].ssid==" weaker " && entries[0].rssi==-40);
  assert(entries[1].ssid=="Home<&'\\" ");
  std::cout << htmlPage("",entries).value << "\\n@@EMPTY@@\\n";
  WiFi.result=-1; assert(!scanNearbyNetworks(entries)); assert(entries.size()==2);
  WiFi.result=0; assert(scanNearbyNetworks(entries)); assert(entries.empty());
  assert(WiFi.deletes==3);
  std::cout << htmlPage("",entries).value;
  server.args["ssid"]=" weaker "; server.args["pass"]="sample-test-password";
  usb=false; handleSave(entries); assert(server.code==409 && WiFiManagerV2::saves==0 && !restarted);
  usb=true; server.args["ssid"]=""; handleSave(entries);
  assert(server.code==400 && WiFiManagerV2::saves==0);
  server.args["ssid"]=" weaker "; handleSave(entries);
  assert(server.code==200 && WiFiManagerV2::saves==1 && WiFiManagerV2::name==" weaker " && restarted);
  assert(server.body.value.find("sample-test-password")==std::string::npos);
}
`)
  if (output === null) return

  const [withNetworks, empty] = output.split('\n@@EMPTY@@\n')
  assert.match(withNetworks, /value='Home&lt;&amp;&#39;&quot; '/)
  assert.match(withNetworks, /href='\/scan'/)
  assert.doesNotMatch(empty, /name='ssid'/)
  assert.match(empty, /No networks found/)
  assert.match(empty, /href='\/scan'/)
  assert.match(empty, /Enter hidden network/)

  function usePage(html, radios) {
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1]
    assert.ok(script)
    const fields = Object.fromEntries(['networkPicker', 'manualNetwork', 'manual', 'selectedSsid', 'selectedNetwork', 'passwordSection', 'pass']
      .map(id => [id, { hidden: id !== 'networkPicker', required: false, value: '', focus() {} }]))
    const context = { document: { getElementById: id => fields[id], querySelectorAll: () => radios } }
    runInNewContext(script, context)
    return { context, fields }
  }
  const radio = { value: ' weaker ', required: true, checked: true }
  const { context, fields } = usePage(withNetworks, [radio])
  context.selectNetwork(radio)
  assert.equal(fields.selectedSsid.textContent, ' weaker ')
  assert.equal(fields.passwordSection.hidden, false)
  fields.pass.value = 'do-not-keep'
  context.changeNetwork()
  assert.equal(radio.checked, false)
  assert.equal(radio.required, true)
  assert.equal(fields.pass.value, '')
  context.selectNetwork(radio) // reselect the same network after Change
  assert.equal(fields.selectedNetwork.hidden, false)
  context.showHiddenNetwork()
  assert.equal(fields.manual.required, true)
  assert.equal(radio.required, false)
  assert.equal(fields.passwordSection.hidden, false)
  context.changeNetwork()
  assert.equal(fields.manual.required, false)
  assert.equal(radio.required, true)
  const noResults = usePage(empty, [])
  noResults.context.showHiddenNetwork()
  assert.equal(noResults.fields.manual.required, true)
  noResults.context.changeNetwork()
  assert.equal(noResults.fields.networkPicker.hidden, false)
  assert.equal(noResults.fields.manual.required, false)
})

test('real offline policy sleeps after three failed cycles and keeps protection on power changes', t => {
  const fragment = frame.slice(frame.indexOf('static void sleepAfterBatteryWifiFailure() {'),
    frame.indexOf('// Device status post (wake heartbeat)'))
  compileRun(t, `
#include <cassert>
#include <cmath>
#include <cstdint>
#include <limits>
#include <string>
using std::isnan;
struct PowerSenseDebug { bool stable; bool usbPresent; };
struct BatteryState { float rawVoltage; };
static const int WIFI_FAILED_WAKE_CYCLES_BEFORE_OFFLINE=3;
static const float RECOVERY_DISPLAY_MIN_V=3.35f;
uint8_t g_wifiFailedWakeCycles=0;
bool g_wifiOfflineLock=false, setupPendingScreenDisplayed=true;
int radiosOff=0, deep=0, shelf=0, draws=0, shutdowns=0, restarts=0, protectCalls=0;
bool protectionOK=true;
float voltage=3.9f;
PowerSenseDebug powerNow{true,false}, powerAfter{true,false};
int samples=0;
std::string marker;
struct { void printf(const char*, unsigned, unsigned){} void println(const char*){} } Serial;
struct { void disconnect(bool,bool){} void mode(int){ ++radiosOff; } } WiFi;
enum { WIFI_OFF };
struct { void restart(){ ++restarts; } } ESP;
PowerSenseDebug readPowerSenseDebug(){ return samples++ == 0 ? powerNow : powerAfter; }
bool enforceBatteryCutoffDuringAwake(const char*, BatteryState& b, const PowerSenseDebug&){
  ++protectCalls; b.rawVoltage=voltage; return protectionOK;
}
namespace UpdateChecker { void saveFirmwareVersion(const char* s){ marker=s; } }
void ensureDisplay(){ assert(marker=="wifi-offline"); }
namespace ScreenPairing { void showWifiDisconnected(){ ++draws; } }
void shutdownDisplay(){ ++shutdowns; }
void goToShelfSleep(bool usb){ assert(!usb); ++shelf; }
void goToSleep(bool usb){ assert(!usb); ++deep; }
${fragment}
void reset(){
  g_wifiFailedWakeCycles=0; g_wifiOfflineLock=false; setupPendingScreenDisplayed=true;
  radiosOff=deep=shelf=draws=shutdowns=restarts=protectCalls=samples=0;
  protectionOK=true; voltage=3.9f; powerNow=powerAfter={true,false}; marker.clear();
}
int main(){
  reset();
  for (int i=0;i<2;++i){ samples=0; sleepAfterBatteryWifiFailure(); }
  assert(deep==2 && draws==0 && !g_wifiOfflineLock);
  samples=0; sleepAfterBatteryWifiFailure();
  assert(g_wifiOfflineLock && shelf==1 && draws==1 && shutdowns==1 && marker=="wifi-offline");
  assert(!setupPendingScreenDisplayed && protectCalls==3 && radiosOff==3);
  reset(); g_wifiFailedWakeCycles=2; protectionOK=false;
  sleepAfterBatteryWifiFailure(); assert(draws==0 && shelf==0 && !g_wifiOfflineLock);
  reset(); g_wifiFailedWakeCycles=2; voltage=3.30f;
  sleepAfterBatteryWifiFailure(); assert(draws==0 && shelf==1 && marker.empty());
  reset(); g_wifiFailedWakeCycles=2; voltage=std::numeric_limits<float>::quiet_NaN();
  sleepAfterBatteryWifiFailure(); assert(draws==0 && shelf==1);
  reset(); powerNow={true,true}; g_wifiFailedWakeCycles=2;
  sleepAfterBatteryWifiFailure(); assert(restarts==1 && draws==0 && shelf==0);
  reset(); powerAfter={true,true}; g_wifiFailedWakeCycles=2;
  sleepAfterBatteryWifiFailure(); assert(restarts==1 && draws==1 && shelf==0);
}
`)
})

test('initial and recovery setup use one password-free AP with the original screen', () => {
  assert.match(portal, /if \(!usbPresentNow\(\) \|\| !WiFi\.softAP\(apSsid\.c_str\(\), nullptr, 1, 0, 1\)\)/)
  assert.equal((portal.match(/WiFi\.softAP\(/g) ?? []).length, 1)
  assert.match(portal, /ScreenPairing::showWifiSetup\(apSsid\.c_str\(\)\)/)
  assert.doesNotMatch(portal, /esp_random\(\)|char key\[/)
  const setupScreen = screen.split('static void drawWifiSetup(void* vctx) {')[1].split('void showWifiSetup(')[0]
  assert.doesNotMatch(setupScreen, /Setup password|passwordLine|ctx->key/)
  assert.match(setupScreen, /"Setup can take up to 1 minute", FRAME_Y \+ 393, &FreeMonoBold9pt7b/)
  assert.match(portal, /if \(!usbPresentNow\(\)\) \{[\s\S]*?server\.stop\(\);[\s\S]*?dnsServer\.stop\(\);[\s\S]*?WiFi\.softAPdisconnect\(true\);/)
})

test('real portal startup offers an open AP for initial setup and paired recovery, then closes on unplug', t => {
  // Exercise the production startup/cleanup and original screen drawing
  // (including exact text, font and position) with host adapters.
  const run = portal.slice(portal.indexOf('namespace ProvisioningPortal {'))
  const setup = screen.slice(screen.indexOf('struct WifiCtx {'), screen.indexOf('// ---- WIFI DISCONNECTED ----'))
  compileRun(t, `
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>
#include <utility>
using String=std::string;
static String apSsid, displayedName, redrawMarker;
struct Draw { String text; int y, font; };
static std::vector<Draw> rows;
int FRAME_Y=0, FreeMonoBold18pt7b=18, FreeMonoBold12pt7b=12, FreeMonoBold9pt7b=9;
void drawCenteredInFrame(const char* text,int y,int* font){ rows.push_back({text,y,*font}); }
void renderPage(void (*draw)(void*),void* ctx){ draw(ctx); }
namespace ScreenPairing {
${setup}
}
bool usb=true, paired=false;
int scans=0, opens=0, closes=0, serverStops=0, dnsStops=0, clientRequests=0;
String openedName;
namespace DeviceIdentity { bool hasToken(){ return paired; } }
namespace UpdateChecker { void saveFirmwareVersion(const char* v){ redrawMarker=v; } }
bool usbPresentNow(){ return usb; }
void delay(int){}
uint32_t millis(){ return 0; }
struct Restart {};
struct { void restart(){throw Restart{};} } ESP;
struct IPAddress {};
enum { WIFI_STA, HTTP_GET, HTTP_POST };
struct {
  void macAddress(uint8_t* mac){mac[4]=0xAB;mac[5]=0xCD;}
  void mode(int mode){assert(mode==WIFI_STA);}
  void setAutoReconnect(bool on){assert(!on);}
  void disconnect(bool,bool){}
  bool softAP(const char* ssid,const char* pass,int channel,int hidden,int clients){
    assert(usb && scans>0 && pass==nullptr && channel==1 && hidden==0 && clients==1);
    ++opens; openedName=ssid; return true;
  }
  IPAddress softAPIP(){return {};}
  void softAPdisconnect(bool off){assert(off);++closes;}
} WiFi;
struct ScannedNetwork {};
bool scanNearbyNetworks(std::vector<ScannedNetwork>& networks){++scans;networks.resize(1);return true;}
String htmlPage(const String&,const std::vector<ScannedNetwork>&){return "";}
void handleRoot(const std::vector<ScannedNetwork>&){}
void handleSave(const std::vector<ScannedNetwork>&){}
void handleNotFound(){}
struct Server {
  template<typename Fn> void on(const char*,int,Fn){}
  template<typename Fn> void onNotFound(Fn){}
  void begin(){}
  void stop(){++serverStops;}
  void sendHeader(const char*,const char*){}
  void send(int,const char*,const String&){}
  void handleClient(){
    // Client reached the portal without needing any temporary AP key.
    ++clientRequests;
    usb=false;
  }
} server;
const int DNS_PORT=53;
struct {
  void start(int,const char*,IPAddress){}
  void processNextRequest(){}
  void stop(){++dnsStops;}
} dnsServer;
struct {
  template<typename T> void println(const T&){}
  template<typename T> void print(const T&){}
} Serial;
${run}
static void runUntilRestart(){
  bool restarted=false;
  try { ProvisioningPortal::runBlocking(); } catch(const Restart&) { restarted=true; }
  assert(restarted);
}
int main(){
  usb=false;
  runUntilRestart(); assert(opens==0 && scans==0 && rows.empty());
  for(bool alreadyPaired : {false,true}){
    paired=alreadyPaired;usb=true;
    scans=opens=closes=serverStops=dnsStops=clientRequests=0;
    redrawMarker.clear();rows.clear();
    runUntilRestart();
    assert(opens==1 && closes==1 && scans==1 && clientRequests==1);
    assert(serverStops==1 && dnsStops==1 && !usb);
    assert(openedName==(paired?"FRAME-000-ABCD-Setup":"FRAME-000-ABCD"));
    assert(redrawMarker==(paired?"wifi-setup":""));
    const std::vector<Draw> expected={
      {openedName,150,18},
      {"1. Open Wi-Fi settings on your phone",220,12},
      {"2. Connect to "+openedName,258,12},
      {"3. Choose your home Wi-Fi",296,12},
      {"4. Enter your Wi-Fi password",334,12},
      {"Setup can take up to 1 minute",393,9},
      {"If nothing happens, reconnect the charging cable",432,9}
    };
    assert(rows.size()==expected.size());
    for(size_t i=0;i<expected.size();++i){
      assert(rows[i].text==expected[i].text && rows[i].y==expected[i].y && rows[i].font==expected[i].font);
    }
  }
}
`)
})
