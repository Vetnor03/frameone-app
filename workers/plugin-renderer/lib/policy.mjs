import { geometryForSpans } from '../../../app/lib/externalImage/inkPlane.mjs'

export const MAX_JOB_BYTES = 512 * 1024
const MAX_TEMPLATE_BYTES = 192 * 1024
const MAX_HTML_BYTES = 384 * 1024
const MAX_DATA_BYTES = 64 * 1024

export const SHAPES = Object.freeze([
  { variant: 'full', columns: 4, rows: 4 },
  { variant: 'half_horizontal', columns: 4, rows: 2 },
  { variant: 'half_vertical', columns: 2, rows: 4 },
  { variant: 'quadrant', columns: 2, rows: 2 },
].map(item => Object.freeze({ ...item, ...geometryForSpans(item.columns, item.rows) })))

export class RenderRejection extends Error {
  constructor(code) { super(code); this.name = 'RenderRejection'; this.code = code }
}

function reject(code) { throw new RenderRejection(code) }
function plainObject(v) {
  return v !== null && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
}
function measure(value) { return Buffer.byteLength(value, 'utf8') }
function validateData(value, counts = { nodes: 0 }, depth = 0) {
  if (++counts.nodes > 3000 || depth > 12) reject('data_limit')
  if (value === null || typeof value === 'boolean') return
  if (typeof value === 'number' && Number.isFinite(value)) return
  if (typeof value === 'string' && measure(value) <= 8192) return
  if (Array.isArray(value)) {
    if (value.length > 200) reject('data_limit')
    for (const child of value) validateData(child, counts, depth + 1)
    return
  }
  if (!plainObject(value)) reject('invalid_data')
  for (const [key, child] of Object.entries(value)) {
    if (key.length > 100 || ['__proto__','prototype','constructor'].includes(key)) reject('invalid_data')
    validateData(child, counts, depth + 1)
  }
}

function boundedString(v, max, optional = false) {
  if (optional && v === undefined) return ''
  if (typeof v !== 'string' || measure(v) > max) reject('invalid_job')
  return v
}

export function assertStaticMarkup(markup) {
  // Defense in depth. Not an HTML sanitizer or sandbox; the worker must also
  // run in an isolated process with no secrets, no network, hard resource limits.
  if (/<\s*\/?\s*(?:script|iframe|frame|object|embed|base|meta|link|form|foreignobject)\b/i.test(markup) ||
      /\son[a-z]+\s*=/i.test(markup) || /@import\b/i.test(markup) ||
      /javascript\s*:/i.test(markup)) reject('active_markup')
}

// Static inventory gate. A render name must be a literal identifier declared
// in this job. The Liquid parser independently checks actual tags at runtime.
export function checkPartialNames(combined) {
  if (/{%-?\s*(?:include|layout)\b/i.test(combined)) reject('template_file_access')
  const names = new Set()
  for (const m of combined.matchAll(/{%-?\s*template\b([^%]*)%}/g)) {
    const name = m[1].replace(/-$/, '').trim()
    if (!validPartialName(name) || names.has(name) || names.size >= 32) reject('partial_definition')
    names.add(name)
  }
  for (const m of combined.matchAll(/{%-?\s*render\b/gi)) {
    const target = /^\s*(['"])([a-zA-Z_][\w-]{0,63})\1\s*(?=,|-?%})/.exec(combined.slice(m.index + m[0].length))
    if (!target || !names.has(target[2])) reject('template_file_access')
  }
}

export function validPartialName(name) {
  return /^[a-zA-Z_][\w-]{0,63}$/.test(name) && !Object.hasOwn(Object.prototype, name) && name !== 'prototype'
}

export function validateJob(input) {
  if (!plainObject(input)) reject('invalid_job')
  if (input.version !== 1 || typeof input.recipeId !== 'string' || !/^[a-z0-9][a-z0-9_.-]{0,199}$/.test(input.recipeId ?? '') ||
      typeof input.sourceRevision !== 'string' || !/^[0-9a-f]{40}$/.test(input.sourceRevision)) reject('invalid_job')
  if (input.strategy !== 'static') reject('unsupported_strategy')
  if (input.theme !== 'light') reject('unsupported_theme')
  const shape = SHAPES.find(s => s.columns === input.columns && s.rows === input.rows)
  if (!shape || input.variant !== shape.variant) reject('unsupported_geometry')
  const shared = boundedString(input.shared, MAX_TEMPLATE_BYTES, true)
  const markup = boundedString(input.markup, MAX_TEMPLATE_BYTES)
  if (!markup.trim() || measure(shared) + measure(markup) > MAX_TEMPLATE_BYTES) reject('template_limit')
  const combined = shared + '\n' + markup
  checkPartialNames(combined)
  assertStaticMarkup(combined)
  const settings = input.settings ?? {}
  const data = input.data ?? {}
  if (!plainObject(settings) || !plainObject(data)) reject('invalid_data')
  validateData(settings)
  validateData(data)
  if (measure(JSON.stringify(settings)) + measure(JSON.stringify(data)) > MAX_DATA_BYTES) reject('data_limit')
  // The compatibility namespace and size belong to the worker, never input.
  // "size" may be a recipe's custom setting, but data cannot override the
  // worker's top-level layout/compatibility namespace.
  if ('trmnl' in settings || 'trmnl' in data || 'size' in data) reject('reserved_data')
  const instanceName = boundedString(input.instanceName, 120, true)
  const testDate = boundedString(input.testingDate, 32, true)
  if (testDate && !/^\d{4}-\d{2}-\d{2}$/.test(testDate)) reject('invalid_job')
  const expected = input.expectedText ?? []
  if (!Array.isArray(expected) || expected.length > 10 || expected.some(s => typeof s !== 'string' || !s || measure(s) > 120)) reject('invalid_job')
  return { recipeId: input.recipeId, sourceRevision: input.sourceRevision, shape, theme: input.theme, combined, settings, data, instanceName, testDate, expected }
}

export function assertRenderedMarkup(html) {
  if (typeof html !== 'string' || measure(html) > MAX_HTML_BYTES) reject('html_limit')
  if (/{[{%]/.test(html)) reject('unresolved_markup')
  assertStaticMarkup(html)
}

// No partial file lookups, even if a nested Liquid tag escapes the precheck.
export const NO_TEMPLATE_FS = Object.freeze({
  exists: async () => false, existsSync: () => false,
  readFile: async () => reject('template_file_access'),
  readFileSync: () => reject('template_file_access'),
  resolve: () => reject('template_file_access'),
  contains: () => false,
  sep: '/',
  dirname: () => reject('template_file_access'),
})
