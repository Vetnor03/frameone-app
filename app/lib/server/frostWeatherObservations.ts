import { parseFrostObservations, type WeatherObservation } from './weatherVerification'

export type FrostElement = 'air_temperature' | 'wind_speed'
export type FrostStationConfig = { station: string; elements: FrostElement[] }
const ELEMENTS: FrostElement[] = ['air_temperature', 'wind_speed']

export function configuredFrostLocation(lat: number, lon: number): FrostStationConfig | null {
  // Explicitly approved, representative stations and parameters only. Wind
  // exposure may differ sharply even between nearby locations.
  try {
    const map = JSON.parse(process.env.FROST_STATIONS_JSON || '{}')
    const entry = map[`${lat.toFixed(3)},${lon.toFixed(3)}`]
    const station = typeof entry === 'string' ? entry : entry?.station
    if (typeof station !== 'string' || !/^SN[0-9]+:0$/.test(station)) return null
    // Legacy string mappings preserve their previous behavior.
    const requested = typeof entry === 'string' ? ELEMENTS : entry?.elements
    if (!Array.isArray(requested) || requested.length === 0 || requested.some(e => !ELEMENTS.includes(e))) return null
    return { station, elements: ELEMENTS.filter(e => requested.includes(e)) }
  } catch { return null }
}

export function configuredFrostStation(lat: number, lon: number): string | null {
  return configuredFrostLocation(lat, lon)?.station ?? null
}

export async function fetchFrostObservations(station: string, now: number, elements: FrostElement[] = ELEMENTS, backfill = false): Promise<WeatherObservation[] | null> {
  const clientId = process.env.FROST_CLIENT_ID
  if (!clientId || !/^SN[0-9]+:0$/.test(station) || !elements.length || elements.some(e => !ELEMENTS.includes(e))) return null
  const url = new URL('https://frost.met.no/observations/v0.jsonld')
  url.searchParams.set('sources', station)
  url.searchParams.set('elements', elements.join(','))
  url.searchParams.set('referencetime', new Date(now - (backfill ? 7 * 24 : 72) * 3600000).toISOString() + '/' + new Date(now).toISOString())
  url.searchParams.set('timeresolutions', 'PT1H')
  url.searchParams.set('timeoffsets', 'PT0H')
  url.searchParams.set('levels', 'default')
  url.searchParams.set('qualities', '0,1')
  const response = await fetch(url, { headers: { Authorization: 'Basic ' + Buffer.from(clientId + ':').toString('base64'), Accept: 'application/json' }, signal: AbortSignal.timeout(2500), cache: 'no-store' })
  if (response.status === 404) return []
  if (!response.ok) throw new Error('frost_observation_http_' + response.status)
  const body = await response.json()
  if (body.nextLink) throw new Error('frost_observations_incomplete')
  return parseFrostObservations(body, station).map(row=>({
    ...row,
    temperature: elements.includes('air_temperature') ? row.temperature : null,
    wind: elements.includes('wind_speed') ? row.wind : null,
  })).filter(row=>row.temperature !== null || row.wind !== null)
}
