"""Exercise the production power refresh with a fake panel, clock, NVS and network."""
from pathlib import Path
import subprocess

SRC = Path(__file__).parents[1] / "src"
MAIN = (SRC / "frame_v2.5.1.ino").read_text()
CHECK = (SRC / "network/UpdateChecker.cpp").read_text()


def test_charger_reconcile(tmp_path):
    storage = CHECK[CHECK.index("bool UpdateChecker::usbRedrawNeeded"):CHECK.index("void UpdateChecker::saveUsbPresent")]
    refresh = MAIN[MAIN.index("static void refreshPowerOverlayIfNeeded"):MAIN.index("static InteractiveModeResult runInteractiveMode")]
    harness = r"""
#include <cassert>
#include <new>
#include <cstdint>
struct Store {
  int drawn = -1, writes = 0;
  bool isKey(const char*) { return drawn >= 0; }
  bool getBool(const char*, bool) { return drawn == 1; }
  void putBool(const char*, bool level) { drawn = level; ++writes; }
} prefs;
namespace UpdateChecker { bool usbRedrawNeeded(bool); void recordDrawnUsb(bool); }
struct FrameConfig { bool powerSaver = false; int layout = 1; } g_cfg;
struct PowerSenseDebug { bool stable, usbPresent; } pin{true,true};
struct BatteryState {};
struct SmartRenderState { bool newsSnapshotReady = false; };
struct SmartDisplayPlan { enum Type { NONE, FULL } type = NONE; };
bool setupPendingScreenDisplayed = false, g_powerRefreshPending = true, g_bootConfigReady = false;
bool fail = false, flip = false, forceFull = false, icon = false;
int revision = 2, draws = 0, commits = 0, shown = 0;
uint32_t now = 1, g_powerRetryAtMs = 0;
uint32_t millis() { return now; }
struct Radio { bool isConnected(){return true;} int localIP(){return 1;} } WiFi;
struct Log { void println(const char*){} } Serial;
PowerSenseDebug readPowerSenseDebug(){ return pin; }
void setPowerSaverMode(bool){}
namespace DeviceIdentity { int getToken(){return 1;} }
namespace FrameConfigApi {
  enum { FETCH_OK };
  int fetchWithStatus(FrameConfig& cfg, int){ cfg.layout = revision; return fail ? 1 : FETCH_OK; }
}
namespace SmartRefresh {
  bool fetchRenderState(int,const char*,SmartRenderState&){ if(flip) pin.usbPresent = !pin.usbPresent; return true; }
  void commitSuccessfulDisplay(const SmartRenderState&,const SmartDisplayPlan& p){assert(p.type==SmartDisplayPlan::FULL);++commits;}
}
namespace ModuleNews { void invalidate(){} }
namespace DisplayCore { void forceNextFullRefresh(bool f){forceFull=f;} }
bool renderLoadedDashboard(const BatteryState&,const PowerSenseDebug& p){
  assert(forceFull); forceFull=false; ++draws; icon=p.usbPresent; shown=g_cfg.layout;
  UpdateChecker::recordDrawnUsb(icon); g_powerRefreshPending=false; return true;
}
void postDeviceStatus(const BatteryState&,const PowerSenseDebug&,bool){}
"""
    checks = r"""
int main(){
  using namespace UpdateChecker;
  auto refresh=[](){auto sample=pin;refreshPowerOverlayIfNeeded({},sample);};
  assert(usbRedrawNeeded(true));
  refresh(); assert(icon && shown==2 && draws==1 && commits==1);
  refresh(); assert(draws==1);
  recordDrawnUsb(true); assert(prefs.writes==1);
  pin.usbPresent=false; revision=3; fail=true;
  g_powerRefreshPending=usbRedrawNeeded(false);
  refresh(); assert(draws==1 && g_cfg.layout==2 && usbRedrawNeeded(false));
  fail=false; refresh(); assert(draws==1);
  now+=10001; refresh(); assert(!icon && shown==3 && draws==2);
  pin.usbPresent=true; revision=4; flip=true; g_powerRefreshPending=true;
  refresh(); assert(draws==2 && !pin.usbPresent);
  flip=false; pin.usbPresent=true;
  g_powerRefreshPending=usbRedrawNeeded(true); // reboot after detection, before draw
  refresh(); assert(draws==3 && icon && shown==4 && !usbRedrawNeeded(true));
}
"""
    source = tmp_path / "charger.cpp"
    source.write_text(harness + storage + refresh + checks)
    binary = tmp_path / "charger"
    subprocess.run(["g++", "-std=c++17", str(source), "-o", str(binary)], check=True)
    subprocess.run([str(binary)], check=True)
