export type ProviderPair = { openMeteo: number; metNorway: number }
export type ForecastPair = { time: string; temperature: ProviderPair | null; wind: ProviderPair | null }
export type ForecastSnapshot = { sampledAt: string; baselineFetchedAt: string; metUpdatedAt: string | null; pairs: ForecastPair[] }
export type WeatherObservation = { time: string; temperature: number | null; wind: number | null }
const HOUR = 3600000
const RETENTION = 30 * 24 * HOUR
const MAX_SNAPSHOTS = 120
const valid = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' ? v as Record<string, unknown> : {}
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : []

// Capture only future targets at retrieval time. Bucket collection into six-hour
// UTC slots; keep the first valid capture per slot and a bounded 30-day history.
export function appendForecastSnapshot(history: ForecastSnapshot[], sample: ForecastSnapshot, now: number) {
  const retained = history.filter(s => Date.parse(s.sampledAt) >= now - RETENTION && Date.parse(s.sampledAt) <= now)
  const at = Date.parse(sample.sampledAt)
  const baselineAt = Date.parse(sample.baselineFetchedAt)
  if (!Number.isFinite(at) || at > now || !Number.isFinite(baselineAt) || baselineAt > at || at - baselineAt > 4 * HOUR) return retained.slice(-MAX_SNAPSHOTS)
  const metAt = sample.metUpdatedAt ? Date.parse(sample.metUpdatedAt) : NaN
  if (!Number.isFinite(metAt) || metAt > at || at - metAt > 12 * HOUR) return retained.slice(-MAX_SNAPSHOTS)
  const slot = Math.floor(at / (6 * HOUR))
  if (retained.some(s => Math.floor(Date.parse(s.sampledAt) / (6 * HOUR)) === slot)) return retained.slice(-MAX_SNAPSHOTS)
  const pairs = sample.pairs.filter(p => Date.parse(p.time) > at && Date.parse(p.time) <= at + 48 * HOUR).slice(0, 48)
  return (pairs.length ? [...retained, { ...sample, pairs }] : retained).slice(-MAX_SNAPSHOTS)
}

// Frost observations must be exact hourly, primary sensor, correct units and
// high quality. Ambiguous duplicate values are not treated as truth.
export function parseFrostObservations(raw: unknown, station: string): WeatherObservation[] {
  const times = new Map<string, Map<string, number | null>>()
  for (const row of list(obj(raw).data)) {
    const r = obj(row)
    if (r.sourceId !== station || typeof r.referenceTime !== 'string') continue
    const ms = Date.parse(r.referenceTime)
    if (!Number.isFinite(ms) || ms % HOUR !== 0) continue
    const time = new Date(ms).toISOString()
    const fields = times.get(time) ?? new Map<string, number | null>()
    for (const item of list(r.observations)) {
      const o = obj(item)
      const element = o.elementId
      if (element !== 'air_temperature' && element !== 'wind_speed') continue
      if (!valid(o.value) || !['0', '1'].includes(String(o.qualityCode)) || o.timeResolution !== 'PT1H' || o.timeOffset !== 'PT0H') continue
      if (element === 'air_temperature' && o.unit !== 'degC') continue
      if (element === 'wind_speed' && (o.unit !== 'm/s' || o.value < 0)) continue
      const old = fields.get(element)
      fields.set(element, old === undefined || old === o.value ? o.value : null)
    }
    times.set(time, fields)
  }
  return [...times].map(([time, fields]) => ({ time, temperature: fields.get('air_temperature') ?? null, wind: fields.get('wind_speed') ?? null })).filter(o => o.temperature !== null || o.wind !== null)
}

export function mergeWeatherObservations(old: WeatherObservation[], fresh: WeatherObservation[], now: number) {
  const map = new Map(old.map(o => [o.time, o]))
  for (const o of fresh) map.set(o.time, o)
  return [...map.values()].filter(o => Date.parse(o.time) >= now - RETENTION && Date.parse(o.time) < now).sort((a,b) => a.time.localeCompare(b.time)).slice(-720)
}

export function scoreWeatherHistory(history: ForecastSnapshot[], observations: WeatherObservation[]) {
  const truth = new Map(observations.map(o => [Date.parse(o.time), o]))
  const results = []
  for (const parameter of ['temperature', 'wind'] as const) {
    for (const [min, max] of [[0, 6], [6, 24], [24, 48]]) {
      // A target contributes at most once per horizon and parameter.
      const candidates = new Map<number, { sampled: number; a: number; b: number }>()
      for (const s of history) {
        const sampled = Date.parse(s.sampledAt)
        for (const p of s.pairs) {
          const target = Date.parse(p.time)
          const lead = (target - sampled) / HOUR
          const observed = truth.get(target)?.[parameter]
          const pair = p[parameter]
          if (!valid(lead) || lead <= min || lead > max || !valid(observed) || !pair || !valid(pair.openMeteo) || !valid(pair.metNorway)) continue
          const previous = candidates.get(target)
          if (!previous || previous.sampled < sampled) candidates.set(target, { sampled, a: Math.abs(pair.openMeteo - observed), b: Math.abs(pair.metNorway - observed) })
        }
      }
      const sorted = [...candidates].sort((a,b) => a[0] - b[0])
      const count = sorted.length
      const days = new Set(sorted.map(([time]) => new Date(time).toISOString().slice(0,10))).size
      const mae = (rows: typeof sorted, field: 'a' | 'b') => rows.length ? rows.reduce((sum, [, v]) => sum + v[field], 0) / rows.length : null
      // Chronological holdout is a diagnostic only, not authorization to change output.
      const split = Math.floor(count * .7)
      const train = sorted.slice(0,split), holdout = sorted.slice(split)
      const a = mae(train, 'a'), b = mae(train, 'b'), ha = mae(holdout, 'a'), hb = mae(holdout, 'b')
      const ready = count >= 72 && days >= 7 && holdout.length >= 20
      const winner = ready && a !== null && b !== null && ha !== null && hb !== null
        ? (b < a * .9 && hb < ha * .9 ? 'met-norway' : a < b * .9 && ha < hb * .9 ? 'open-meteo' : null) : null
      results.push({ parameter, horizonHours: [min,max], count, days, openMeteoMAE: mae(sorted,'a'), metNorwayMAE: mae(sorted,'b'), holdoutOpenMeteoMAE: ha, holdoutMetNorwayMAE: hb, candidate: winner })
    }
  }
  return results
}
