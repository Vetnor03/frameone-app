// Provider-neutral, versioned binary transport; no provider-specific sizing
// or styling lives on the frame. Backend must supply exact-sized ink bits.
export const PANEL_WIDTH = 800
export const PANEL_HEIGHT = 480
export const HEADER_BYTES = 16
export const CELL_INSET = 4

export function geometryForSpans(columns, rows) {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) ||
      columns < 1 || columns > 4 || rows < 1 || rows > 4) return null
  const full = columns === 4 && rows === 4
  const inset = full ? 0 : CELL_INSET
  return { width: columns * 200 - 2 * inset, height: rows * 120 - 2 * inset }
}

export function isCellGeometry(width, height) {
  for (let columns = 1; columns <= 4; columns++) {
    for (let rows = 1; rows <= 4; rows++) {
      const g = geometryForSpans(columns, rows)
      if (g.width === width && g.height === height) return true
    }
  }
  return false
}

export function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

// Strictly no resampling/stretching. The incoming raster must already match
// the actual requested geometry, with explicit light/dark rendering.
export function encodeInkPlane({ width, height, theme, ink }) {
  if (!isCellGeometry(width, height) || !['light', 'dark'].includes(theme))
    throw new RangeError('Unsupported cell geometry or theme')
  const stride = Math.ceil(width / 8)
  if (!(ink instanceof Uint8Array) || ink.length !== stride * height)
    throw new RangeError('Ink plane has wrong size')
  const remainder = width % 8
  if (remainder) {
    const mask = (1 << (8 - remainder)) - 1
    for (let y = 0; y < height; y++) if (ink[(y + 1) * stride - 1] & mask)
      throw new RangeError('Ink plane has nonzero padding')
  }
  const packet = new Uint8Array(HEADER_BYTES + ink.length)
  packet.set([82, 77, 73, 49]) // RMI1
  const header = new DataView(packet.buffer)
  header.setUint16(4, width, true)
  header.setUint16(6, height, true)
  packet[8] = theme === 'dark' ? 1 : 0
  header.setUint32(12, crc32(ink), true)
  packet.set(ink, HEADER_BYTES)
  return packet
}

// Synthetic, provider-free engineering fixture. Different aspect ratios
// reflow a chart into independently drawn pixels rather than stretching it.
export function buildDemoInkPlane(width, height, theme, slot) {
  if (!isCellGeometry(width, height) || !Number.isInteger(slot) || slot < 0 || slot > 15)
    throw new RangeError('Unsupported fixture request')
  const stride = Math.ceil(width / 8)
  const ink = new Uint8Array(stride * height)
  function pixel(x, y) {
    if (x >= 0 && y >= 0 && x < width && y < height)
      ink[y * stride + (x >> 3)] |= 0x80 >> (x & 7)
  }
  function rect(x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) pixel(xx, yy)
  }
  const margin = Math.max(8, Math.min(24, Math.floor(Math.min(width, height) / 10)))
  const chartW = width - margin * 2
  const chartTop = margin + 10
  const chartH = height - chartTop - margin
  const count = width >= 500 ? 12 : width >= 300 ? 8 : 4
  const step = Math.floor(chartW / count)
  // Fixture slot marker assists physical multi-cell validation.
  for (let i = 0; i <= slot; i++) rect(margin + i * 5, margin, 3, 5)
  rect(margin, chartTop + chartH - 2, chartW, 2)
  for (let i = 0; i < count; i++) {
    const h = Math.max(5, Math.floor((chartH - 4) * ((i + slot) % 5 + 1) / 6))
    rect(margin + i * step + 3, chartTop + chartH - 2 - h, Math.max(2, step - 6), h)
  }
  return encodeInkPlane({ width, height, theme, ink })
}
