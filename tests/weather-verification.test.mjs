import assert from 'node:assert/strict'
import test from 'node:test'
import { appendForecastSnapshot, parseFrostObservations, mergeWeatherObservations, scoreWeatherHistory } from '../app/lib/server/weatherVerification.ts'
const H = 3600000
const at = Date.parse('2026-12-14T12:00:00Z')
const iso = t => new Date(t).toISOString()
const pair = time => ({ time: iso(time), temperature: { openMeteo: 4, metNorway: 2 }, wind: null })

test('captures future targets only; dedupes slots and rejects stale inputs', () => {
  const s = { sampledAt: iso(at), baselineFetchedAt: iso(at-H), metUpdatedAt: iso(at-H), pairs: [pair(at-H),pair(at+H),pair(at+49*H)] }
  const h = appendForecastSnapshot([],s,at)
  assert.equal(h.length,1)
  assert.deepEqual(h[0].pairs,[pair(at+H)])
  assert.equal(appendForecastSnapshot(h,s,at).length,1)
  assert.deepEqual(appendForecastSnapshot([], {...s,baselineFetchedAt:iso(at-5*H)},at),[])
  assert.deepEqual(appendForecastSnapshot([], {...s,metUpdatedAt:null},at),[])
})
test('Frost observations must be primary, hourly, exact and quality controlled', () => {
  const good = {elementId:'air_temperature',value:2,qualityCode:0,timeResolution:'PT1H',timeOffset:'PT0H',unit:'degC'}
  const row = {sourceId:'SN123:0',referenceTime:iso(at),observations:[good,{...good,elementId:'wind_speed',unit:'m/s',qualityCode:3}]}
  assert.deepEqual(parseFrostObservations({data:[row]},'SN123:0'),[{time:iso(at),temperature:2,wind:null}])
  assert.deepEqual(parseFrostObservations({data:[row,{...row,observations:[{...good,value:3}]}]},'SN123:0'),[])
  assert.deepEqual(parseFrostObservations({data:[row]},'SN999:0'),[])
  assert.equal(mergeWeatherObservations([],parseFrostObservations({data:[row]},'SN123:0'),at+H).length,1)
})
test('scores only distinct matched targets and gates candidates on holdout coverage', () => {
  const history=[], observations=[]
  for(let day=0;day<10;day++) for(let hour=0;hour<8;hour++){
    const t=at+(day*24+hour)*H
    history.push({sampledAt:iso(t-H),baselineFetchedAt:iso(t-2*H),metUpdatedAt:iso(t-2*H),pairs:[pair(t)]})
    observations.push({time:iso(t),temperature:2,wind:null})
  }
  const r=scoreWeatherHistory([...history,...history],observations)[0]
  assert.equal(r.count,80); assert.equal(r.openMeteoMAE,2); assert.equal(r.metNorwayMAE,0); assert.equal(r.candidate,'met-norway')
  assert.equal(scoreWeatherHistory(history.slice(0,10),observations)[0].candidate,null)
  assert.equal(scoreWeatherHistory(history,[])[0].count,0)
})


// Verify that location-specific approval never accidentally imports wind from
// a temperature-only reference station or falls back to an unrelated site.
const { register } = await import('node:module')
register('./typescript-test-loader.mjs', import.meta.url)
const { configuredFrostLocation, fetchFrostObservations } = await import('../app/lib/server/frostWeatherObservations.ts')
test('Frost location supports approved parameter-specific and legacy mappings', () => {
  const previous = process.env.FROST_STATIONS_JSON
  try {
    process.env.FROST_STATIONS_JSON = JSON.stringify({
      '58.970,5.733': {station:'SN44640:0',elements:['air_temperature']},
      '59.000,5.000': 'SN123:0',
      '60.000,5.000': {station:'SN123:0',elements:['bad']},
    })
    assert.deepEqual(configuredFrostLocation(58.97005,5.73332),{station:'SN44640:0',elements:['air_temperature']})
    assert.deepEqual(configuredFrostLocation(59,5),{station:'SN123:0',elements:['air_temperature','wind_speed']})
    assert.equal(configuredFrostLocation(60,5),null)
    assert.equal(configuredFrostLocation(58,5),null)
  } finally {
    if (previous === undefined) delete process.env.FROST_STATIONS_JSON
    else process.env.FROST_STATIONS_JSON = previous
  }
})
test('Frost request backfills observations, enforces approved elements and rejects unknown stations', async t => {
  const previous = process.env.FROST_CLIENT_ID
  try {
    process.env.FROST_CLIENT_ID = 'test-credential'
    const good = {value:2,qualityCode:0,timeResolution:'PT1H',timeOffset:'PT0H'}
    const stub = t.mock.method(globalThis,'fetch',async url => {
      assert.equal(url.searchParams.get('sources'),'SN44640:0')
      assert.equal(url.searchParams.get('elements'),'air_temperature')
      assert.equal(url.searchParams.get('referencetime'),iso(at-7*24*H)+'/'+iso(at))
      return Response.json({data:[{sourceId:'SN44640:0',referenceTime:iso(at-H),observations:[
        {...good,elementId:'air_temperature',unit:'degC'},
        {...good,elementId:'wind_speed',unit:'m/s'},
      ]}]})
    })
    assert.deepEqual(await fetchFrostObservations('SN44640:0',at,['air_temperature'],true),[{time:iso(at-H),temperature:2,wind:null}])
    assert.equal(await fetchFrostObservations('unknown',at),null)
    assert.equal(stub.mock.callCount(),1)
  } finally {
    if (previous === undefined) delete process.env.FROST_CLIENT_ID
    else process.env.FROST_CLIENT_ID = previous
  }
})
