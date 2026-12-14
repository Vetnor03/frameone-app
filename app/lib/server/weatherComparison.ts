// Compare like-for-like instant fields. MET timestamps are UTC; Open-Meteo
// hourly times are local when timezone=auto. Skip ambiguous DST local hours.
type Dict = Record<string, unknown>
const asObject = (value: unknown): Dict => value && typeof value === 'object' ? value as Dict : {}
const numeric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : []

export function compareMetNorwayForecast(openMeteo: unknown, metNorway: unknown) {
  const open = asObject(openMeteo)
  const hourly = asObject(open.hourly)
  const time = array(hourly.time)
  const temperature = array(hourly.temperature_2m)
  const wind = array(hourly.wind_speed_10m)
  const timezone = open.timezone
  if (typeof timezone !== 'string') return null
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  } catch { return null }
  const index = new Map<string, number>()
  time.forEach((t, i) => {
    if (typeof t === 'string') index.set(t, index.has(t) ? -1 : i)
  })
  const rows = array(asObject(asObject(metNorway).properties).timeseries)
  const pairs: { time: string; temperature: { openMeteo: number; metNorway: number } | null; wind: { openMeteo: number; metNorway: number } | null }[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    const r = asObject(row)
    if (typeof r.time !== 'string' || !Number.isFinite(Date.parse(r.time))) continue
    const parts = Object.fromEntries(formatter.formatToParts(new Date(r.time)).map(p => [p.type, p.value]))
    const local = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
    const i = index.get(local)
    if (i == null || i < 0 || seen.has(local)) continue
    seen.add(local)
    const details = asObject(asObject(asObject(r.data).instant).details)
    const a = temperature[i], b = details.air_temperature
    const c = wind[i], d = details.wind_speed
    const temp = numeric(a) && numeric(b) ? { openMeteo: a, metNorway: b } : null
    const speed = numeric(c) && numeric(d) ? { openMeteo: c, metNorway: d } : null
    if (temp || speed) pairs.push({ time: r.time, temperature: temp, wind: speed })
  }
  return { pairs, matchedHours: pairs.length }
}
