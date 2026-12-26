import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { activateGoogleTasksForFrame, withGoogleTasksEnabled } from '../app/lib/integrations/google-tasks/frameActivation.ts'
import { legacyReminderSourceEnabled } from '../app/lib/device/reminderCellSources.mjs'

const settings = {
  layout: 'default',
  cells: [{ slot: 2, module: 'reminders' }],
  powerSaver: false,
  modules: {
    integration_selection_explicit: true,
    integrations: { spond: { enabled: true }, 'google-calendar': { enabled: true }, waste: { enabled: true } },
    reminder_cell_sources: { other: ['spond'] },
  },
}

test('a successfully connected Google account is not visible to a single-cell frame until enabled', () => {
  const original = structuredClone(settings)
  assert.equal(legacyReminderSourceEnabled(original.modules, 'google-tasks'), false)
  const next = withGoogleTasksEnabled(original)
  assert.equal(legacyReminderSourceEnabled(next.modules, 'google-tasks'), true)
  assert.deepEqual(next, { ...settings, modules: { ...settings.modules, integrations: { ...settings.modules.integrations, 'google-tasks': { enabled: true } } } })
  assert.deepEqual(original, settings)
  assert.equal(withGoogleTasksEnabled(next), next, 'already enabled must not cause another write')
})

test('legacy settings retain their source policy, existing provider configuration, and all known array entries', () => {
  const legacy = { modules: { integrations: [{ key: 'spond', connected: true, custom: 7 }, { name: 'google-tasks', enabled: false, custom: 9 }] } }
  const next = withGoogleTasksEnabled(legacy)
  assert.equal(next.modules.integration_selection_explicit, undefined)
  assert.deepEqual(next.modules.integrations, { spond: legacy.modules.integrations[0], 'google-tasks': { ...legacy.modules.integrations[1], enabled: true } })
  assert.equal(legacyReminderSourceEnabled(next.modules, 'google-tasks'), true)
  assert.throws(() => withGoogleTasksEnabled({ modules: { integrations: [{}] } }), /Invalid legacy/)
})

function fakeSupabase({ member = true, missing = false, conflict = false } = {}) {
  const rows = new Map([
    ...(!missing ? [['target', { settings_json: structuredClone(settings), updated_at: 't1' }]] : []),
    ['other', { settings_json: structuredClone(settings), updated_at: 't1' }],
  ])
  const writes = []
  return {
    rows, writes,
    from(table) {
      const conditions = {}
      let update
      return {
        select() { return this },
        eq(key, value) { conditions[key] = value; return this },
        update(value) { update = value; return this },
        async maybeSingle() {
          if (table === 'device_members') {
            assert.deepEqual(conditions, { device_id: 'target', user_id: 'tester' })
            return { data: member ? { role: 'owner' } : null, error: null }
          }
          assert.equal(table, 'device_settings')
          assert.equal(conditions.device_id, 'target')
          const row = rows.get(conditions.device_id)
          if (!update) return { data: row, error: null }
          if (conflict) {
            conflict = false
            rows.set('target', { settings_json: { ...row.settings_json, theme: 'dark' }, updated_at: 't2' })
            return { data: null, error: null }
          }
          if (conditions.updated_at !== row.updated_at) return { data: null, error: null }
          writes.push(update)
          rows.set('target', { ...update, updated_at: 't3' })
          return { data: { device_id: 'target' }, error: null }
        },
      }
    },
  }
}

test('server activation touches only the verified frame; concurrent edits survive and repeat activation is a no-op', async () => {
  const db = fakeSupabase({ conflict: true })
  await activateGoogleTasksForFrame(db, 'tester', 'target')
  assert.equal(db.rows.get('target').settings_json.theme, 'dark')
  assert.equal(legacyReminderSourceEnabled(db.rows.get('target').settings_json.modules, 'google-tasks'), true)
  assert.deepEqual(db.rows.get('other').settings_json, settings)
  assert.equal(db.writes.length, 1)
  await activateGoogleTasksForFrame(db, 'tester', 'target')
  assert.equal(db.writes.length, 1)
})

test('no settings are written for a non-member or a frame without stored settings', async () => {
  for (const options of [{ member: false }, { missing: true }]) {
    const db = fakeSupabase(options)
    await assert.rejects(activateGoogleTasksForFrame(db, 'tester', 'target'), /Frame membership|required|settings unavailable/)
    assert.equal(db.writes.length, 0)
    assert.deepEqual(db.rows.get('other').settings_json, settings)
  }
})

test('OAuth state, not browser storage, binds the server activation to the requested member frame', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  const connect = read('app/api/integrations/google-tasks/connect/route.ts')
  const callback = read('app/api/integrations/google-calendar/callback/route.ts')
  const oauth = read('app/lib/integrations/google-calendar/server.ts')
  const home = read('app/HomePageClient.tsx')
  assert.match(connect, /googleTasksFrameMember\(getSupabaseAdmin\(\), userId, deviceId\)/)
  assert.match(connect, /makeGoogleOAuthState\([^\n]+,'google-tasks',deviceId\)/)
  assert.match(oauth, /purpose === 'google-tasks' && deviceId \? \{ device_id: deviceId \}/)
  assert.match(oauth, /deviceId: state.device_id/)
  assert.match(callback, /await connectGoogleTasksForUser[\s\S]*?await activateGoogleTasksForFrame\(getSupabaseAdmin\(\), verified.userId, verified.deviceId\)/)
  assert.match(home, /!startup \? \{'x-remind-device-id':activeDeviceId\}/)
  assert.match(home, /!activeDeviceId \|\| \(!startup && !frameSettingsReady\)/)
  assert.match(home, /sessionStorage.getItem\('remind:google-tasks-oauth-device'\) !== activeDeviceId/)
  assert.match(home, /verifiedConnectionStatus\['google-tasks'\] === true/)
  assert.match(home, /googleTasksNeedsFrameActivation &&/)
})
