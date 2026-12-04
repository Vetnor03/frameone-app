import assert from 'node:assert/strict'
import test from 'node:test'
import { compareFinalSurfScore } from '../app/lib/surf/finalForecastComparison.ts'
import { INTEGRATION_CATALOGUE } from '../app/lib/integrations/catalog.ts'

const now = 1800000000000
const timestamp = now + 3600000
const base = { personalScore: 4, spotId: 'bore', forecastTimestamp: timestamp, now, personalMatch: false }
const surfline = { provider: 'surfline', matchedSpotId: 'bore', forecastTimestamp: timestamp, fetchedAt: now, normalizedScore: 6 }

test('Surfline uses the shared experimental catalogue without claiming it is connectable yet', () => {
  const app = INTEGRATION_CATALOGUE.find(x => x.key === 'surfline')
  assert.equal(app.status, 'experimental')
  assert.equal(app.connectable, false)
  assert.deepEqual(app.modules, ['surf'])
})

test('no external data leaves our score unchanged', () => {
  assert.equal(compareFinalSurfScore({ ...base, external: [] }).finalScore, 4)
})

test('comparison happens after the original score and remains bounded', () => {
  const result = compareFinalSurfScore({ ...base, personalScore: 1, external: [surfline] })
  assert.equal(result.originalScore, 1)
  assert.equal(result.finalScore, 1.25)
  assert.deepEqual(result.sources, ['surfline'])
})

test('a personal match is given greater protection', () => {
  const result = compareFinalSurfScore({ ...base, personalMatch: true, external: [surfline] })
  assert.equal(result.finalScore, 4.1)
})

test('wrong spot, stale data, different hour or invalid score are ignored', () => {
  for (const patch of [
    { matchedSpotId: 'hellesto' },
    { fetchedAt: now - 3600001 },
    { forecastTimestamp: timestamp + 3600000 },
    { normalizedScore: NaN },
    { normalizedScore: 7 },
  ]) {
    assert.equal(compareFinalSurfScore({ ...base, external: [{ ...surfline, ...patch }] }).finalScore, 4)
  }
})

test('providers share a single external weight and duplicate samples are ignored', () => {
  const result = compareFinalSurfScore({ ...base, external: [surfline, surfline, { ...surfline, provider: 'meldinga', normalizedScore: 2 }] })
  assert.equal(result.finalScore, 4)
  assert.deepEqual(result.sources, ['surfline', 'meldinga'])
})
