// Official provider operations for a single isolated engineering account.
// No playlist/device assignment, arbitrary URLs, provider HTML or OTA.
import { boundedJson, TrmnlCatalogError } from './catalog.mjs'

export const PREVIEW_SIZES = ['markup_full', 'markup_half_horizontal', 'markup_half_vertical', 'markup_quadrant']
const STATES = ['setup_required', 'ready', 'completed', 'cancelled', 'expired', 'removed']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const JOB_ID = /^[A-Za-z0-9_-]{1,128}$/
const id = value => Number.isSafeInteger(value) && value > 0
const bounded = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value)
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : ''
const fail = code => { throw new TrmnlCatalogError(code) }

async function upstream(path, token, fetchImpl, { method = 'GET', body, idempotencyKey } = {}) {
  // All call sites construct paths from a fixed operation and checked IDs.
  const url = new URL('https://trmnl.com/api/' + path)
  if (!token) fail('not_configured')
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json', 'User-Agent': 'REMIND-Engineering/1.0' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  try {
    const response = await fetchImpl(url, {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    })
    if (response.status === 401 || response.status === 403) fail('provider_auth')
    if (response.status === 404) fail('provider_not_found')
    if (response.status === 409) fail('provider_conflict')
    if (response.status === 410) fail('expired')
    if (response.status === 422) fail('setup_or_render_failed')
    if (response.status === 429) fail('rate_limited')
    if (!response.ok) fail('provider_unavailable')
    if (response.status === 204) return null
    // The polling endpoint documents HTTP 202 for pending, including a
    // possible empty body. Do not make an extra render request to poll.
    if (response.status === 202 && method === 'GET') return { pending: true }
    const payload = await boundedJson(response)
    if (!payload || typeof payload !== 'object' || !('data' in payload)) fail('invalid_response')
    return payload.data
  } catch (error) {
    if (error instanceof TrmnlCatalogError) throw error
    fail('provider_unavailable')
  }
}

export function parseEngineeringRequest(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('invalid_query')
  const { op } = raw
  const own = (...keys) => Object.keys(raw).every(key => keys.includes(key))
  if (op === 'instances' && own('op')) return { op }
  if (op === 'source' && own('op', 'kind', 'id') && ['plugin', 'recipe'].includes(raw.kind) && id(raw.id)) {
    return { op, kind: raw.kind, id: raw.id }
  }
  if (op === 'prepare' && own('op', 'kind', 'id', 'revision', 'choiceId', 'idempotencyKey')
      && ['plugin', 'recipe'].includes(raw.kind) && id(raw.id) && bounded(raw.revision, 512)
      && bounded(raw.choiceId, 200) && typeof raw.idempotencyKey === 'string' && UUID.test(raw.idempotencyKey)) {
    return { op, kind: raw.kind, id: raw.id, revision: raw.revision, choiceId: raw.choiceId, idempotencyKey: raw.idempotencyKey }
  }
  if (['installation', 'complete', 'cancel'].includes(op) && own('op', 'installationId')
      && typeof raw.installationId === 'string' && UUID.test(raw.installationId)) {
    return { op, installationId: raw.installationId }
  }
  if (op === 'preview_start' && own('op', 'instanceId', 'size') && id(raw.instanceId) && PREVIEW_SIZES.includes(raw.size)) {
    return { op, instanceId: raw.instanceId, size: raw.size }
  }
  if (op === 'preview_poll' && own('op', 'instanceId', 'jobId') && id(raw.instanceId) && typeof raw.jobId === 'string' && JOB_ID.test(raw.jobId)) {
    return { op, instanceId: raw.instanceId, jobId: raw.jobId }
  }
  fail('invalid_query')
}

export function normalizeInstallSource(raw, requestedKind, requestedId) {
  if (!raw || raw.id !== requestedId || !text(raw.name, 120)) fail('invalid_response')
  // TRMNL describes install_choices as objects but does not yet enumerate
  // their fields. Recognize only labelled, explicit IDs; never manufacture a
  // choice or silently choose one. Verify the live shape before production.
  const choices = Array.isArray(raw.install_choices) ? raw.install_choices.slice(0, 30).flatMap(choice => {
    if (!choice || typeof choice !== 'object') return []
    const choiceId = choice.id ?? choice.choice_id
    if (!bounded(choiceId, 200) || !bounded(choice.label, 200)) return []
    return [{ id: choiceId, label: choice.label }]
  }) : []
  const uniqueChoices = [...new Map(choices.map(choice => [choice.id, choice])).values()]
  const revision = bounded(raw.source_revision, 512) ? raw.source_revision : null
  const kind = requestedKind === 'plugin' ? 'official' : 'recipe'
  // First pass: only self-contained official sources and simple recipes.
  // Do not inherit an author's OAuth or connect a third-party account.
  const supported = raw.kind === kind && !!revision && uniqueChoices.length > 0
    && (requestedKind === 'recipe' ? raw.install_method === 'simple_install' && raw.share_oauth_config !== true
      : raw.oauth === false && raw.installable === true)
  return {
    name: text(raw.name, 120), kind, revision, choices: supported ? uniqueChoices : [],
    available: supported, reason: supported ? null : 'setup_not_supported',
  }
}

function normalizeInstallation(raw, expectedId) {
  if (!raw || typeof raw.id !== 'string' || !UUID.test(raw.id) || (expectedId && raw.id !== expectedId)
      || !STATES.includes(raw.state) || !raw.source || raw.source.device_id != null
      || !id(raw.source.id) || !['official', 'recipe'].includes(raw.source.kind)
      || (raw.plugin_setting_id !== null && !id(raw.plugin_setting_id))
      || (raw.state === 'completed' && !id(raw.plugin_setting_id))) fail('invalid_response')
  return { id: raw.id, state: raw.state, instanceId: raw.plugin_setting_id, expiresAt: text(raw.expires_at, 80) }
}

function noDeviceInstallation(raw) {
  // Reject any existing installation attached to a TRMNL device. In this
  // experiment no device/playlist is changed, including on completion/cancel.
  if (!raw?.source || raw.source.device_id != null) fail('device_attached')
  return raw
}

function normalizeReadiness(raw) {
  if (!raw || raw.schema_version !== 1 || typeof raw.readiness?.ready !== 'boolean'
      || !Array.isArray(raw.sections) || !Array.isArray(raw.readiness.blocking_paths)) fail('invalid_response')
  // No values, secrets, action URLs or arbitrary field objects sent to client.
  const blocked = new Set(raw.readiness.blocking_paths)
  const fields = raw.sections.flatMap(section => Array.isArray(section?.fields) ? section.fields : [])
    .filter(field => field && blocked.has(field.path) && typeof field.label === 'string')
    .slice(0, 30).map(field => text(field.label, 120))
  return { ready: raw.readiness.ready, blockingFields: fields }
}

function normalizeInstances(raw) {
  if (!Array.isArray(raw) || raw.length > 500) fail('invalid_response')
  return raw.filter(row => row && id(row.id) && text(row.name, 120))
    .map(row => ({ id: row.id, name: text(row.name, 120) }))
}

export function normalizePreview(raw, expectedJobId) {
  if (raw?.pending === true) return { status: 'pending' }
  if (!raw || raw.job_id !== expectedJobId || raw.status !== 'complete') fail('invalid_response')
  // Only reduced PNG previews from the provider. Validate the byte signature,
  // header dimensions and canonical base64 before handing to the app UI.
  const value = raw.preview_base64
  if (typeof value !== 'string' || !value || value.length > 1700000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) fail('invalid_response')
  const bytes = Buffer.from(value, 'base64')
  if (bytes.toString('base64') !== value || bytes.length < 33
      || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a'
      || bytes.readUInt32BE(8) !== 13 || bytes.subarray(12, 16).toString('ascii') !== 'IHDR') fail('invalid_response')
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
  if (!width || !height || width > 2048 || height > 2048 || width * height > 2000000) fail('invalid_response')
  return { status: 'complete', width, height, previewBase64: value }
}

export async function runEngineeringOperation(input, { token, accountId, fetchImpl = fetch }) {
  const request = parseEngineeringRequest(input)
  if (!id(accountId) || !token) fail('not_configured')
  const call = (path, options) => upstream(path, token, fetchImpl, options)
  // Verify identity before EVERY provider operation; /me may include an
  // account API key: never expose or log the raw object.
  const me = await call('me')
  if (me?.id !== accountId) fail('account_mismatch')

  const readSource = async (kind, sourceId) => normalizeInstallSource(await call((kind === 'plugin' ? 'plugins/' : 'recipes/') + sourceId), kind, sourceId)
  const readInstallation = async installationId => noDeviceInstallation(await call('plugin_installations/' + installationId))
  switch (request.op) {
    case 'instances': return { instances: normalizeInstances(await call('plugin_settings')) }
    case 'source': return { source: await readSource(request.kind, request.id) }
    case 'prepare': {
      const source = await readSource(request.kind, request.id)
      if (!source.available || source.revision !== request.revision
          || !source.choices.some(choice => choice.id === request.choiceId)) fail('source_changed')
      const raw = await call('plugin_installations', { method: 'POST', idempotencyKey: request.idempotencyKey,
        body: { kind: source.kind, source_id: request.id, source_revision: source.revision, choice_id: request.choiceId } })
      if (raw?.source?.id !== request.id || raw.source.kind !== source.kind || raw.source.revision !== source.revision || raw.source.choice_id !== request.choiceId) fail('invalid_response')
      return { installation: normalizeInstallation(raw) }
    }
    case 'installation': {
      const installation = normalizeInstallation(await readInstallation(request.installationId), request.installationId)
      if (!['setup_required', 'ready'].includes(installation.state)) return { installation, readiness: null }
      const readiness = normalizeReadiness(await call('plugin_installations/' + request.installationId + '/configuration'))
      return { installation, readiness }
    }
    case 'complete': {
      const installation = normalizeInstallation(await readInstallation(request.installationId), request.installationId)
      if (installation.state === 'completed') return { installation }
      if (installation.state !== 'ready') fail('setup_required')
      const readiness = normalizeReadiness(await call('plugin_installations/' + request.installationId + '/configuration'))
      if (!readiness.ready) fail('setup_required')
      const completed = normalizeInstallation(await call('plugin_installations/' + request.installationId + '/completion', { method: 'POST' }), request.installationId)
      if (completed.state !== 'completed') fail('invalid_response')
      return { installation: completed }
    }
    case 'cancel': {
      const installation = normalizeInstallation(await readInstallation(request.installationId), request.installationId)
      if (installation.state === 'cancelled') return { cancelled: true }
      if (!['ready', 'setup_required'].includes(installation.state)) fail('setup_required')
      await call('plugin_installations/' + request.installationId, { method: 'DELETE' })
      return { cancelled: true }
    }
    case 'preview_start': {
      const raw = await call('plugin_settings/' + request.instanceId + '/screenshots', { method: 'POST', body: { size: request.size } })
      if (raw?.status !== 'pending' || typeof raw.job_id !== 'string' || !JOB_ID.test(raw.job_id)) fail('invalid_response')
      return { status: 'pending', jobId: raw.job_id }
    }
    case 'preview_poll': return normalizePreview(await call('plugin_settings/' + request.instanceId + '/screenshots/' + request.jobId), request.jobId)
    default: fail('invalid_query')
  }
}
