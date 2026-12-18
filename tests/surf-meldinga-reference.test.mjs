import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
register('./typescript-test-loader.mjs', import.meta.url)
const { parseMeldingaToday, MeldingaForecastDateError, osloDate, MELDINGA_POLL_SECONDS } = await import('../app/lib/surf/meldingaReference.ts')

// Reduced fixture transcribed from the owner's supplied 2026-12-13 Bore export.
const fetchedAt = new Date('2026-12-13T21:46:00Z')
const fixture = {
  schemaVersion:1,date:'2026-12-13',timezone:'Europe/Oslo',
  dayStart:'2026-12-13T00:00:00+01:00',dayEndExclusive:'2026-12-14T00:00:00+01:00',
  generatedAt:'2026-12-13T21:45:39.698652Z',spot:{id:'bore',hasSurfScore:true},
  rows:[
    {time:'2026-12-13T00:00:00+01:00',surfScoreSize:0,surfScoreConditions:'red',primarySwell:{heightM:1.28,periodS:4.72,directionFromDeg:154.4},waveEnergyKj:24,windSpeedMs:10.5,noaaRunAt:'2026-12-12T18:00:00Z'},
    {time:'2026-12-13T09:00:00+01:00',surfScoreSize:0.5,surfScoreConditions:'green',primarySwell:{heightM:2.05,periodS:7.65,directionFromDeg:161.8},waveEnergyKj:234,windSpeedMs:6.9},
    {time:'2026-12-13T18:00:00+01:00',surfScoreSize:1,surfScoreConditions:'orange',primarySwell:{heightM:0.97,periodS:8.92,directionFromDeg:252.3},waveEnergyKj:155}
  ]
}
test('preserves separate ordinal size and condition, missing secondary swell, native time and zero',()=>{
  const x=parseMeldingaToday(fixture,'bore',fetchedAt)
  assert.equal(MELDINGA_POLL_SECONDS,900)
  assert.deepEqual(x.rows.map(r=>[r.size,r.condition]),[[0,'red'],[0.5,'green'],[1,'orange']])
  assert.equal(x.rows[0].timeUtc,'2026-12-12T23:00:00.000Z')
  assert.equal(x.rows[0].secondarySwell,null)
  assert.equal(x.rows[0].primarySwell.heightM,1.28)
  assert.equal(x.rows[2].windSpeedMs,null)
})
test('rejects stale day at Oslo midnight, wrong spot and invalid schema',()=>{
  assert.equal(osloDate(new Date('2026-12-13T23:01:00Z')),'2026-12-14')
  assert.throws(()=>parseMeldingaToday(fixture,'bore',new Date('2026-12-13T23:01:00Z')),/date/)
  assert.throws(()=>parseMeldingaToday(fixture,'orre',fetchedAt),/spot/)
  assert.throws(()=>parseMeldingaToday({...fixture,schemaVersion:2},'bore',fetchedAt),/schema/)
})
test('unrated spots retain null, invalid scores and duplicate rows are rejected',()=>{
  const unrated={...fixture,spot:{id:'bore',hasSurfScore:false},rows:[{...fixture.rows[0],surfScoreSize:null,surfScoreConditions:null}]}
  assert.equal(parseMeldingaToday(unrated,'bore',fetchedAt).rows[0].size,null)
  assert.throws(()=>parseMeldingaToday({...fixture,rows:[{...fixture.rows[0],surfScoreSize:4}]},'bore',fetchedAt),/size/)
  assert.throws(()=>parseMeldingaToday({...fixture,rows:[fixture.rows[0],fixture.rows[0]]},'bore',fetchedAt),/Duplicate/)
})
test('accepts both native repeated local hours on DST fall-back',()=>{
  const dst={...fixture,date:'2026-10-25',dayStart:'2026-10-25T00:00:00+02:00',dayEndExclusive:'2026-10-26T00:00:00+01:00',generatedAt:'2026-10-25T10:00:00Z',rows:[{...fixture.rows[0],time:'2026-10-25T02:00:00+02:00'},{...fixture.rows[0],time:'2026-10-25T02:00:00+01:00'}]}
  const x=parseMeldingaToday(dst,'bore',new Date('2026-10-25T10:00:00Z'))
  assert.equal(x.rows.length,2)
  assert.notEqual(x.rows[0].timeUtc,x.rows[1].timeUtc)
})


test('an unchanged upstream day reports a typed date mismatch, never a valid current snapshot',()=>{
  assert.throws(()=>parseMeldingaToday(fixture,'bore',new Date('2026-12-15T11:00:00Z')), error =>
    error instanceof MeldingaForecastDateError &&
    error.expectedDate === '2026-12-15' && error.receivedDate === '2026-12-13')
  assert.throws(()=>parseMeldingaToday({...fixture,date:'bad provider value'},'bore',fetchedAt), error =>
    error instanceof MeldingaForecastDateError && error.receivedDate === null)
})
