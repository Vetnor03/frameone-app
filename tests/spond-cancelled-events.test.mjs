import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fetchSpondItems, SpondError } from '../app/lib/integrations/spond/client.ts'
import { integrationSyncDelta } from '../app/lib/integrations/integrationSyncDelta.ts'
import { buildSpondReminderItems } from '../app/lib/device/remindersFeed.ts'

const event = (id, props = {}) => ({
  id,
  heading: 'Training',
  meetupTimestamp: '2027-01-03T15:00:00Z',
  endTimestamp: '2027-01-03T16:30:00Z',
  ...props,
})
const credentials = { username: 'tester@example.invalid', password: 'test-only' }

async function fetchWithEvents(events, posts = []) {
  const original = globalThis.fetch
  try {
    globalThis.fetch = async (input) => {
      const url = new URL(String(input))
      assert.equal(url.hostname, 'api.spond.com')
      let payload
      switch (url.pathname) {
        case '/core/v1/auth2/login': payload = { accessToken: { token: 'fake-token' } }; break
        case '/core/v1/profile': payload = { id: 'test-user' }; break
        case '/core/v1/sponds/': payload = events; break
        case '/core/v1/posts/': payload = posts; break
        case '/core/v1/chat': payload = {}; break
        default: throw new Error('Unexpected Spond request')
      }
      return new Response(JSON.stringify(payload), { status: 200 })
    }
    return await fetchSpondItems(credentials)
  } finally {
    globalThis.fetch = original
  }
}

test('cancelled Spond events are excluded before mapping, even without a cancellation reason', async () => {
  const { items } = await fetchWithEvents([
    event('normal', { cancelled: false }),
    event('legacy'),
    event('no-reason', { cancelled: true }),
    event('with-reason', { cancelled: true, cancelledReason: 'Snow' }),
    event('not-a-status', { heading: 'Avlyst? Avklares senere', cancelled: false }),
    event('duplicate'),
    event('duplicate', { cancelled: true }),
  ], [{ id: 'post', heading: 'Announcement', cancelled: true }])
  assert.deepEqual(items.map(x => x.external_id), [
    'event:normal', 'event:legacy', 'event:not-a-status', 'post:post',
  ])
})

test('a successful resync removes previously cached cancellations without rewriting unaffected events', async () => {
  const old = await fetchWithEvents([event('keep'), event('cancel'), event('delete')])
  const next = await fetchWithEvents([event('keep'), event('cancel', { cancelled: true })])
  const delta = integrationSyncDelta(next.items, old.items)
  assert.deepEqual(delta.changed, [])
  assert.deepEqual(delta.obsoleteIds.sort(), ['event:cancel', 'event:delete'])
  const remainingRows = old.items.filter(row => !delta.obsoleteIds.includes(row.external_id))
  const visible = buildSpondReminderItems(remainingRows, '2027-01-02', '2027-01-08', 'Europe/Oslo', false, new Date('2027-01-02T12:00:00Z'))
  assert.deepEqual(visible.map(row => row.external_id), ['event:keep'])
  const repeat = integrationSyncDelta(next.items, remainingRows)
  assert.deepEqual(repeat, { changed: [], obsoleteIds: [] })
})

test('an empty or fully cancelled valid list may remove old rows, but malformed responses abort the sync', async () => {
  const old = await fetchWithEvents([event('cancel')])
  const allCancelled = await fetchWithEvents([event('cancel', { cancelled: true })])
  assert.deepEqual(integrationSyncDelta(allCancelled.items, old.items).obsoleteIds, ['event:cancel'])
  const empty = await fetchWithEvents([])
  assert.deepEqual(empty.items, [])
  for (const payload of [{ error: 'not a list' }, null, [null], [{ message: 'unexpected' }]]) {
    await assert.rejects(fetchWithEvents(payload), error => error instanceof SpondError && error.code === 'parse_changed')
  }
})

test('app Reminders refreshes the Spond cache in the background only when stale; manual sync stays forceful', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  const home = read('app/HomePageClient.tsx')
  const route = read('app/api/integrations/spond/sync/route.ts')
  const server = read('app/lib/integrations/spond/server.ts')
  assert.match(home, /source: 'spond', endpoint: '\/api\/integrations\/spond\/sync\?force=false'/)
  assert.match(home, /source === 'spond'[\s\S]*?result\?\.connected === true && result\?\.skipped === false/)
  assert.match(route, /const force = new URL\(req.url\).searchParams.get\('force'\) !== 'false'/)
  assert.match(route, /syncSpondFromStoredConnection\(userId, \{ force \}\)/)
  assert.match(server, /!options.force && !shouldSyncSpond\(data.last_sync_at\)/)
})
