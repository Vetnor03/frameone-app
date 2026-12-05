import assert from 'node:assert/strict'
import test from 'node:test'
import { activeSurfModuleSpot, matchActiveSurflineSpot, fetchSurflineForActiveModuleSpot, parseSurflineRatingSeries } from '../app/lib/surf/surflineExperimental.ts'

const bore = { spotId: 'bore', spot: 'Bore', geo: { lat: 58.779, lon: 5.509 } }
const candidate = { spotId: '0123456789abcdef01234567', label: 'Bore', region: ['Norway'], latitude: 58.7988, longitude: 5.5536 }

test('uses the concrete spot returned by the authoritative score response', () => {
  assert.equal(activeSurfModuleSpot(bore).id, 'bore')
  assert.equal(matchActiveSurflineSpot(bore, [candidate]), candidate)
  // Today's Best returns the same concrete spot identity with a different geo source.
  assert.equal(matchActiveSurflineSpot({ ...bore, geo: { ...bore.geo, source: 'todays_best' } }, [candidate]), candidate)
})

test('never searches unresolved Today’s Best or uses a previous spot', () => {
  assert.equal(activeSurfModuleSpot({ spotId: '__todays_best__', spot: "Today's Best", geo: { lat: 0, lon: 0 } }), null)
  assert.equal(matchActiveSurflineSpot({ spotId: 'sele', spot: 'Sele', geo: { lat: 58.816, lon: 5.542 } }, [candidate]), null)
})

test('rejects distant and ambiguous matches', () => {
  assert.equal(matchActiveSurflineSpot(bore, [{ ...candidate, latitude: 40, longitude: -70 }]), null)
  assert.equal(matchActiveSurflineSpot(bore, [candidate, { ...candidate, spotId: '1123456789abcdef01234567' }]), null)
})

test('normalizes Norwegian spot names', () => {
  assert.ok(matchActiveSurflineSpot({ spotId: 'hellesto', spot: 'Hellestø', geo: { lat: 58.964, lon: 5.605 } }, [{ ...candidate, label: 'Hellesto', latitude: 58.964, longitude: 5.605 }]))
})

test('unresolved virtual spot never triggers provider fetch', async () => {
  assert.equal(await fetchSurflineForActiveModuleSpot({ spotId: '__todays_best__' }), null)
})

test('provider rating series normalizes only known categories, UTC seconds and unambiguous hours', () => {
  const rows = [
    { timestamp: 1800000000, rating: { key: 'FAIR_TO_GOOD', value: 99 } },
    { timestamp: 1800003600, rating: { key: 'EPIC' } },
    { timestamp: 1800003600, rating: { key: 'POOR' } },
    { timestamp: 1800007200, rating: { key: 'UNKNOWN' } },
    { timestamp: 1800010800000, rating: { key: 'FAIR' } },
    { timestamp: 1800014400, rating: { key: 'FLAT' } },
  ]
  assert.deepEqual([...parseSurflineRatingSeries({ data: { rating: rows } })], [[1800000000000, 4.5], [1800014400000, 1]])
})
