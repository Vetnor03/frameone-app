"""Exercise real Countdown cache methods across repeated USB display passes."""
from pathlib import Path
import re
import subprocess
import tempfile

SRC = Path(__file__).resolve().parents[1] / "src"
SKETCH = (SRC / "frame_v2.5.1.ino").read_text()
MODULE = (SRC / "modules" / "ModuleCountdown.cpp").read_text()


def function(source, signature):
    start = source.index(signature)
    return source[start:source.index("\n}", start) + 2]


def test_countdown_refreshes_once_per_display_pass():
    full = function(SKETCH, "static bool renderLoadedDashboard(")
    smart = function(SKETCH, "static bool renderSmartDashboard(")
    reset = r"ModuleCountdown::setConfig\(&g_cfg\);"
    full_setup = full[:full.index("Layout::drawWithContent")]
    partial_setup = smart[smart.index("DisplayCore::setBatteryStatus"):smart.index("for (uint8_t i = 0; i < plan.regionCount")]
    # Replay the setup calls around the actual cache implementation with a
    # deterministic network stub. Multiple pages/regions share a single fetch.
    cache = MODULE[MODULE.index("static const int MAX_EVENTS"):MODULE.index("static CountdownCache g_cache;")]
    program = """
#include <cassert>
#include <stddef.h>
struct FrameConfig {} g_cfg;
namespace ModuleCountdown {
static const FrameConfig* g_cfg = nullptr;
""" + cache + """
static CountdownCache g_cache;
""" + function(MODULE, "static void clearCache(") + """
int reads = 0;
static bool fetchCountdowns() {
  clearCache();
  g_cache.loaded = true;
  g_cache.ok = ++reads != 3;
  g_cache.count = g_cache.ok ? 1 : 0;
  g_cache.items[0].daysLeft = 10 - reads;
  return g_cache.ok;
}
""" + function(MODULE, "static void ensureLoaded(") + "\n" + function(MODULE, "void setConfig(") + """
}
void full() { """ + " ".join(re.findall(reset, full_setup)) + """ }
void partial() { """ + " ".join(re.findall(reset, partial_setup)) + """ }
int main() {
  namespace cd = ModuleCountdown;
  full();
  cd::ensureLoaded(); cd::ensureLoaded();
  assert(cd::reads == 1 && cd::g_cache.items[0].daysLeft == 9);
  full();
  cd::ensureLoaded();
  assert(cd::reads == 2 && cd::g_cache.items[0].daysLeft == 8);
  partial();
  cd::ensureLoaded(); cd::ensureLoaded();
  assert(cd::reads == 3 && !cd::g_cache.ok);
  partial();
  cd::ensureLoaded();
  assert(cd::reads == 4 && cd::g_cache.ok);
}
"""
    with tempfile.TemporaryDirectory() as directory:
        binary = Path(directory) / "countdown_refresh"
        subprocess.run(["g++", "-std=c++11", "-x", "c++", "-", "-o", str(binary)],
                       input=program, text=True, check=True)
        subprocess.run([str(binary)], check=True)
    assert full.count("ModuleCountdown::setConfig(") == 1
    assert smart.count("ModuleCountdown::setConfig(") == 1
