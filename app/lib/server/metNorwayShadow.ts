import crypto from 'crypto'
import { createServiceClient } from '@/app/lib/supabase/serviceClient'
import { compareMetNorwayForecast } from './weatherComparison'
import { appendForecastSnapshot, mergeWeatherObservations, scoreWeatherHistory, type ForecastSnapshot, type WeatherObservation } from './weatherVerification'
import { configuredFrostLocation, fetchFrostObservations, type FrostElement } from './frostWeatherObservations'

const MET_ENDPOINT = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'
const DEFAULT_RETRY_MS = 60 * 60 * 1000
const inFlight = new Map<string, Promise<void>>()
type ShadowPayload = { expiresAt: string; lastModified?: string; forecast: unknown; comparison: ReturnType<typeof compareMetNorwayForecast>; comparedAt: string; history?: ForecastSnapshot[]; observationStation?: string | null; observations?: WeatherObservation[]; verification?: ReturnType<typeof scoreWeatherHistory>; observationsFetchedAt?: string; observationAttemptedAt?: string; observationElements?: FrostElement[]; observationStatus?: 'not_configured' | 'missing_credentials' | 'ok' | 'empty' | 'unavailable' }

function expiresAt(response: Response, now: number) {
  const expiry = Date.parse(response.headers.get('expires') ?? '')
  return new Date(Number.isFinite(expiry) ? Math.max(now, expiry) : now + DEFAULT_RETRY_MS).toISOString()
}

// Separate, service-only cache row. No provider call or output change on
// frame/app request paths. The existing primary cache remains untouched.
async function refresh(lat: number, lon: number, baseline: unknown, baselineFetchedAt: string | null, key: string) {
  const db = createServiceClient()
  const { data, error } = await db.from('weather_forecast_cache').select('payload').eq('cache_key', key).maybeSingle()
  if (error) throw new Error('met_shadow_cache_read_failed')
  const old = data?.payload as ShadowPayload | undefined
  const frost = configuredFrostLocation(lat, lon)
  const station = frost?.station ?? null
  const elements = frost?.elements ?? []
  const sameConfig = old?.observationStation === station &&
    JSON.stringify(old?.observationElements ?? (old?.observationStation ? ['air_temperature', 'wind_speed'] : [])) === JSON.stringify(elements)
  // A newly configured station must not wait for the provider's forecast expiry.
  if (old && sameConfig && Date.parse(old.expiresAt) > Date.now()) return
  const url = new URL(MET_ENDPOINT)
  url.searchParams.set('lat', lat.toFixed(3))
  url.searchParams.set('lon', lon.toFixed(3))
  const headers: Record<string, string> = {
    'User-Agent': process.env.MET_NORWAY_USER_AGENT || 'RE:MIND/1.0 (https://re-mind.no)',
    Accept: 'application/json',
  }
  if (old?.lastModified) headers['If-Modified-Since'] = old.lastModified
  const response = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(3000) })
  const now = Date.now()
  if (response.status !== 304 && !response.ok) throw new Error('met_shadow_http_' + response.status)
  const forecast: unknown = response.status === 304 ? old?.forecast : await response.json()
  const comparison = compareMetNorwayForecast(baseline, forecast)
  if (!comparison?.matchedHours) throw new Error('met_shadow_no_comparable_hours')
  const meta = (forecast as { properties?: { meta?: { updated_at?: string } } })?.properties?.meta
  const history = appendForecastSnapshot(old?.history ?? [], {
    sampledAt: new Date(now).toISOString(), baselineFetchedAt: baselineFetchedAt ?? '',
    metUpdatedAt: meta?.updated_at ?? null, pairs: comparison.pairs,
  }, now)
  const sameStation = station !== null && sameConfig
  let observations = mergeWeatherObservations(sameStation ? old?.observations ?? [] : [], [], now)
  let observationsFetchedAt = sameStation ? old?.observationsFetchedAt : undefined
  let observationAttemptedAt = sameStation ? old?.observationAttemptedAt : undefined
  let observationStatus: ShadowPayload['observationStatus'] = sameStation ? old?.observationStatus : undefined
  if (!station) observationStatus = 'not_configured'
  else if (!process.env.FROST_CLIENT_ID) observationStatus = 'missing_credentials'
  else {
    // Retry an empty/unavailable source on the next hourly refresh, but avoid
    // unnecessary calls for a healthy station and never discard good observations.
    const retryMs = observationStatus === 'ok' ? 6 * 3600000 : 3600000
    if (!observationAttemptedAt || now - Date.parse(observationAttemptedAt) >= retryMs) {
      observationAttemptedAt = new Date(now).toISOString()
      try {
        const fresh = await fetchFrostObservations(station, now, elements, !observationsFetchedAt)
        if (fresh?.length) {
          observations = mergeWeatherObservations(observations, fresh, now)
          observationsFetchedAt = new Date(now).toISOString()
          observationStatus = 'ok'
        } else {
          observationStatus = fresh === null ? 'missing_credentials' : 'empty'
        }
      } catch (error) {
        observationStatus = 'unavailable'
        const reason = error instanceof Error && /^frost_(observation_http_[0-9]{3}|observations_incomplete)$/.test(error.message)
          ? error.message : 'frost_request_failed'
        console.warn('[weather-frost-shadow] unavailable', { reason })
      }
      console.info('[weather-frost-shadow]', { status: observationStatus, observation_count: observations.length })
    }
  }
  const verification = scoreWeatherHistory(history, observations)
  const payload: ShadowPayload = {
    expiresAt: expiresAt(response, now),
    lastModified: response.headers.get('last-modified') || old?.lastModified,
    forecast, comparison, comparedAt: new Date(now).toISOString(),
    history, observationStation: station, observationElements: elements, observationStatus, observationAttemptedAt, observations, observationsFetchedAt, verification,
  }
  const { error: writeError } = await db.from('weather_forecast_cache').upsert({
    cache_key: key, lat: Number(lat.toFixed(3)), lon: Number(lon.toFixed(3)),
    forecast_days: 5, payload, fetched_at: new Date(now).toISOString(),
  }, { onConflict: 'cache_key' })
  if (writeError) throw new Error('met_shadow_cache_write_failed')
  console.info('[weather-met-shadow]', { matched_hours: comparison.matchedHours, reused: response.status === 304 })
}

export async function refreshMetNorwayShadow(lat: number, lon: number, baseline: unknown, baselineFetchedAt: string | null) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return
  const key = crypto.createHash('sha256').update(`weather-met-shadow:v1:${lat.toFixed(3)}:${lon.toFixed(3)}`).digest('hex')
  const existing = inFlight.get(key)
  if (existing) return existing
  const pending = refresh(lat, lon, baseline, baselineFetchedAt, key).finally(() => { inFlight.delete(key) })
  inFlight.set(key, pending)
  return pending
}

