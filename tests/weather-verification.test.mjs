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
