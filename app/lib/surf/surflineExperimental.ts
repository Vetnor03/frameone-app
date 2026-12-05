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

/** The authoritative score response already resolves both fixed spots and Today's Best.
 * Do not store a separate Surfline spot selection or search the virtual spot.
 */
export type ResolvedSurfModuleSpot = {
  spotId?: string | null
  spot?: string | null
  geo?: { lat?: number | null; lon?: number | null } | null
}

function normalizedSpotName(label: string) {
  return label.toLocaleLowerCase('nb').replace(/ø/g, 'o').replace(/æ/g, 'ae')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '')
}

export function activeSurfModuleSpot(payload: ResolvedSurfModuleSpot) {
  const id = typeof payload.spotId === 'string' ? payload.spotId.trim() : ''
  const label = typeof payload.spot === 'string' ? payload.spot.trim() : ''
  const lat = payload.geo?.lat
  const lon = payload.geo?.lon
  if (!id || id === '__todays_best__' || !label || normalizedSpotName(label) === 'todaysbest') return null
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) ||
      Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return null
  return { id, label, lat, lon }
}

function distanceKm(lat: number, lon: number, otherLat: number, otherLon: number) {
  const rad = Math.PI / 180
  const a = Math.sin((otherLat - lat) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(otherLat * rad) * Math.sin((otherLon - lon) * rad / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))))
}

/** Conservative provisional matching: require unique name + geographic agreement.
 * Our forecast coordinates may be offshore; allow up to 10 km for exact names.
 * Ambiguous or absent spots must fall back to RE:MIND, not a nearby different break.
 */
export function matchActiveSurflineSpot(payload: ResolvedSurfModuleSpot, candidates: readonly SurflineSpot[]) {
  const spot = activeSurfModuleSpot(payload)
  if (!spot) return null
  const matches = candidates.filter(candidate =>
    normalizedSpotName(candidate.label) === normalizedSpotName(spot.label) &&
    candidate.latitude !== null && candidate.longitude !== null &&
    Number.isFinite(candidate.latitude) && Number.isFinite(candidate.longitude) &&
    distanceKm(spot.lat, spot.lon, candidate.latitude, candidate.longitude) <= 10)
  return matches.length === 1 ? matches[0] : null
}

export async function fetchSurflineForActiveModuleSpot(payload: ResolvedSurfModuleSpot) {
  const spot = activeSurfModuleSpot(payload)
  if (!spot || process.env.SURFLINE_INTERNAL_EXPERIMENT !== '1') return null
  try {
    const candidates = await searchSurflineSpots(spot.label)
    const match = matchActiveSurflineSpot(payload, candidates)
    if (!match) return null
    return { matchedSpotId: spot.id, forecast: await fetchSurflineForecast(match.spotId) }
  } catch {
    // Optional comparison only: denied access, network or schema errors must never
    // block the authoritative RE:MIND result.
    return null
  }
}

/** Fetch just the rating series needed for final comparison (one request per spot). */
export async function fetchActiveSurflineRatings(payload: ResolvedSurfModuleSpot) {
  const spot = activeSurfModuleSpot(payload)
  if (!spot || process.env.SURFLINE_INTERNAL_EXPERIMENT !== '1') return null
  try {
    const match = matchActiveSurflineSpot(payload, await searchSurflineSpots(spot.label))
    if (!match) return null
    const rating = await getJson('/kbyg/spots/forecasts/rating', new URLSearchParams({
      spotId: match.spotId, days: '5', intervalHours: '1', cacheEnabled: 'true',
    }), 30 * 60 * 1000)
    return { matchedSpotId: spot.id, rating, fetchedAt: Date.now() }
  } catch {
    return null
  }
}

/** Explicit label mapping, never infer from undocumented numeric values. */
export function parseSurflineRatingSeries(payload: unknown) {
  const scores: Record<string, number> = {
    FLAT: 1, VERY_POOR: 1.5, POOR: 2, POOR_TO_FAIR: 3,
    FAIR: 4, FAIR_TO_GOOD: 4.5, GOOD: 5, GOOD_TO_EPIC: 5.5, EPIC: 6,
  }
  const out = new Map<number, number>()
  const ambiguous = new Set<number>()
  for (const item of array(record(record(payload).data).rating)) {
    const row = record(item)
    const seconds = numeric(row.timestamp)
    const key = string(record(row.rating).key)
    if (seconds === null || !Number.isInteger(seconds) || seconds <= 0 || seconds >= 10000000000 ||
      !Object.prototype.hasOwnProperty.call(scores, key)) continue
    const timestamp = seconds * 1000
    if (out.has(timestamp) && out.get(timestamp) !== scores[key]) ambiguous.add(timestamp)
    out.set(timestamp, scores[key])
  }
  for (const timestamp of ambiguous) out.delete(timestamp)
  return out
}
