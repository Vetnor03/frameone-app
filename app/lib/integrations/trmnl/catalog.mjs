// Read-only, normalized TRMNL catalog. Never pass raw provider objects,
// credentials, configuration fields or author OAuth data through to the client.
const BASE = 'https://trmnl.com/api/'
export const PAGE_SIZE = 24
const MAX_BYTES = 2 * 1024 * 1024
const CATEGORY = /^[a-z0-9][a-z0-9_-]{0,79}$/i

export class TrmnlCatalogError extends Error {
  constructor(code) {
    super(code)
    this.name = 'TrmnlCatalogError'
    this.code = code
  }
}

function plain(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

function categories(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter(v => typeof v === 'string' && CATEGORY.test(v)))].slice(0, 100)
    : []
}

// Provider-owned assets only. Do not proxy or load arbitrary URLs from plugin
// publishers. Unknown storage hosts fail closed until verified with TRMNL.
export function safeAssetUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) return null
  try {
    const url = new URL(value)
    const host = url.hostname
    const provider = host === 'trmnl.com' || host.endsWith('.trmnl.com')
    const screenStorage = /^trmnl-screens\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com$/.test(host)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || (!provider && !screenStorage)) return null
    return url.href
  } catch {
    return null
  }
}

export function parseCatalogQuery(searchParams) {
  const kind = searchParams.get('kind')
  const q = (searchParams.get('q') ?? '').trim()
  const category = (searchParams.get('category') ?? '').trim()
  const cursor = searchParams.get('cursor') || null
  if (!['plugin', 'recipe', 'categories'].includes(kind)
      || q.length > 120 || /[\u0000-\u001f\u007f]/.test(q)
      || (category && !CATEGORY.test(category))
      || (q && category)
      || (cursor && (cursor.length > 4096 || /[\u0000-\u001f\u007f]/.test(cursor)))
      || (kind === 'categories' && (q || category || cursor))) {
    throw new TrmnlCatalogError('invalid_query')
  }
  return { kind, q, category, cursor }
}

function normalizedItem(raw, kind) {
  if (!raw || typeof raw !== 'object' || !Number.isSafeInteger(raw.id) || raw.id <= 0) return null
  const name = plain(raw.name, 120)
  if (!name) return null
  // ListPlugins can also include third-party plugins owned by this account.
  // published_at can fall back to creation time, so it is NOT a public-status
  // proof. Use a dedicated, clean test account (no authored private plugins).
  // OAuth plugins may be marked non-installable until the user authorizes them.
  if (kind === 'plugin' && (typeof raw.installable !== 'boolean' || !raw.published_at)) return null
  const recipe = kind === 'recipe'
  return {
    id: raw.id,
    kind,
    name,
    description: plain(raw.description, 1500),
    categories: categories(recipe ? raw.categories : (raw.category ?? raw.categories)),
    author: recipe ? plain(raw.author_github_account, 80) || null : null,
    iconUrl: recipe ? null : safeAssetUrl(raw.image_url),
    screenshotUrl: recipe ? safeAssetUrl(raw.screenshot_url) : null,
    needsAuthorization: !recipe && raw.oauth === true,
    // Installability on TRMNL is not an assertion of frame compatibility.
  }
}

export function normalizeCatalogPage(payload, kind) {
  const data = payload?.data
  if (kind === 'categories') {
    if (!Array.isArray(data)) throw new TrmnlCatalogError('invalid_response')
    return { categories: categories(data) }
  }
  // Official API selects a cursor page via page_size. Older responses may
  // return a plain array (no cursor), which is rendered as a terminal page.
  const rows = Array.isArray(data) ? data : data?.items
  if (!Array.isArray(rows) || rows.length > 100) throw new TrmnlCatalogError('invalid_response')
  let nextCursor = null
  if (!Array.isArray(data)) {
    if (data.next_cursor !== null && (typeof data.next_cursor !== 'string'
        || !data.next_cursor || data.next_cursor.length > 4096
        || /[\u0000-\u001f\u007f]/.test(data.next_cursor))) {
      throw new TrmnlCatalogError('invalid_response')
    }
    nextCursor = data.next_cursor
  }
  const items = []
  const seen = new Set()
  for (const raw of rows) {
    const item = normalizedItem(raw, kind)
    if (!item || seen.has(item.id)) continue
    seen.add(item.id)
    items.push(item)
  }
  return { items, nextCursor }
}

export async function boundedJson(response) {
  const declaredSize = Number(response.headers.get('content-length'))
  if (declaredSize > MAX_BYTES || !response.body) throw new TrmnlCatalogError('invalid_response')
  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) {
        await reader.cancel()
        throw new TrmnlCatalogError('invalid_response')
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
    catch { throw new TrmnlCatalogError('invalid_response') }
  } finally {
    reader.releaseLock()
  }
}

export async function fetchCatalogPage(params, token, fetchImpl = fetch) {
  const { kind, q, category, cursor } = params
  const path = { plugin: 'plugins', recipe: 'recipes', categories: 'categories' }[kind]
  if (!path) throw new TrmnlCatalogError('invalid_query')
  const url = new URL(path, BASE)
  if (kind !== 'categories') {
    if (!token) throw new TrmnlCatalogError('not_configured')
    url.searchParams.set('page_size', String(PAGE_SIZE))
    if (q) url.searchParams.set('query', q)
    if (category) url.searchParams.set(kind === 'plugin' ? 'category' : 'query', kind === 'recipe' ? '#' + category : category)
    if (cursor) url.searchParams.set('cursor', cursor)
    url.searchParams.set('sort_by', kind === 'plugin' ? 'newest' : 'popularity')
  }
  const headers = { Accept: 'application/json', 'User-Agent': 'REMIND-Catalog/1.0' }
  // The categories endpoint is public and does not need a credential.
  if (kind !== 'categories') headers.Authorization = 'Bearer ' + token
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 401 || response.status === 403) throw new TrmnlCatalogError('provider_auth')
    if (response.status === 429) throw new TrmnlCatalogError('rate_limited')
    if (!response.ok) throw new TrmnlCatalogError('provider_unavailable')
    const page = normalizeCatalogPage(await boundedJson(response), kind)
    if ('nextCursor' in page && cursor && page.nextCursor === cursor) throw new TrmnlCatalogError('invalid_response')
    return page
  } catch (error) {
    if (error instanceof TrmnlCatalogError) throw error
    throw new TrmnlCatalogError('provider_unavailable')
  }
}
