import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseEngineeringRequest, normalizeInstallSource, normalizePreview, runEngineeringOperation } from '../app/lib/integrations/trmnl/engineering.mjs'

const UUID = 'ee664ba1-b8db-4d21-aabc-65aed04c8932'
const IDEMPOTENCY = '39faabe4-86fd-4c9d-9998-4894d38e3377'
const source = { id: 7, name: 'Test clock', kind: 'recipe', source_revision: 'rev1', install_choices: [{ id: 'simple', label: 'Install' }], install_method: 'simple_install', share_oauth_config: false }
const installation = { id: UUID, source: { id: 7, kind: 'recipe', revision: 'rev1', choice_id: 'simple' }, state: 'ready', plugin_setting_id: null, expires_at: '2026-12-24T12:00:00Z' }
const readiness = { schema_version: 1, readiness: { ready: true, blocking_paths: [] }, sections: [], values: { private: 'not exposed' }, secrets: { token: { present: true } } }
const me = { id: 12, api_key: 'must-never-return', email: 'private@example.test' }
const prepare = { op: 'prepare', kind: 'recipe', id: 7, revision: 'rev1', choiceId: 'simple', idempotencyKey: IDEMPOTENCY }

function harness(routes) {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options, body: options.body === undefined ? undefined : JSON.parse(options.body) })
    const key = options.method + ' ' + url.pathname
    if (!(key in routes)) assert.fail('unexpected request ' + key)
    const payload = routes[key]
    return payload instanceof Response ? payload : Response.json({ data: payload })
  }
  return { calls, run: (input, accountId = 12, token = 'content-test-key') => runEngineeringOperation(input, { token, accountId, fetchImpl }) }
}

test('refuses device IDs, arbitrary routes, unknown operations and noncanonical identifiers before provider calls', () => {
  for (const input of [
    { ...prepare, device_id: 4 }, { ...prepare, inherit_oauth: true }, { ...prepare, idempotencyKey: 'invalid' },
    { op: 'instances', url: 'https://example.test' }, { op: 'complete', installationId: '../../me' },
    { op: 'preview_start', instanceId: 0, size: 'markup_full' }, { op: 'preview_start', instanceId: 7, size: 'custom' },
    { op: 'preview_poll', instanceId: 7, jobId: '../not-a-job' },
    { op: 'delete' }, { op: 'install', kind: 'recipe', id: 7 },
  ]) assert.throws(() => parseEngineeringRequest(input), { code: 'invalid_query' })
})

test('content adapter checks explicit account identity and never passes /me secrets through', async () => {
  const wrong = harness({ 'GET /api/me': me })
  await assert.rejects(wrong.run({ op: 'instances' }, 10), { code: 'account_mismatch' })
  assert.equal(wrong.calls.length, 1)
  const configured = harness({ 'GET /api/me': me, 'GET /api/plugin_settings': [{ id: 1, name: 'Test', private: 'not-returned' }] })
  assert.deepEqual(await configured.run({ op: 'instances' }), { instances: [{ id: 1, name: 'Test' }] })
  assert.equal(configured.calls[1].options.headers.Authorization, 'Bearer content-test-key')
  assert.equal(configured.calls[1].options.redirect, 'error')
  assert.equal(configured.calls[1].options.cache, 'no-store')
})

test('explicit provider choices only: no auto-generated fallback or OAuth-sharing choices', () => {
  assert.equal(normalizeInstallSource(source, 'recipe', 7).available, true)
  assert.deepEqual(normalizeInstallSource({ ...source, install_choices: [{}] }, 'recipe', 7).choices, [])
  assert.equal(normalizeInstallSource({ ...source, share_oauth_config: true }, 'recipe', 7).available, false)
  assert.equal(normalizeInstallSource({ ...source, install_method: 'oauth_choice' }, 'recipe', 7).available, false)
  assert.equal(normalizeInstallSource({ ...source, kind: 'official', oauth: true, installable: false }, 'plugin', 7).available, false)
  assert.equal(normalizeInstallSource({ ...source, kind: 'official', oauth: false, installable: true }, 'plugin', 7).available, true)
})

test('prepare uses fresh revision and exact provider choice with provider idempotency key, no device or playlist', async () => {
  const h = harness({ 'GET /api/me': me, 'GET /api/recipes/7': source, 'POST /api/plugin_installations': installation })
  assert.deepEqual(await h.run(prepare), { installation: { id: UUID, state: 'ready', instanceId: null, expiresAt: installation.expires_at } })
  const call = h.calls.at(-1)
  assert.equal(call.options.headers['Idempotency-Key'], IDEMPOTENCY)
  assert.deepEqual(call.body, { kind: 'recipe', source_id: 7, source_revision: 'rev1', choice_id: 'simple' })
  assert.equal(call.url.origin, 'https://trmnl.com')
  for (const request of [{ ...prepare, revision: 'old' }, { ...prepare, choiceId: 'unknown' }]) {
    const h = harness({ 'GET /api/me': me, 'GET /api/recipes/7': source })
    await assert.rejects(h.run(request), { code: 'source_changed' })
    assert.equal(h.calls.length, 2)
  }
})

test('completion is gated by actual provider state and configuration readiness, and does not replay completed creates', async () => {
  const base = { 'GET /api/me': me, ['GET /api/plugin_installations/' + UUID]: installation }
  const completeOp = { op: 'complete', installationId: UUID }
  const denied = harness({ ...base, ['GET /api/plugin_installations/' + UUID + '/configuration']: { ...readiness, readiness: { ready: false, blocking_paths: ['/values/location'] } } })
  await assert.rejects(denied.run(completeOp), { code: 'setup_required' })
  const attached = harness({ ...base, ['GET /api/plugin_installations/' + UUID]: { ...installation, source: { ...installation.source, device_id: 5 } } })
  await assert.rejects(attached.run(completeOp), { code: 'device_attached' })
  await assert.rejects(attached.run({ op: 'cancel', installationId: UUID }), { code: 'device_attached' })
  const completed = { ...installation, state: 'completed', plugin_setting_id: 55 }
  const h = harness({ ...base, ['GET /api/plugin_installations/' + UUID + '/configuration']: readiness, ['POST /api/plugin_installations/' + UUID + '/completion']: completed })
  assert.equal((await h.run(completeOp)).installation.instanceId, 55)
  const replay = harness({ ...base, ['GET /api/plugin_installations/' + UUID]: completed })
  assert.equal((await replay.run(completeOp)).installation.instanceId, 55)
  await assert.rejects(replay.run({ op: 'cancel', installationId: UUID }), { code: 'setup_required' })
})

test('readiness only exposes blocking display labels, never input values/secrets/action URLs', async () => {
  const h = harness({ 'GET /api/me': me, ['GET /api/plugin_installations/' + UUID]: { ...installation, state: 'setup_required' },
    ['GET /api/plugin_installations/' + UUID + '/configuration']: {
      ...readiness, readiness: { ready: false, blocking_paths: ['/values/location'] },
      sections: [{ fields: [{ path: '/values/location', label: 'Location', choices: [{ url: 'private' }] }, { path: '/values/secret', label: 'Secret' }] }],
      actions: [{ url: 'private-action-url' }],
    },
  })
  const result = await h.run({ op: 'installation', installationId: UUID })
  assert.deepEqual(result.readiness, { ready: false, blockingFields: ['Location'] })
  assert.doesNotMatch(JSON.stringify(result), /private-action-url|not exposed|secret/)
})

test('renders use fixed provider preview size and polling does not start a new render', async () => {
  const h = harness({ 'GET /api/me': me, 'POST /api/plugin_settings/55/screenshots': { status: 'pending', job_id: 'job-1' },
    'GET /api/plugin_settings/55/screenshots/job-1': new Response(null, { status: 202 }),
  })
  assert.deepEqual(await h.run({ op: 'preview_start', instanceId: 55, size: 'markup_quadrant' }), { status: 'pending', jobId: 'job-1' })
  assert.deepEqual(h.calls.at(-1).body, { size: 'markup_quadrant' })
  assert.deepEqual(await h.run({ op: 'preview_poll', instanceId: 55, jobId: 'job-1' }), { status: 'pending' })
  assert.equal(h.calls.filter(call => call.options.method === 'POST').length, 1)
})

test('only bounded canonical provider PNGs with matching job IDs and valid header geometry are presented as previews', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X4SMAAAAASUVORK5CYII='
  assert.deepEqual(normalizePreview({ job_id: 'job', status: 'complete', preview_base64: png }, 'job'), { status: 'complete', width: 1, height: 1, previewBase64: png })
  const oversized = Buffer.from(png, 'base64')
  oversized.writeUInt32BE(4096, 16)
  for (const preview of [{ job_id: 'Wrong', status: 'complete', preview_base64: png }, { job_id: 'job', status: 'complete', preview_base64: 'SGVsbG8=' }, { job_id: 'job', status: 'complete', preview_base64: oversized.toString('base64') }]) {
    assert.throws(() => normalizePreview(preview, 'job'), { code: 'invalid_response' })
  }
})

test('engineering operation route stays behind both user and independent content opt-in, same origin and no-store', () => {
  const route = readFileSync('app/api/integrations/trmnl/engineering/route.ts', 'utf8')
  const gate = readFileSync('app/lib/integrations/trmnl/engineeringAccess.ts', 'utf8')
  assert.match(route, /!await canAccessTrmnlCatalogTest\(\)/)
  assert.match(route, /if \(!config\) return json\(\{ error: 'not_found' \}, 404\)/)
  assert.match(route, /request.headers.get\('origin'\) !== new URL\(request.url\).origin/)
  assert.match(route, /'Cache-Control': 'private, no-store'/)
  assert.match(gate, /VERCEL_ENV === 'production'/)
  assert.match(gate, /TRMNL_CONTENT_TEST_ENABLED !== 'true'/)
  assert.doesNotMatch(readFileSync('app/HomePageClient.tsx', 'utf8'), /TrmnlEngineeringLab|TrmnlInstallTest/)
})
