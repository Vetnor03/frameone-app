// External forecast reference only. Never imported by the production scorer.
export const MELDINGA_SPOTS_URL = 'https://meldinga.no/public-api/v1/spots.json'
export const MELDINGA_POLL_SECONDS = 900
export const MELDINGA_SIZE_VALUES = [0, 0.5, 1, 2, 3] as const
export type ReferenceCondition = 'red' | 'orange' | 'green'
type JsonObject = Record<string, unknown>
function object(v: unknown): JsonObject {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('Expected JSON object')
  return v as JsonObject
}
function string(v: unknown): string {
  if (typeof v !== 'string' || !v.length) throw new Error('Expected string')
  return v
}
function timestamp(v: unknown): string {
  const s = string(v)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('Invalid offset timestamp')
  return new Date(s).toISOString()
}
export function osloDate(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
  const get = (key: string) => parts.find(p => p.type === key)?.value
  return [get('year'), get('month'), get('day')].join('-')
}
function nullableNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('Invalid numeric value')
  return v
}
function swell(v: unknown) {
  if (v == null) return null
  const s = object(v)
  return {heightM:nullableNumber(s.heightM),periodS:nullableNumber(s.periodS),directionFromDeg:nullableNumber(s.directionFromDeg)}
}
// A stale provider day is an availability failure, not a valid comparison.
export class MeldingaForecastDateError extends Error {
  readonly expectedDate: string
  readonly receivedDate: string | null
  constructor(expectedDate: string, receivedDate: string | null) {
    super('Stale or future forecast date')
    this.expectedDate = expectedDate
    this.receivedDate = receivedDate
    this.name = 'MeldingaForecastDateError'
  }
}
export function parseMeldingaToday(input: unknown, expectedSpotId: string, fetchedAt: Date) {
  const raw = object(input)
  if (raw.schemaVersion !== 1 || raw.timezone !== 'Europe/Oslo') throw new Error('Unsupported forecast schema')
  const expectedDate = osloDate(fetchedAt)
  if (raw.date !== expectedDate) {
    const receivedDate = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null
    throw new MeldingaForecastDateError(expectedDate, receivedDate)
  }
  const spot = object(raw.spot)
  if (spot.id !== expectedSpotId || typeof spot.hasSurfScore !== 'boolean') throw new Error('Unexpected spot')
  const dayStart = timestamp(raw.dayStart), dayEndExclusive = timestamp(raw.dayEndExclusive)
  if (osloDate(new Date(dayStart)) !== raw.date || Date.parse(dayEndExclusive) - Date.parse(dayStart) < 23 * 3600000 || Date.parse(dayEndExclusive) - Date.parse(dayStart) > 25 * 3600000) throw new Error('Invalid local-day interval')
  const generatedAt = timestamp(raw.generatedAt)
  if (!Array.isArray(raw.rows)) throw new Error('Missing forecast rows')
  const seen = new Set<string>()
  const rows = raw.rows.map(value => {
    const row = object(value)
    const timeUtc = timestamp(row.time)
    if (timeUtc < dayStart || timeUtc >= dayEndExclusive || seen.has(timeUtc)) throw new Error('Duplicate or out-of-day forecast time')
    seen.add(timeUtc)
    const size = nullableNumber(row.surfScoreSize)
    if (size !== null && !MELDINGA_SIZE_VALUES.some(v => v === size)) throw new Error('Unsupported size score')
    const condition = row.surfScoreConditions ?? null
    if (condition !== null && condition !== 'red' && condition !== 'orange' && condition !== 'green') throw new Error('Unsupported condition score')
    if (!spot.hasSurfScore && (size !== null || condition !== null)) throw new Error('Unexpected rating on unrated spot')
    return {timeUtc, size, condition: condition as ReferenceCondition | null,
      primarySwell:swell(row.primarySwell), secondarySwell:swell(row.secondarySwell),
      waveEnergyKj:nullableNumber(row.waveEnergyKj), windSpeedMs:nullableNumber(row.windSpeedMs),
      windGustMs:nullableNumber(row.windGustMs),windDirectionFromDeg:nullableNumber(row.windDirectionFromDeg),
      waterLevelM:nullableNumber(row.waterLevelM),noaaRunAt:row.noaaRunAt == null ? null : timestamp(row.noaaRunAt), raw:row}
  })
  return {spotId:expectedSpotId,date:raw.date as string,generatedAt,fetchedAt:fetchedAt.toISOString(),dayStart,dayEndExclusive,rows,raw}
}

