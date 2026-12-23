import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarsForSync, fetchGoogleCalendars, fetchGoogleEvents, validCalendarSelection } from '../app/lib/integrations/google-calendar/client.ts'
import { calendarErrorCode, calendarFailure, calendarMessage } from '../app/lib/integrations/google-calendar/feedback.ts'
import { safeAnalyticsMetadata } from '../app/lib/productAnalytics.mjs'

test('large accounts can choose calendars across pages without importing every event', async t => {
  const requests = []
  const calendars = Array.from({ length: 42 }, (_, i) => ({ id: 'cal' + i, selected: true, primary: i === 41 }))
  t.mock.method(globalThis, 'fetch', async request => {
    const url = new URL(String(request))
    if (url.pathname.endsWith('/calendarList')) {
      return Response.json(url.searchParams.has('pageToken')
        ? { items: [...calendars.slice(30), { id: 'hidden', hidden: true }] }
        : { items: calendars.slice(0, 30), nextPageToken: 'second' })
    }
    requests.push(url.pathname)
    return Response.json({ items: [] })
  })
  const available = await fetchGoogleCalendars('mock')
  assert.equal(available.length, 42)
  assert.deepEqual(calendarsForSync(available).map(c => c.id), ['cal41'])
  const chosen = calendarsForSync(available, ['cal5', 'cal36'])
  await fetchGoogleEvents('mock', chosen, '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z')
  assert.deepEqual(requests.map(path => path.split('/').at(-2)), ['cal5', 'cal36'])
  await assert.rejects(fetchGoogleEvents('mock', available, '', ''), /invalid_selection/)
})

test('keep existing defaults, allow explicit choices and never expand missing selections', () => {
  const list = [{ id: 'primary', primary: true }, { id: 'other' }, { id: 'optional', selected: false }]
  assert.deepEqual(calendarsForSync(list), list.slice(0, 2))
  assert.deepEqual(calendarsForSync(list, ['optional']), [list[2]])
  assert.deepEqual(calendarsForSync(list, ['removed']), [])
  const ids = Array.from({ length: 20 }, (_, i) => String(i))
  assert.equal(validCalendarSelection(ids), true)
  assert.equal(calendarsForSync(ids.map(id => ({ id }))).length, 20)
  for (const bad of [null, [], [1], [''], ['a', 'a'], [...ids, 'extra']]) assert.equal(validCalendarSelection(bad), false)
})

test('connection analytics and localized errors exclude private content', () => {
  const errorType = calendarFailure(new Error('Google Calendar API failed: 429'))
  assert.equal(errorType, 'busy')
  assert.equal(calendarFailure(new Error('Google Calendar contains too many upcoming events')), 'event_limit')
  assert.equal(calendarErrorCode('private@example.org'), 'sync_failed')
  assert.match(calendarMessage('denied', true), /avslått/)
  assert.match(calendarMessage('expired', false), /expired/)
  assert.deepEqual(safeAnalyticsMetadata({ provider: 'google-calendar', errorType, calendarName: 'private' }), { provider: 'google-calendar', errorType: 'busy' })
})
