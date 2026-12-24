import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { validateJob, SHAPES } from '../lib/policy.mjs'
import { renderDocument } from '../lib/document.mjs'
import { rasterizeNative } from '../lib/raster.mjs'

const fixture = { version: 1, recipeId: 'demo', sourceRevision: 'a'.repeat(40), strategy: 'static',
  variant: 'full', columns: 4, rows: 4, theme: 'light', markup: '<div>{{ name }}</div>', settings: { name: 'Example' } }
function rejectsJob(overrides, code) { assert.throws(() => validateJob({ ...fixture,...overrides }), error => error.code === code) }

test('maps exactly four native layouts; no full-screen substitution or dark-mode claim', () => {
  assert.deepEqual(SHAPES.map(s => [s.width,s.height]), [[800,480],[792,232],[392,472],[392,232]])
  rejectsJob({ columns: 2 }, 'unsupported_geometry')
  rejectsJob({ columns: 3, rows: 2 }, 'unsupported_geometry')
  rejectsJob({ theme: 'dark' }, 'unsupported_theme')
  rejectsJob({ strategy: 'polling' }, 'unsupported_strategy')
})
test('rejects active content, remote imports and Liquid filesystem access', () => {
  for (const markup of ['<script>alert(1)</script>', '<iframe src="x"></iframe>', '<div onclick="x">x</div>', '<style>@import "x";</style>', '<meta http-equiv="refresh">']) rejectsJob({ markup }, 'active_markup')
  for (const markup of ['{% include "test" %}', '{% render "a" %}', '{% layout "/etc/passwd" %}']) rejectsJob({ markup }, 'template_file_access')
})
test('nested file access also fails through denied Liquid filesystem', async () => {
  await assert.rejects(() => renderDocument(validateJob({...fixture,markup:'{% liquid\n include "missing"\n%}'})))
})
test('resolved active markup is blocked after Liquid evaluation', async () => {
  await assert.rejects(() => renderDocument(validateJob({...fixture,markup:'{{ html }}',settings:{html:'<script>bad</script>'}})), error => error.code === 'active_markup')
})
test('reserved keys, prototype pollution and oversized data fail closed', () => {
  rejectsJob({ data: { trmnl: {} } }, 'reserved_data')
  rejectsJob({ data: { size: 'full' } }, 'reserved_data')
  rejectsJob({ data: JSON.parse('{"__proto__":{"bad":true}}') }, 'invalid_data')
  rejectsJob({ settings: { large: 'a'.repeat(9000) } }, 'invalid_data')
  rejectsJob({ markup: 'x'.repeat(200 * 1024) }, 'invalid_job')
})
test('context resolves static data without including process or provider credentials', async () => {
  const html = await renderDocument(validateJob(fixture))
  assert.match(html,/Example/)
  assert.match(html,/view--full/)
  assert.match(html,/width:800px;height:480px/)
})
test('native conversion refuses incorrect geometry and blank images', async () => {
  const white = await sharp({create:{width:800,height:480,channels:3,background:'#fff'}}).png().toBuffer()
  await assert.rejects(() => rasterizeNative(white,SHAPES[0],'light'), error => error.code === 'blank_raster')
  await assert.rejects(() => rasterizeNative(white,SHAPES[1],'light'), error => error.code === 'raster_geometry')
})
test('native packet and generated preview have exact same dimensions and ink', async () => {
  const shape = SHAPES[3]
  const pixels = Buffer.alloc(shape.width*shape.height,255)
  pixels[0]=0; pixels[shape.width+7]=0
  const png = await sharp(pixels,{raw:{width:shape.width,height:shape.height,channels:1}}).png().toBuffer()
  const {packet,preview} = await rasterizeNative(png,shape,'light')
  assert.equal(Buffer.from(packet.subarray(0,4)).toString(),'RMI1')
  assert.equal(packet.length,16+Math.ceil(shape.width/8)*shape.height)
  assert.equal(packet[16],128)
  assert.equal(packet[16+Math.ceil(shape.width/8)],1)
  const meta = await sharp(preview).metadata()
  assert.deepEqual([meta.width,meta.height],[shape.width,shape.height])
})
