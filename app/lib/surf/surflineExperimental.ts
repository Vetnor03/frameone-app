/**
 * Internal, opt-in Surfline feasibility adapter.
 * Unofficial endpoints; no account, cookies, tokens or browser impersonation.
 * Keep out of production/UI until live response shapes and usage rights are verified.
 * Reference: https://github.com/j-suchon/surf-mcp/blob/main/surf_mcp/surfline_client.py
 */
const BASE = 'https://services.surfline.com'
const SPOT_ID = /^[a-f0-9]{24}$/i
type JsonRecord = Record<string, unknown>
const record = (v: unknown): JsonRecord => v && typeof v === 'object' && !Array.isArray(v) ? v as JsonRecord : {}
const array = (v: unknown): unknown[] => Array.isArray(v) ? v : []
const string = (v: unknown): string => typeof v === 'string' ? v.trim() : ''
const numeric = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? v : null

export type SurflineSpot = {
  spotId: string
  label: string
  region: string[]
  latitude: number | null
  longitude: number | null
}

export function parseSurflineSpots(payload: unknown): SurflineSpot[] {
  if (!Array.isArray(payload)) throw new Error('Unexpected Surfline search response')
  const seen = new Set<string>()
  const results: SurflineSpot[] = []
  for (const chunk of payload) {
    for (const item of array(record(record(chunk).hits).hits)) {
      const hit = record(item)
      if (hit._index !== 'spots') continue
      const source = record(hit._source)
      const location = record(source.location)
      const spotId = string(hit._id).toLowerCase()
      const label = string(source.name)
      if (!SPOT_ID.test(spotId) || !label || seen.has(spotId)) continue
      seen.add(spotId)
      results.push({
        spotId, label,
        region: array(source.breadCrumbs).map(v => typeof v === 'string' ? string(v) : string(record(v).name)).filter(Boolean),
        latitude: numeric(location.lat),
        longitude: numeric(location.lon),
      })
      if (results.length >= 10) return results
    }
  }
  return results
}

type Cached = { expires: number; value: unknown }
const cache = new Map<string, Cached>()
const pending = new Map<string, Promise<unknown>>()

async function getJson(path: string, params: URLSearchParams, ttl: number): Promise<unknown> {
  if (process.env.SURFLINE_INTERNAL_EXPERIMENT !== '1') throw new Error('Surfline experiment disabled')
  const url = new URL(path, BASE)
  url.search = params.toString()
  const key = url.toString()
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.value
  const existing = pending.get(key)
  if (existing) return existing
  const request = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Surfline HTTP ' + response.status)
      const value: unknown = await response.json()
      cache.set(key, { expires: Date.now() + ttl, value })
      while (cache.size > 100) {
        const oldest = cache.keys().next().value
        if (oldest === undefined) break
        cache.delete(oldest)
      }
      return value
    } finally {
      clearTimeout(timer)
    }
  })()
  pending.set(key, request)
  try { return await request } finally { pending.delete(key) }
}

export async function searchSurflineSpots(query: string): Promise<SurflineSpot[]> {
  const q = query.trim()
  if (q.length < 2) return []
  if (q.length > 100) throw new Error('Spot search too long')
  const payload = await getJson('/search/site', new URLSearchParams({
    q, querySize: '10', suggestionSize: '10',
  }), 60 * 60 * 1000)
  return parseSurflineSpots(payload)
}

/** Retrieve only public forecast data; do not retry or bypass denied access.
 * Deliberately return raw experimental responses until schemas/units are verified.
 * No score blending or changes to the existing experience model.
 */
export async function fetchSurflineForecast(spotId: string) {
  if (!SPOT_ID.test(spotId)) throw new Error('Invalid Surfline spot ID')
  const params = new URLSearchParams({
    spotId: spotId.toLowerCase(), days: '2', intervalHours: '1', cacheEnabled: 'true',
  })
  const rating = await getJson('/kbyg/spots/forecasts/rating', params, 30 * 60 * 1000)
  const surfParams = new URLSearchParams(params)
  surfParams.set('units[waveHeight]', 'FT')
  const surf = await getJson('/kbyg/spots/forecasts/surf', surfParams, 30 * 60 * 1000)
  return { source: 'surfline' as const, spotId, rating, surf }
}
