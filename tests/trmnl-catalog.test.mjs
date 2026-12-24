import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCatalogQuery, normalizeCatalogPage, fetchCatalogPage, safeAssetUrl, TrmnlCatalogError } from '../app/lib/integrations/trmnl/catalog.mjs'

const params = (query) => parseCatalogQuery(new URLSearchParams(query))
const recipe = { id: 5, name: 'Train departures', description: 'Next trains', author_github_account: 'contributor', author: 'About the contributor', categories: ['travel'], screenshot_url: 'https://trmnl-screens.s3.amazonaws.com/recipe.png?sig=example', custom_fields: [{ secret: 'secret' }], share_oauth_config: true }
const plugin = { id: 6, name: 'Weather', description: 'Forecast', category: ['weather'], image_url: 'https://trmnl.com/images/plugins/weather.svg', installable: true, published_at: '2026-11-09T12:00:00Z', form_fields: [{ keyname: 'password' }] }

test('recipe screenshot and provider icon are distinctly typed; raw fields never escape', () => {
  assert.deepEqual(normalizeCatalogPage({ data: { items: [recipe], next_cursor: 'next' } }, 'recipe'), {
    items: [{ id: 5, kind: 'recipe', name: 'Train departures', description: 'Next trains', author: 'contributor', categories: ['travel'], screenshotUrl: recipe.screenshot_url, iconUrl: null, needsAuthorization: false }], nextCursor: 'next',
  })
  assert.deepEqual(normalizeCatalogPage({ data: [plugin] }, 'plugin'), {
    items: [{ id: 6, kind: 'plugin', name: 'Weather', description: 'Forecast', author: null, categories: ['weather'], screenshotUrl: null, iconUrl: plugin.image_url, needsAuthorization: false }], nextCursor: null,
  })
})

test('invalid entries are omitted, duplicate IDs deduped, and OAuth-required plugins remain discoverable', () => {
  const { items } = normalizeCatalogPage({ data: [
    plugin, plugin, { ...plugin, id: 7, published_at: null }, { ...plugin, id: 8, installable: false, oauth: true },
    { ...plugin, id: '9' }, { ...plugin, id: 10, name: ' ' }, null,
  ] }, 'plugin')
  assert.deepEqual(items.map(item => item.id), [6, 8])
  assert.equal(items[1].needsAuthorization, true)
})

test('missing or unapproved image assets do not turn into fake previews', () => {
  for (const url of ['http://trmnl.com/foo.png', 'https://trmnl.com.evil.test/foo.png', 'https://some-bucket.s3.amazonaws.com/secret', 'https://user:pw@trmnl.com/foo', 'https://trmnl.com:8443/foo', 'https://localhost/file', 'data:image/png;base64,xx', '/foo.png', null]) {
    assert.equal(safeAssetUrl(url), null, String(url))
  }
  assert.equal(safeAssetUrl('https://trmnl-screens.s3.us-east-1.amazonaws.com/foo.png'), 'https://trmnl-screens.s3.us-east-1.amazonaws.com/foo.png')
  assert.equal(normalizeCatalogPage({ data: [{ ...recipe, screenshot_url: 'https://evil.test/pixel' }] }, 'recipe').items[0].screenshotUrl, null)
})

test('provider categories are filtered and deduped', () => {
  assert.deepEqual(normalizeCatalogPage({ data: ['life', 'life', 'travel', 123, '#hack', 'bad\n'] }, 'categories'), { categories: ['life', 'travel'] })
})

test('invalid query, mixed category/search, cursor and payload rejected', () => {
  for (const query of [{ kind: 'other' }, { kind: 'recipe', q: 'x', category: 'life' }, { kind: 'plugin', cursor: 'x'.repeat(4097) }, { kind: 'plugin', q: 'bad\nword' }, { kind: 'categories', q: 'x' }, { kind: 'recipe', category: 'x&y' }]) {
    assert.throws(() => params(query), { code: 'invalid_query' })
  }
  assert.throws(() => normalizeCatalogPage({ data: {} }, 'recipe'), { code: 'invalid_response' })
  assert.throws(() => normalizeCatalogPage({ data: { items: [recipe], next_cursor: 2 } }, 'recipe'), { code: 'invalid_response' })
})

test('uses official search endpoints, source-specific category and opaque cursor; never forwards token to public endpoint', async () => {
  const calls = []
  const mock = async (url, options) => { calls.push([url, options]); return Response.json({ data: [] }) }
  await fetchCatalogPage(params({ kind: 'recipe', category: 'travel', cursor: 'opaque+/=' }), 'test-key', mock)
  await fetchCatalogPage(params({ kind: 'plugin', q: 'bus & train' }), 'test-key', mock)
  await fetchCatalogPage(params({ kind: 'plugin', category: 'travel' }), 'test-key', mock)
  await fetchCatalogPage(params({ kind: 'categories' }), 'test-key', mock)
  assert.equal(calls[0][0].origin, 'https://trmnl.com')
  assert.equal(calls[0][0].pathname, '/api/recipes')
  assert.equal(calls[0][0].searchParams.get('query'), '#travel')
  assert.equal(calls[0][0].searchParams.get('cursor'), 'opaque+/=')
  assert.equal(calls[1][0].pathname, '/api/plugins')
  assert.equal(calls[1][0].searchParams.get('query'), 'bus & train')
  assert.equal(calls[2][0].searchParams.get('category'), 'travel')
  assert.equal(calls[3][0].pathname, '/api/categories')
  assert.equal(calls[3][1].headers.Authorization, undefined)
  for (const [, options] of calls.slice(0, 3)) {
    assert.equal(options.method, 'GET')
    assert.equal(options.headers.Authorization, 'Bearer test-key')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.redirect, 'error')
  }
})

test('missing token, provider errors, redirects and oversized or malformed bodies fail closed', async () => {
  const query = params({ kind: 'recipe' })
  await assert.rejects(fetchCatalogPage(query, undefined, async () => assert.fail('must not fetch')), { code: 'not_configured' })
  for (const [status, code] of [[401, 'provider_auth'], [403, 'provider_auth'], [429, 'rate_limited'], [500, 'provider_unavailable']]) {
    await assert.rejects(fetchCatalogPage(query, 'test', async () => new Response('private provider error', { status })), { code })
  }
  await assert.rejects(fetchCatalogPage(query, 'test', async () => { throw new Error('private details') }), { code: 'provider_unavailable' })
  await assert.rejects(fetchCatalogPage(query, 'test', async () => new Response('x'.repeat(2 * 1024 * 1024 + 1))), { code: 'invalid_response' })
  await assert.rejects(fetchCatalogPage(query, 'test', async () => new Response('not json')), { code: 'invalid_response' })
  await assert.rejects(fetchCatalogPage(params({ kind: 'recipe', cursor: 'x' }), 'test', async () => Response.json({ data: { items: [], next_cursor: 'x' } })), TrmnlCatalogError)
})

test('both engineering surfaces are independently gated; no user-visible module or OTA mutations', () => {
  const access = readFileSync('app/lib/integrations/trmnl/testAccess.ts', 'utf8')
  const route = readFileSync('app/api/integrations/trmnl/catalog/route.ts', 'utf8')
  const page = readFileSync('app/dev/trmnl/page.tsx', 'utf8')
  assert.match(access, /auth\.getUser\(\)/)
  assert.match(access, /data\.user\?\.id === allowedUserId/)
  assert.match(route, /if \(!await canAccessTrmnlCatalogTest\(\)\) return json\(\{ error: 'not_found' \}, 404\)/)
  assert.match(route, /'Cache-Control': 'private, no-store'/)
  assert.match(page, /if \(!await canAccessTrmnlCatalogTest\(\)\) notFound\(\)/)
  assert.doesNotMatch(readFileSync('app/HomePageClient.tsx', 'utf8'), /TrmnlModuleTab/)
})
