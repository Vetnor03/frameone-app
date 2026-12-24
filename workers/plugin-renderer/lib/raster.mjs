import sharp from 'sharp'
import { encodeInkPlane } from '../../../app/lib/externalImage/inkPlane.mjs'
import { RenderRejection } from './policy.mjs'

export async function rasterizeNative(png, shape, theme) {
  const { width, height } = shape
  const image = sharp(png, { limitInputPixels: 800 * 480 })
  const meta = await image.metadata()
  if (meta.width !== width || meta.height !== height || theme !== 'light') throw new RenderRejection('raster_geometry')
  const { data, info } = await image.flatten({ background: '#fff' }).greyscale().raw().toBuffer({ resolveWithObject: true })
  if (info.channels !== 1 || data.length !== width * height) throw new RenderRejection('raster_geometry')
  const stride = Math.ceil(width / 8)
  const ink = new Uint8Array(stride * height)
  const pixels = Buffer.alloc(width * height, 255)
  let count = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width + x] < 128) {
        ink[y * stride + (x >> 3)] |= 0x80 >> (x & 7)
        pixels[y * width + x] = 0
        count++
      }
    }
  }
  if (count === 0 || count === width * height) throw new RenderRejection('blank_raster')
  const packet = encodeInkPlane({ width, height, theme, ink })
  const preview = await sharp(pixels, { raw: { width, height, channels: 1 } }).png().toBuffer()
  return { packet, preview, blackPercent: Math.round(count * 1000 / (width * height)) / 10 }
}
