import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const home = read('app/HomePageClient.tsx')
const feed = read('app/api/device/reminders/route.ts')
const mirror = read('app/api/device/mirror-snapshot/base.ts')
const firmware = read('frame/src/modules/ModuleReminders.cpp')

test('verified connected providers can repair missing saved frame selections', () => {
  const repair = home.slice(home.indexOf('// Credential connection is now the only on/off control'), home.indexOf('if (!pendingTeamsEnableAfterOAuth || !teamsStatusResolved'))
  for (const key of ['teams', 'google-calendar', 'spond', 'calendar-link', 'todoist', 'microsoft-todo', 'google-tasks', 'familywall', 'waste', 'bonnetid']) {
    assert.ok(repair.includes("'" + key + "'"), key)
  }
  assert.match(repair, /startup \|\| !frameSettingsReady/)
  assert.match(repair, /verifiedConnectionStatus\[key\] === true/)
  assert.match(repair, /!locallyDisconnectedApps\[key\]/)
  assert.match(repair, /\['google-tasks', googleTasksEligible\]/)
  assert.match(repair, /\['familywall', familyWallEligible\]/)
  assert.doesNotMatch(repair, /cachedConnectionStatus/)
})

test('legacy migration preserves provider configuration and IRN selection', () => {
  const migration = home.slice(home.indexOf('function integrationModulesAfterChange'), home.indexOf('function OutlookCalendarSelection'))
  assert.match(migration, /modulesJson\?\.integrations\?\.\[provider\]/)
  const legacy = home.slice(home.indexOf('function legacyEnabledIntegrations'), home.indexOf('function changeFrameIntegration'))
  assert.match(legacy, /'bonnetid'/)
})

test('confirmed integration settings trigger a normal-mode redraw and a fresh mirror snapshot', () => {
  const handler = home.slice(home.indexOf('onIntegrationChanged={(key, config ='), home.indexOf('{mountedModuleKeys.map'))
  assert.match(handler, /enqueueSettingsSave\(deviceId, \{ modulesJson: nextModules \}\)\.then/)
  assert.match(handler, /if \(!saved \|\| activeDeviceIdRef\.current !== deviceId\) return/)
  assert.match(handler, /if \(!powerSaver && !updateActionInFlightRef\.current\)/)
  assert.match(handler, /requestDeviceUpdate\(supabase, deviceId, crypto\.randomUUID\(\)\)/)
  assert.match(handler, /refreshPhysicalFrameState\(deviceId, \{ forceSnapshot: true \}\)/)
})

test('physical and mirror reminder feeds use the same endpoint and include every supported provider', () => {
  assert.ok(firmware.includes('/api/device/reminders?device_id='))
  assert.ok(mirror.includes("new URL('/api/device/reminders', origin)"))
  for (const source of ['spondItems', 'teamsItems', 'googleCalendarItems', 'calendarLinkItems', 'familyWallItems', 'todoistItems', 'microsoftTodoItems', 'googleTasksItems', 'wasteItems', 'bonnetidItems', 'localEventItems']) {
    assert.ok(feed.includes('...' + source), source)
  }
})
