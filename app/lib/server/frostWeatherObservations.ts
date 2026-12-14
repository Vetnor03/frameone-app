import { parseFrostObservations, type WeatherObservation } from './weatherVerification'

export function configuredFrostStation(lat: number, lon: number): string | null {
  // Explicitly approved, representative stations only. No blind nearest-station
  // matching: terrain and sensor exposure can invalidate verification.
  try {
    const map = JSON.parse(process.env.FROST_STATIONS_JSON || '{}')
    const station = map[`${lat.toFixed(3)},${lon.toFixed(3)}`]
    return typeof station === 'string' && /^SN[0-9]+:0$/.test(station) ? station : null
  } catch { return null }
}

export async function fetchFrostObservations(station: string, now: number): Promise<WeatherObservation[] | null> {
  const clientId = process.env.FROST_CLIENT_ID
  if (!clientId || !/^SN[0-9]+:0$/.test(station)) return null
  const url = new URL('https://frost.met.no/observations/v0.jsonld')
  url.searchParams.set('sources', station)
  url.searchParams.set('elements', 'air_temperature,wind_speed')
  url.searchParams.set('referencetime', new Date(now - 72 * 3600000).toISOString() + '/' + new Date(now).toISOString())
  url.searchParams.set('timeresolutions', 'PT1H')
  url.searchParams.set('timeoffsets', 'PT0H')
  url.searchParams.set('levels', 'default')
  url.searchParams.set('qualities', '0,1')
  const response = await fetch(url, { headers: { Authorization: 'Basic ' + Buffer.from(clientId + ':').toString('base64'), Accept: 'application/json' }, signal: AbortSignal.timeout(2500), cache: 'no-store' })
  if (response.status === 404) return []
  if (!response.ok) throw new Error('frost_observation_http_' + response.status)
  const body = await response.json()
  if (body.nextLink) throw new Error('frost_observations_incomplete')
  return parseFrostObservations(body, station)
}
