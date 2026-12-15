import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nextFrameNews, orderFrameNews, FRAME_NEWS_ROTATION_MS as hour } from '../app/lib/news/frameRotation.mjs'
const now = Date.parse('2026-12-15T09:00:00Z')
const source = (...ids) => ({ ok: true, feed: 'top', items: ids.map(id => ({ id, title: id })) })
const ids = (s, cursor) => orderFrameNews(s, cursor.ids).items.map(row => row.id)

test('a sleeping frame advances from its own previous headline, not the shared feed cursor', () => {
  const initial = nextFrameNews(source('isbadet', 'ssb', 'me', 'other'), null, now)
  const changedSharedOrder = source('isbadet', 'me', 'other', 'ssb')
  const next = nextFrameNews(changedSharedOrder, initial, now + 3 * hour)
  assert.deepEqual(ids(changedSharedOrder, next), ['ssb', 'me', 'other', 'isbadet'])
  assert.deepEqual(nextFrameNews(changedSharedOrder, next, now + 3 * hour + 1000), next)
})

test('new arrivals take priority; all 14 cycle independently of other clients', () => {
  const original = source(...Array.from({ length: 14 }, (_, i) => String(i)))
  let cursor = nextFrameNews(original, null, now)
  const seen = [cursor.ids[0]]
  for (let i = 1; i < 14; i++) {
    cursor = nextFrameNews(original, cursor, now + i * hour)
    seen.push(cursor.ids[0])
  }
  assert.equal(new Set(seen).size, 14)
  const updated = source('new', ...original.items.slice(0, 13).map(row => row.id))
  assert.equal(nextFrameNews(updated, cursor, now + 13 * hour + 1000).ids[0], 'new')
})

test('removed first headline, failed feed, and duplicate titles are safe', () => {
  const old = nextFrameNews(source('a', 'b', 'c'), null, now)
  assert.deepEqual(nextFrameNews(source('b', 'c'), old, now + 1000).ids, ['b','c'])
  assert.equal(nextFrameNews({ ok: false, items: [] }, old, now + hour), null)
  const same = { ok: true, items: [{id:'a',title:'same'}, {id:'b',title:'same'}, {id:'c',title:'different'}] }
  assert.equal(nextFrameNews(same, old, now + hour).ids[0], 'c')
})

test('physical route advances before hashing; mirror only reads; stale feed stays unavailable', () => {
  const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
  const route = read('app/api/device/render-state/route.ts')
  assert.ok(route.indexOf('await physicalFrameNews(') < route.indexOf('const modules = physicalRenderManifest'))
  assert.match(route, /news_snapshot: physicalNewsSnapshot\(visible\.sources\.news\)/)
  const mirror = read('app/api/device/mirror-snapshot/base.ts')
  assert.match(mirror, /await mirrorFrameNews\(/)
  assert.doesNotMatch(mirror, /await physicalFrameNews\(/)
  assert.doesNotMatch(read('app/api/device/content-revision/route.ts'), /physicalFrameNews/)
})
