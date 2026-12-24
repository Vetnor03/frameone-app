// Offline source preparation for reviewed laboratory inputs only. Never run
// git from a customer request or directly from catalog-provided URLs/paths.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import yaml from 'js-yaml'
import { SHAPES, validateJob, RenderRejection } from '../lib/policy.mjs'
import { matchesMitText } from './inspect-source.mjs'

const MAX_FILE_BYTES = 256 * 1024
const relativePath = /^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/
function validPath(value) {
  return typeof value === 'string' && relativePath.test(value) && !value.split('/').some(s => s === '..' || s === '.')
}
function blocked(recipeId, variant, reason) { return { recipeId, variant, status: 'blocked', reason, publishable: false } }

function blob(spec, filename, optional = false) {
  if (!validPath(filename)) throw new RenderRejection('invalid_source_path')
  try {
    // Distinguish an absent shared template from an error/oversized blob.
    // A failing read must never be silently treated as an empty shared file.
    if (optional) {
      const found = execFileSync('git', ['-C', spec.checkout, 'ls-tree', spec.revision, '--', filename], {
        maxBuffer: 4096, timeout: 5000, stdio: ['ignore','pipe','ignore'],
      })
      if (!found.length) return Buffer.alloc(0)
    }
    return execFileSync('git', ['-C', spec.checkout, 'cat-file', 'blob', spec.revision + ':' + filename], {
      maxBuffer: MAX_FILE_BYTES, timeout: 5000, stdio: ['ignore','pipe','ignore'],
    })
  } catch {
    throw new RenderRejection('source_missing')
  }
}

function prepareRecipe(spec, brokeredResult) {
  const jobs = [], rejected = []
  try {
    // A trusted importer/operator must verify rights and the source revision.
    // The catalog's declared license alone is never sufficient to run/publish.
    if (spec.rightsReviewed !== true || spec.license !== 'MIT' ||
        typeof spec.checkout !== 'string' || !/^[0-9a-f]{40}$/.test(spec.revision ?? '') ||
        !/^[0-9a-f]{64}$/.test(spec.licenseSha256 ?? '') ||
        (spec.sourceDir !== '.' && !validPath(spec.sourceDir)) || !validPath(spec.licensePath)) throw new RenderRejection('source_not_reviewed')
    const objectType = execFileSync('git', ['-C', spec.checkout, 'cat-file', '-t', spec.revision], {
      maxBuffer: 256, timeout: 5000, stdio: ['ignore','pipe','ignore'],
    }).toString('utf8').trim()
    if (objectType !== 'commit') throw new RenderRejection('source_not_reviewed')
    const remote = execFileSync('git', ['-C', spec.checkout, 'config', '--get', 'remote.origin.url'], {
      maxBuffer: 1024, timeout: 5000, stdio: ['ignore','pipe','ignore'],
    }).toString('utf8').trim().replace(/\.git$/,'').replace(/\/$/,'')
    if (typeof spec.repository !== 'string' || remote.toLowerCase() !== spec.repository.toLowerCase()) throw new RenderRejection('source_mismatch')
    const license = blob(spec, spec.licensePath)
    if (createHash('sha256').update(license).digest('hex') !== spec.licenseSha256 || !matchesMitText(license)) throw new RenderRejection('license_digest')
    const file = (name, optional = false) => blob(spec, (spec.sourceDir === '.' ? '' : spec.sourceDir + '/') + name, optional).toString('utf8')
    const settings = yaml.load(file('settings.yml'), { schema: yaml.JSON_SCHEMA })
    const empty = value => [undefined,null,false,'','false','no'].includes(value)
    if (!settings || settings.serverless_language || !empty(settings.oauth_enabled) ||
        (brokeredResult ? settings.strategy !== 'polling' || settings.polling_verb !== 'get' ||
          !empty(settings.polling_headers) || !empty(settings.polling_body) : settings.strategy !== 'static')) {
      throw new RenderRejection('unsupported_strategy')
    }
    if (![undefined,null,false,'','false','no'].includes(settings.dark_mode) || ![undefined,null,false,'','false','no'].includes(settings.no_screen_padding)) throw new RenderRejection('unsupported_screen_options')
    const defaults = {}
    for (const field of Array.isArray(settings.custom_fields) ? settings.custom_fields : []) {
      if (typeof field.keyname !== 'string' || ['__proto__','prototype','constructor'].includes(field.keyname)) continue
      if (field.default !== undefined) defaults[field.keyname] = field.default
    }
    const fixtureSettings = { ...defaults, ...spec.fixtureSettings }
    let data = spec.fixtureData ?? {}
    if (brokeredResult) {
      // Only the trusted host may call this entrypoint with a result from the
      // scoped broker instance it just invoked. Do not accept result envelopes
      // from customer payloads or catalog entries. No polling URLs or headers
      // are ever interpreted by the renderer.
      const fetchedAt = Date.parse(brokeredResult.fetchedAt)
      const expiresAt = Date.parse(brokeredResult.expiresAt)
      if (!['fresh','cached'].includes(brokeredResult.status) || brokeredResult.publishable !== false ||
          brokeredResult.recipeId !== spec.recipeId || brokeredResult.sourceRevision !== spec.revision ||
          !Number.isSafeInteger(spec.brokerPolicyRevision) || spec.brokerPolicyRevision <= 0 ||
          brokeredResult.policyRevision !== spec.brokerPolicyRevision ||
          !Number.isFinite(fetchedAt) || !Number.isFinite(expiresAt) || fetchedAt > Date.now() + 5000 ||
          expiresAt <= fetchedAt || expiresAt <= Date.now() ||
          !brokeredResult.data || Object.getPrototypeOf(brokeredResult.data) !== Object.prototype ||
          Object.keys(brokeredResult.data).some(k=>Object.hasOwn(fixtureSettings,k))) {
        throw new RenderRejection('broker_data_not_approved')
      }
      data = brokeredResult.data
    }
    const shared = file('shared.liquid', true)
    for (const shape of SHAPES) {
      try {
        const markup = file(shape.variant + '.liquid')
        const job = {
          version: 1, recipeId: spec.recipeId, sourceRevision: spec.revision,
          strategy: 'static', theme: 'light', variant: shape.variant, columns: shape.columns, rows: shape.rows,
          shared, markup, settings: fixtureSettings,
          // Static execution profile: only synthetic or independently brokered
          // JSON. Never fetch URLs, run transforms or import raw static_data.
          data, testingDate: spec.testingDate, expectedText: spec.expectedText ?? [],
          instanceName: typeof settings.name === 'string' ? settings.name.slice(0,120) : spec.recipeId,
        }
        validateJob(job)
        jobs.push(job)
      } catch (error) { rejected.push(blocked(spec.recipeId, shape.variant, error instanceof RenderRejection ? error.code : 'invalid_source')) }
    }
  } catch (error) {
    const reason = error instanceof RenderRejection ? error.code : 'invalid_source'
    for (const shape of SHAPES) rejected.push(blocked(spec.recipeId, shape.variant, reason))
  }
  return { jobs, rejected }
}

export function prepareReviewedRecipe(spec) {
  return prepareRecipe(spec, null)
}

// Separate trusted lab host adapter. Stale data is not relabelled as a fresh
// render. Production authorization/publication remain separate prerequisites.
export function prepareBrokeredRecipe(spec, brokeredResult) {
  if (!brokeredResult || typeof brokeredResult !== 'object') {
    return { jobs: [], rejected: SHAPES.map(shape=>blocked(spec?.recipeId,shape.variant,'broker_data_not_approved')) }
  }
  return prepareRecipe(spec, brokeredResult)
}

// Scheduling inventory only. Discovery candidates not independently reviewed
// and pinned stay pending; no speculative execution of unknown packages.
export function planCandidateBatch(candidates, reviewedSpecs = []) {
  const byId = new Map(reviewedSpecs.map(spec => [spec.recipeId, spec]))
  const jobs = [], results = []
  for (const candidate of candidates) {
    const spec = byId.get(candidate.key)
    if (candidate.status !== 'candidate' || !spec || spec.repository !== candidate.repository || spec.license !== candidate.declaredLicense) {
      results.push({ recipeId: candidate.key, status: 'pending_source_review', publishable: false })
      continue
    }
    const prepared = prepareReviewedRecipe(spec)
    jobs.push(...prepared.jobs)
    results.push(...prepared.rejected)
  }
  return { jobs, results }
}
