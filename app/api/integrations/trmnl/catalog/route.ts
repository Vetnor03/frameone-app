import { NextResponse } from 'next/server'
import { fetchCatalogPage, parseCatalogQuery, TrmnlCatalogError } from '@/app/lib/integrations/trmnl/catalog.mjs'
import { canAccessTrmnlCatalogTest } from '@/app/lib/integrations/trmnl/testAccess'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function json(value: unknown, status = 200) {
  return NextResponse.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  })
}

const statusByCode: Record<string, number> = {
  invalid_query: 400,
  not_configured: 503,
  provider_auth: 503,
  rate_limited: 429,
  invalid_response: 502,
  provider_unavailable: 502,
}

export async function GET(request: Request) {
  // Off by default; unauthorized users may not use even the public categories
  // proxy or infer whether the test token is configured.
  if (!await canAccessTrmnlCatalogTest()) return json({ error: 'not_found' }, 404)
  try {
    const params = parseCatalogQuery(new URL(request.url).searchParams)
    const token = process.env.TRMNL_CATALOG_TEST_TOKEN?.trim()
    const page = await fetchCatalogPage(params, token)
    return json(page)
  } catch (error) {
    const code = error instanceof TrmnlCatalogError ? error.code : 'provider_unavailable'
    return json({ error: code }, statusByCode[code] ?? 502)
  }
}
