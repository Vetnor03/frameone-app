import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

const read = path => readFileSync(path, 'utf8')
const main = read('frame/src/frame_v2.5.1.ino')

test('USB recovery is bounded and rechecks power before restart', () => {
  const live = main.split('LiveUpdate: Wi-Fi disconnected on USB')[1].split('if (scheduledSyncDueNow())')[0]
  assert.match(live, /connectSaved\(12000\)[\s\S]*!retryPower.stable \|\| !retryPower.usbPresent[\s\S]*continue;[\s\S]*\+\+usbReconnectFailures >= 2[\s\S]*ESP.restart\(\)/)
  assert.match(main, /wifiReady = WiFi.status\(\) == WL_CONNECTED &&\s+\(!pwr.usbPresent \|\| \(uint32_t\)WiFi.localIP\(\) != 0\)/)
  assert.match(main, /if \(!pwr.usbPresent \|\| wifiReady\) usbReconnectFailures = 0/)
  const portal = read('frame/src/device/ProvisioningPortal.cpp')
  assert.match(portal, /recovery && .*millis\(\) - openedAt.*600000UL/)
  assert.doesNotMatch(portal, /clearCreds|clearToken/)
})

test('setup checks USB before and after the authenticated claim', () => {
  const probe = main.split('state.hasPilotState && state.wifiSetupPending')[1].split('return true;')[0]
  assert.match(probe, /before.stable && before.usbPresent && LiveUpdate::claimWifiSetup\(token\)[\s\S]*after.stable && after.usbPresent[\s\S]*ProvisioningPortal::runBlocking/)
})

// Run the actual route handlers with isolated auth and database dependencies.
function handler(path, deps) {
  const js = stripTypeScriptTypes(read('app/api/device/wifi-setup/' + path + 'route.ts'))
    .replace(/^import .*$/gm, '').replaceAll('export ', '')
  return new Function(...Object.keys(deps), js + '\nreturn POST')(...Object.values(deps))
}

test('only the owner can request setup, only the device can consume it, once before expiry', async () => {
  let owner = 'other'
  let ended = false
  let authorized = false
  let pending = null
  const supabase = {
    from(table) {
      let threshold
      return {
        select() { return this },
        eq(field, id) { assert.equal(field, 'device_id'); assert.equal(id, 'frame'); return this },
        gt(field, value) { assert.equal(field, 'wifi_setup_until'); threshold = value; return this },
        update(values) { assert.deepEqual(values, { wifi_setup_until: null }); return this },
        upsert(values) {
          assert.deepEqual(Object.keys(values).sort(), ['device_id', 'wifi_setup_until'])
          pending = values.wifi_setup_until
          return this
        },
        single() { return { data: { requested_revision: 3 } } },
        maybeSingle() {
          if (table === 'devices') return { data: { owner_user_id: owner, pilot_ended: ended } }
          if (!pending || pending <= threshold) return { data: null }
          pending = null
          return { data: { device_id: 'frame' } }
        },
      }
    },
  }
  const deps = {
    NextResponse: Response, deviceIdFrom: id => id,
    authenticateUserForDevice: async () => ({ supabase, userId: 'owner' }),
    authenticatePhysicalDevice: async () => authorized ? { supabase } : { error: 'invalid', status: 401 },
    pilotEndedForDevice: async () => ended,
    publishPilotRevision: async () => { throw new Error('broker unavailable') },
  }
  const request = handler('', deps)
  const claim = handler('claim/', deps)
  const req = { json: async () => ({ device_id: 'frame' }) }
  assert.equal((await request(req)).status, 403)
  assert.equal(pending, null)
  owner = 'owner'
  assert.equal((await request(req)).status, 202)
  assert.ok(Date.parse(pending) - Date.now() <= 180000)
  assert.equal((await claim(req)).status, 401)
  authorized = true
  ended = true
  assert.equal((await claim(req)).status, 403)
  ended = false
  assert.equal(await (await claim(req)).text(), 'claimed')
  assert.equal((await claim(req)).status, 409)
  pending = new Date(Date.now() - 1000).toISOString()
  assert.equal((await claim(req)).status, 409)
})
