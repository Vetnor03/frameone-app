// Offline discovery only. Catalog declarations are not verified rights or
// evidence that a recipe will fit RE:MIND. Nothing here is installable.
const permissiveLicenses = new Set([
  'MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC',
  'CC0-1.0', 'Unlicense', '0BSD',
])
const slugPattern = /^[a-z0-9][a-z0-9_.-]{0,199}$/i
const repoPattern = /^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,100})\/?$/i

function plain(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export function classifyRecipe(slug, row) {
  if (typeof slug !== 'string' || !slugPattern.test(slug) || !row ||
      typeof row !== 'object' || Array.isArray(row)) return { status: 'blocked', reason: 'invalid_metadata' }
  if (!permissiveLicenses.has(row.license)) return { status: 'blocked', reason: 'license_unverified_or_outside_initial_policy' }
  if (row.byos?.byos_laravel?.compatibility !== true) return { status: 'blocked', reason: 'not_declared_byos_compatible' }
  const match = typeof row.trmnlp?.repo === 'string' && repoPattern.exec(row.trmnlp.repo)
  const name = plain(row.name, 120)
  if (!match || !name || match[2] === '.' || match[2] === '..' || match[2].endsWith('.git')) {
    return { status: 'blocked', reason: 'invalid_metadata' }
  }
  return {
    status: 'candidate',
    key: slug,
    name,
    repository: 'https://github.com/' + match[1] + '/' + match[2],
    declaredLicense: row.license,
    // Metadata hint only; do not embed, proxy or copy publisher images.
    hasDeclaredScreenshot: Boolean(plain(row.screenshot_url, 4096)),
    // Publication is a separate operation requiring pinned sources, verified
    // rights/asset notices, sandboxed validation and native-size previews.
    publishable: false,
  }
}

export function auditCatalog(catalog) {
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) throw new TypeError('Invalid recipe catalog')
  const entries = Object.entries(catalog)
  if (entries.length > 10_000) throw new RangeError('Catalog exceeds discovery limit')
  const candidates = []
  const blocked = Object.create(null)
  for (const [key, row] of entries) {
    const result = classifyRecipe(key, row)
    if (result.status === 'candidate') candidates.push(result)
    else blocked[result.reason] = (blocked[result.reason] ?? 0) + 1
  }
  return {
    total: entries.length,
    compatibleDeclared: entries.filter(([, row]) => row?.byos?.byos_laravel?.compatibility === true).length,
    candidates,
    withDeclaredScreenshot: candidates.filter(item => item.hasDeclaredScreenshot).length,
    blocked,
  }
}
