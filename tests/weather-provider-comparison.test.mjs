import assert from 'node:assert/strict'
import test from 'node:test'
import { compareMetNorwayForecast } from '../app/lib/server/weatherComparison.ts'

test('aligns UTC MET forecast with Open-Meteo local time and preserves independent values', () => {
  const open = { timezone: 'Europe/Oslo', hourly: { time: ['2026-12-14T12:00', '2026-12-14T13:00'], temperature_2m: [2, 3], wind_speed_10m: [5, null] } }
  const met = { properties: { timeseries: [
    { time: '2026-12-14T11:00:00Z', data: { instant: { details: { air_temperature: 4, wind_speed: 6 } } } },
    { time: '2026-12-14T12:00:00Z', data: { instant: { details: { air_temperature: 5, wind_speed: 2 } } } },
    { time: '2026-12-15T11:00:00Z', data: { instant: { details: { air_temperature: 1 } } } },
  ] } }
  assert.deepEqual(compareMetNorwayForecast(open, met), { matchedHours: 2, pairs: [
    { time: '2026-12-14T11:00:00Z', temperature: { openMeteo: 2, metNorway: 4 }, wind: { openMeteo: 5, metNorway: 6 } },
    { time: '2026-12-14T12:00:00Z', temperature: { openMeteo: 3, metNorway: 5 }, wind: null },
  ] })
})

test('skips invalid and ambiguous local forecast times', () => {
  const open = { timezone: 'Europe/Oslo', hourly: { time: ['2026-10-25T02:00', '2026-10-25T02:00'], temperature_2m: [2, 3] } }
  const met = { properties: { timeseries: [{ time: '2026-10-25T00:00:00Z', data: { instant: { details: { air_temperature: 4 } } } }] } }
  assert.deepEqual(compareMetNorwayForecast(open, met), { matchedHours: 0, pairs: [] })
  assert.equal(compareMetNorwayForecast({ timezone: 'invalid' }, met), null)
})
