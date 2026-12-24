#pragma once
#include <stddef.h>
#include <stdint.h>

// Provider-neutral REMIND Ink Plane (RMI1). Packed, row-major MSB-first
// theme-relative ink; zero means paper. No scaling, decompression, or code.
namespace ExternalImagePacket {
constexpr int kPanelWidth = 800;
constexpr int kPanelHeight = 480;
constexpr size_t kHeaderBytes = 16;
constexpr size_t kPanelBytes = 48000;
constexpr int kInset = 4;
enum Theme : uint8_t { Light = 0, Dark = 1 };

struct Geometry {
  int x, y, w, h;
};

inline bool validGeometry(const Geometry& g) {
  return g.x >= 0 && g.y >= 0 && g.w > 0 && g.h > 0 &&
    g.w <= kPanelWidth && g.h <= kPanelHeight &&
    g.x <= kPanelWidth - g.w && g.y <= kPanelHeight - g.h;
}

// Leave a small gutter on all shared-cell boundaries, preserving divider
// pixels. Fullscreen content can use the complete panel.
inline Geometry contentGeometry(const Geometry& cell) {
  if (!validGeometry(cell)) return {0,0,0,0};
  if (cell.w == kPanelWidth && cell.h == kPanelHeight) return cell;
  if (cell.w <= 2*kInset || cell.h <= 2*kInset) return {0,0,0,0};
  return {cell.x+kInset, cell.y+kInset, cell.w-2*kInset, cell.h-2*kInset};
}
inline size_t stride(int width) { return (static_cast<size_t>(width)+7)/8; }
inline size_t payloadSize(const Geometry& g) {
  return validGeometry(g) ? stride(g.w)*static_cast<size_t>(g.h) : 0;
}
inline uint16_t read16(const uint8_t* p) {
  return static_cast<uint16_t>(p[0]) | (static_cast<uint16_t>(p[1]) << 8);
}
inline uint32_t read32(const uint8_t* p) {
  return static_cast<uint32_t>(p[0]) | (static_cast<uint32_t>(p[1])<<8) |
    (static_cast<uint32_t>(p[2])<<16) | (static_cast<uint32_t>(p[3])<<24);
}
inline uint32_t crc32(const uint8_t* bytes, size_t size) {
  uint32_t crc = 0xffffffffU;
  for (size_t i=0; i<size; ++i) {
    crc ^= bytes[i];
    for (int bit=0; bit<8; ++bit)
      crc = (crc >> 1) ^ (0xedb88320U & (0U-(crc & 1U)));
  }
  return crc ^ 0xffffffffU;
}
struct View {
  const uint8_t* bits;
  size_t size;
};
inline bool parse(const uint8_t* packet, size_t size, const Geometry& expected,
                  Theme theme, View& view) {
  view = {nullptr,0};
  const size_t bytes = payloadSize(expected);
  if (!packet || !bytes || bytes > kPanelBytes ||
      size != kHeaderBytes+bytes || (theme != Light && theme != Dark)) return false;
  if (packet[0]!='R' || packet[1]!='M' || packet[2]!='I' || packet[3]!='1' ||
      read16(packet+4)!=expected.w || read16(packet+6)!=expected.h ||
      packet[8]!=theme || packet[9] || packet[10] || packet[11]) return false;
  const uint8_t* bits = packet+kHeaderBytes;
  if (read32(packet+12)!=crc32(bits,bytes)) return false;
  // Padding bits may never be interpreted as visible pixels.
  const int remainder=expected.w%8;
  if (remainder) {
    const uint8_t padMask=static_cast<uint8_t>((1U<<(8-remainder))-1);
    for (int y=0;y<expected.h;++y)
      if (bits[(y+1)*stride(expected.w)-1]&padMask) return false;
  }
  view={bits,bytes};
  return true;
}
} // namespace ExternalImagePacket
