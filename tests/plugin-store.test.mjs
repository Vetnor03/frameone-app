import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { CELL_SHAPES, filterPlugins, firstPreview, previewForShape, shapeForSpans } from '../app/lib/plugins/store.mjs'

const fixtures = JSON.parse(fs.readFileSync(new URL('../app/lib/plugins/preview-fixtures.json', import.meta.url), 'utf8'))
const [school, countdown] = fixtures

test('shape inventory follows native cell geometry, not generic resized screenshots', () => {
  assert.deepEqual(CELL_SHAPES.map(({width,height}) => [width,height]), [[800,480],[792,232],[392,472],[392,232]])
  assert.equal(shapeForSpans(4, 2).id, 'wide')
  assert.equal(shapeForSpans(3, 2), null)
})

test('every actual preview PNG has the exact registered native pixel geometry', () => {
  for (const plugin of fixtures) {
    for (const preview of plugin.previews) {
      const png = Buffer.from(preview.pngBase64, 'base64')
      assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
      assert.equal(png.readUInt32BE(16),preview.width)
      assert.equal(png.readUInt32BE(20),preview.height)
      assert.equal(previewForShape(plugin, preview.shape),preview)
    }
  }
})

test('missing or wrong-size preview fails closed, with no full-screen fallback', () => {
  assert.equal(previewForShape(countdown,'full'),null)
  assert.equal(previewForShape(countdown,'wide'),null)
  assert.equal(previewForShape(school,'unknown'),null)
  assert.equal(previewForShape({...school, previews: [{...school.previews[0], width: 1}]}, 'full'),null)
  assert.equal(firstPreview(countdown).shape,'tall')
})

test('search, category and cell size jointly filter real cards', () => {
  assert.deepEqual(filterPlugins(fixtures,{query:' SCHOOL baidan '}),[school])
  assert.deepEqual(filterPlugins(fixtures,{category:'Productivity',shape:'wide'}),[school])
  assert.deepEqual(filterPlugins(fixtures,{category:'Lifestyle',shape:'quarter'}),[countdown])
  assert.deepEqual(filterPlugins(fixtures,{category:'Lifestyle',shape:'full'}),[])
})

test('source attribution is retained and sample previews are local PNGs', () => {
  for (const plugin of fixtures) {
    assert.ok(plugin.author)
    assert.equal(plugin.license,'MIT')
    assert.match(plugin.source,/^https:\/\/github\.com\/[\w-]+\/[\w-]+\/tree\/[0-9a-f]{40}$/)
    assert.ok(plugin.previews.every(p => !Object.hasOwn(p,'url')))
  }
})
