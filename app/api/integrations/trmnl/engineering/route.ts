import { NextResponse } from 'next/server'
import { canAccessTrmnlCatalogTest } from '@/app/lib/integrations/trmnl/testAccess'
import { engineeringContentConfig } from '@/app/lib/integrations/trmnl/engineeringAccess'
import { runEngineeringOperation, parseEngineeringRequest } from '@/app/lib/integrations/trmnl/engineering.mjs'
import { TrmnlCatalogError } from '@/app/lib/integrations/trmnl/catalog.mjs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
}

const statuses: Record<string, number> = {
  invalid_query: 400, provider_auth: 503, not_configured: 503,
  account_mismatch: 403, provider_not_found: 404, rate_limited: 429,
  source_changed: 409, provider_conflict: 409, device_attached: 409,
  setup_required: 422, setup_or_render_failed: 422, expired: 410,
}

// All requests use an explicit same-origin JSON POST, including reads, to
// prevent cross-site cookie-authenticated installation/render requests.
export async function POST(request: Request) {
  if (!await canAccessTrmnlCatalogTest()) return json({ error: 'not_found' }, 404)
  const config = engineeringContentConfig()
  if (!config) return json({ error: 'not_found' }, 404)
  if (request.headers.get('origin') !== new URL(request.url).origin
      || request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ error: 'invalid_query' }, 403)
  }
  try {
    if (Number(request.headers.get('content-length')) > 8192 || !request.body) return json({ error: 'invalid_query' }, 400)
    const reader = request.body.getReader()
    let size = 0
    const chunks: Uint8Array[] = []
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 8192) {
          await reader.cancel()
          return json({ error: 'invalid_query' }, 400)
        }
        chunks.push(value)
      }
    } finally { reader.releaseLock() }
    let raw: unknown
    try { raw = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
    catch { return json({ error: 'invalid_query' }, 400) }
    const operation = parseEngineeringRequest(raw)
    return json(await runEngineeringOperation(operation, config))
  } catch (error) {
    const code = error instanceof TrmnlCatalogError ? error.code : 'provider_unavailable'
    return json({ error: code }, statuses[code] ?? 502)
  }
}
