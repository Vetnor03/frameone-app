"""Exercise the firmware cache across USB redraws with a changing shopping list."""
from pathlib import Path
import re
import subprocess

SRC = Path(__file__).resolve().parents[1] / "src"
SKETCH = (SRC / "frame_v2.5.1.ino").read_text()
MODULE = (SRC / "modules" / "ModuleGroceries.cpp").read_text()


def function(source, signature):
    start = source.index(signature)
    return source[start:source.index("\n}", start) + 2]


def test_groceries_refreshes_once_per_display_pass(tmp_path):
    full = function(SKETCH, "static bool renderLoadedDashboard(")
    smart = function(SKETCH, "static bool renderSmartDashboard(")
    full_setup = full[:full.index("Layout::drawWithContent")]
    partial_setup = smart[smart.index("DisplayCore::setBatteryStatus"):smart.index("for (uint8_t i = 0; i < plan.regionCount")]
    reset = r"ModuleGroceries::setConfig\(&g_cfg\);"
    cache = MODULE[MODULE.index("static const FrameConfig* g_cfg"):MODULE.index("static GroceryCache g_cache;")]
    # Use the real module cache, setup and lazy loader. Only the network is stubbed.
    program = """
#include <cassert>
struct FrameConfig {} g_cfg;
namespace ModuleGroceries {
""" + cache + """
static GroceryCache g_cache;
""" + function(MODULE, "static void clearCache(") + """
int reads = 0;
int serverCount = 1;
static bool fetchGroceries() {
  ++reads;
  clearCache();
  g_cache.loaded = true;
  g_cache.ok = serverCount >= 0;
  if (g_cache.ok) g_cache.count = serverCount;
  return g_cache.ok;
}
""" + function(MODULE, "static void ensureLoaded(") + "\n" + function(MODULE, "void setConfig(") + """
}
void full() { """ + " ".join(re.findall(reset, full_setup)) + """ }
void partial() { """ + " ".join(re.findall(reset, partial_setup)) + """ }
int main() {
  namespace g = ModuleGroceries;
  full();
  assert(g::reads == 0); // no request until this cell is actually drawn
  g::ensureLoaded();
  assert(g::g_cache.count == 1);
  g::serverCount = 2;
  full();
  g::ensureLoaded(); g::ensureLoaded();
  assert(g::reads == 2 && g::g_cache.count == 2);
  g::serverCount = 3;
  partial();
  g::ensureLoaded(); g::ensureLoaded();
  assert(g::reads == 3 && g::g_cache.count == 3);
  g::serverCount = 0;
  partial(); g::ensureLoaded();
  assert(g::g_cache.ok && g::g_cache.count == 0);
  g::serverCount = -1;
  full(); g::ensureLoaded();
  assert(!g::g_cache.ok);
  g::serverCount = 2;
  partial(); g::ensureLoaded();
  assert(g::reads == 6 && g::g_cache.ok && g::g_cache.count == 2);
}
"""
    binary = tmp_path / "groceries_refresh"
    subprocess.run(["g++", "-std=c++11", "-x", "c++", "-", "-o", str(binary)],
                   input=program, text=True, check=True)
    subprocess.run([str(binary)], check=True)
    assert full.count("ModuleGroceries::setConfig(") == 1
    assert smart.count("ModuleGroceries::setConfig(") == 1
