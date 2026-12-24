import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildDemoInkPlane, crc32, encodeInkPlane, geometryForSpans, isCellGeometry, HEADER_BYTES } from '../app/lib/externalImage/inkPlane.mjs'

test('CRC32 interoperable known vector', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926)
})

test('all 16 shapes × both themes encode exactly one native-size packet', () => {
  for (let columns = 1; columns <= 4; columns++) {
    for (let rows = 1; rows <= 4; rows++) {
      const { width, height } = geometryForSpans(columns, rows)
      assert.ok(isCellGeometry(width, height))
      for (const theme of ['light', 'dark']) {
        const packet = buildDemoInkPlane(width, height, theme, 3)
        const view = new DataView(packet.buffer)
        assert.equal(Buffer.from(packet.subarray(0,4)).toString(), 'RMI1')
        assert.equal(view.getUint16(4,true), width)
        assert.equal(view.getUint16(6,true), height)
        assert.equal(packet[8], theme === 'dark' ? 1 : 0)
        assert.equal(packet.length, HEADER_BYTES + Math.ceil(width/8)*height)
        assert.equal(view.getUint32(12,true), crc32(packet.subarray(HEADER_BYTES)))
        assert.ok(packet.subarray(HEADER_BYTES).some(x => x))
        assert.ok(packet.length <= 48016)
      }
    }
  }
  assert.deepEqual(geometryForSpans(4,4), {width:800,height:480})
  assert.deepEqual(geometryForSpans(2,2), {width:392,height:232})
  assert.equal(geometryForSpans(0,4), null)
})

test('wrong geometry, non-exact byte counts and unsupported themes are rejected, never stretched', () => {
  const g = geometryForSpans(2,1)
  const exact = new Uint8Array(g.width*g.height/8)
  assert.throws(() => encodeInkPlane({...g,theme:'light',ink:exact.subarray(1)}), RangeError)
  assert.throws(() => encodeInkPlane({...g,theme:'auto',ink:exact}), RangeError)
  assert.throws(() => encodeInkPlane({width:400,height:120,theme:'light',ink:exact}), RangeError)
  assert.throws(() => buildDemoInkPlane(g.width,g.height,'light',16), RangeError)
})

test('fixture sizes reflow instead of stretching: different chart bar counts', () => {
  for (const [columns, expected] of [[1,4],[2,8],[3,12],[4,12]]) {
    const { width, height } = geometryForSpans(columns,2)
    const bytes=buildDemoInkPlane(width,height,'light',0).subarray(HEADER_BYTES)
    const stride=width/8
    const y=height-26
    let runs=0
    let previous=false
    for (let x=0; x<width; x++) {
      const ink=Boolean(bytes[y*stride+(x>>3)] & (128>>(x&7)))
      if (ink && !previous) runs++
      previous=ink
    }
    assert.equal(runs,expected)
  }
})

test('experimental device endpoint is off unless one engineering device is explicitly configured', () => {
  const source=readFileSync(new URL('../app/api/device/external-image/route.ts',import.meta.url),'utf8')
  assert.match(source,/EXTERNAL_IMAGE_TEST_DEVICE_ID/)
  assert.match(source,/!allowedDeviceId \|\| deviceId !== allowedDeviceId/)
  assert.match(source,/data\.device_token !== token/)
  assert.match(source,/Content-Length/)
  assert.match(source,/private, no-store/)
  assert.doesNotMatch(source,/fetch\(/)
})
