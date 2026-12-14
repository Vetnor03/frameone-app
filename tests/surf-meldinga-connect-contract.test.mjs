import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const api = read('app/api/integrations/meldinga/route.ts')
const gate = read('app/lib/surf/meldingaConnection.server.ts')
const ui = read('app/HomePageClient.tsx')
test('Meldinga connection API requires verified frame membership and manager role for mutations',()=>{
  assert.match(api,/getAuthenticatedUserId\(req\)/)
  assert.match(api,/\.eq\('device_id',deviceId\)\.eq\('user_id',userId\)/)
  assert.match(api,/if \(!access\.canManage\) return result/)
  assert.match(api,/onConflict:'device_id'/)
  assert.match(api,/\.delete\(\)\.eq\('device_id',deviceId\)/)
})
test('scoring gate requires both flags and authoritative per-frame connection',()=>{
  assert.match(gate,/MELDINGA_CONNECT_ENABLED !== '1' \|\| process\.env\.MELDINGA_ENHANCEMENT_ENABLED !== '1'/)
  assert.match(gate,/requestedDeviceId !== deviceId/)
  assert.match(gate,/from\('surf_meldinga_connections'\).*\.eq\('device_id',deviceId\)/)
  assert.match(gate,/if \(integration\.error \|\| !integration\.data\) return off/)
})
test('Connect UI uses the active account/frame context and server status',()=>{
  assert.match(ui,/meldingaState\?\.context === meldingaContext/)
  assert.match(ui,/if \(app\.key === 'meldinga'\) return meldingaCurrent\?\.connected === true/)
  assert.match(ui,/if \(meldingaContextRef\.current !== context\) return/)
  assert.match(ui,/toggleMeldinga\(!connected\)/)
})
