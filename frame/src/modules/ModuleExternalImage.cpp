#include "ModuleExternalImage.h"
#if FRAME_EXTERNAL_IMAGE_EXPERIMENTAL
#include "ExternalImagePacket.h"
#include "DisplayCore.h"
#include "Theme.h"
#include "NetClient.h"
#include "DeviceIdentity.h"
#include <esp_heap_caps.h>

namespace ModuleExternalImage {
namespace {
using namespace ExternalImagePacket;
struct CacheEntry {
  uint8_t* packet = nullptr;
  size_t size = 0;
  Geometry geometry = {0,0,0,0};
  bool attempted = false;
};
CacheEntry cache[MAX_GRID_CELLS];
ThemeKey renderTheme = THEME_LIGHT;
size_t allocated = 0;
constexpr size_t maxBytes = kPanelBytes + MAX_GRID_CELLS*kHeaderBytes;

Geometry geometryOf(const Cell& c) {
  return contentGeometry({c.x,c.y,c.w,c.h});
}
ExternalImagePacket::Theme packetTheme() { return renderTheme == THEME_DARK ? Dark : Light; }
bool sameGeometry(const Geometry& a, const Geometry& b) {
  return a.x==b.x && a.y==b.y && a.w==b.w && a.h==b.h;
}
void discard(CacheEntry& entry) {
  if (entry.packet) {
    heap_caps_free(entry.packet);
    allocated -= entry.size;
  }
  entry.packet = nullptr;
  entry.size = 0;
}
} // namespace

void finishRender() {
  for (auto& entry : cache) {
    discard(entry);
    entry=CacheEntry{};
  }
}
void beginRender(ThemeKey theme) {
  finishRender();
  renderTheme=theme;
}
void preload(const Cell& cell) {
  if (cell.slot>=MAX_GRID_CELLS) return;
  CacheEntry& entry=cache[cell.slot];
  const Geometry g=geometryOf(cell);
  if (entry.attempted) return;
  entry.attempted=true;
  entry.geometry=g;
  const size_t payload=payloadSize(g);
  if (!payload || payload>kPanelBytes || payload+kHeaderBytes>maxBytes-allocated ||
      !DeviceIdentity::hasToken() || !DeviceIdentity::hasDeviceId()) return;
  entry.size=payload+kHeaderBytes;
  // Alfred-only opt-in; never dip into internal heap needed by Wi-Fi/TLS/OTA.
  entry.packet=static_cast<uint8_t*>(heap_caps_malloc(entry.size, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT));
  if (!entry.packet) { entry.size=0; return; }
  allocated+=entry.size;
  String url=String(BASE_URL)+"/api/device/external-image?device_id="+DeviceIdentity::getDeviceId()+
    "&slot="+String(cell.slot)+"&width="+String(g.w)+"&height="+String(g.h)+
    "&theme="+(renderTheme==THEME_DARK?"dark":"light");
  View view;
  int httpCode=0;
  if (!NetClient::httpGetAuthExact(url, DeviceIdentity::getToken(), entry.packet, entry.size, httpCode) ||
      !parse(entry.packet,entry.size,g,packetTheme(),view)) {
    discard(entry);
  }
}
bool render(const Cell& cell) {
  if (cell.slot>=MAX_GRID_CELLS) return false;
  const CacheEntry& entry=cache[cell.slot];
  const Geometry g=geometryOf(cell);
  if (!entry.packet || !sameGeometry(entry.geometry,g) || Theme::get()!=renderTheme) return false;
  // Preload has already checked CRC, dimensions, theme, exact byte count.
  // The native display interprets the byte plane in place: never upscale,
  // crop or stretch, and never issue network traffic from paged drawing.
  DisplayCore::get().drawBitmap(g.x,g.y,entry.packet+kHeaderBytes,g.w,g.h,Theme::ink());
  return true;
}
} // namespace ModuleExternalImage
#endif
