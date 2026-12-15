import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { attachNewsRotation, rotatedNewsItems, NEWS_ROTATION_MS } from '../app/lib/news/rotation.mjs'
const hour = NEWS_ROTATION_MS
const now = Date.parse('2026-12-15T06:00:00Z')
const feed = Array.from({ length: 20 }, (_, i) => ({ id: String(i), title: 'Headline ' + i, order: i }))
const ids = items => items.map(item => item.id)
const head = items => rotatedNewsItems(items)[0]?.id

test('existing 14-story frame cycles every headline without skipping after long sleeps', () => {
  let cache = attachNewsRotation(feed, feed, now)
  const seen = [head(cache)]
  for (let i = 1; i < 14; i++) {
    cache = attachNewsRotation(feed, cache, now + i * 3 * hour)
    seen.push(head(cache))
    assert.equal(rotatedNewsItems(cache).length, 14)
    assert.deepEqual(ids(cache), ids(feed))
  }
  assert.deepEqual(seen, [...ids(feed).slice(1, 14), '0'])
  assert.equal(head(attachNewsRotation(feed, cache, now + 42 * hour)), '1')
})

test('parallel or early cache refreshes preserve the current rotation', () => {
  const initial = attachNewsRotation(feed, [], now)
  const next = attachNewsRotation(feed, initial, now + hour)
  const same = attachNewsRotation(feed, next, now + hour + 15 * 60_000)
  assert.equal(head(initial), '0')
  assert.equal(head(next), '1')
  assert.deepEqual(ids(rotatedNewsItems(same)), ids(rotatedNewsItems(next)))
  assert.deepEqual(attachNewsRotation(feed, initial, now + hour), next)
})

test('new articles take priority and the remaining articles keep cycling', () => {
  const old = attachNewsRotation(feed, [], now)
  const changed = [feed[0], { id: 'new', title: 'Fresh' }, ...feed.slice(1)]
  const updated = attachNewsRotation(changed, old, now + 15 * 60_000)
  assert.equal(head(updated), 'new')
  assert.equal(head(attachNewsRotation(changed, updated, now + hour + 15 * 60_000)), '0')
  assert.deepEqual(ids(updated), ids(changed))
})

test('empty, single, removal and corrupt cursor cases are safe', () => {
  assert.deepEqual(attachNewsRotation([], feed, now), [])
  const single = attachNewsRotation(feed.slice(0, 1), [], now)
  assert.equal(head(attachNewsRotation(feed.slice(0, 1), single, now + hour)), '0')
  const old = attachNewsRotation(feed.slice(0, 4), [], now)
  assert.equal(head(attachNewsRotation(feed.slice(1, 4), old, now + hour)), '1')
  assert.deepEqual(ids(rotatedNewsItems([{ ...feed[0], rotation: { ids: ['bogus'], cursor: 0 } }])), ['0'])
})

test('physical, mirror and firmware fallback share rotation; the app news list does not', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  const api = read('app/api/news/route.ts')
  assert.match(api, /attachNewsRotation\(parsedItems, oldItems, Date\.parse\(checkedAt\)\)/)
  assert.match(api, /rawTitles && !includeLinks/)
  assert.match(api, /rotatedNewsItems\(snapshot\.items\)/)
  assert.match(read('app/lib/device/contentSignatureBase.mjs'), /limit: 14, links: 0, raw_titles: 1/)
  assert.match(read('app/api/device/mirror-snapshot/base.ts'), /url\.searchParams\.set\('links', '0'\)/)
  assert.match(read('frame/src/modules/ModuleNews.cpp'), /limit=14&links=0&raw_titles=1/)
  assert.match(read('app/components/NewsModuleSettingsTab.tsx'), /limit=20&links=1&raw_titles=1/)
})
