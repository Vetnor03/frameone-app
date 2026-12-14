import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
register('./typescript-test-loader.mjs', import.meta.url)
const { extractPartitions,compareWaveComponents,signedDirectionDelta }=await import('../app/lib/surf/meldingaComponents.ts')
const t='2026-12-14T14:00:00Z'
const primary={name:'swell_wave',heightM:1.5,periodS:6,directionFromDeg:358}
const other={name:'wind_wave',heightM:1,periodS:5.8,directionFromDeg:180}
const ref={heightM:1.8,periodS:6.1,directionFromDeg:2}
test('matches a unique candidate across north, not the aggregate wave',()=>{
  const a=compareWaveComponents(ref,[primary,other])
  assert.equal(a.status,'candidate')
  assert.equal(a.match.name,'swell_wave')
  assert.equal(a.match.directionDelta,4)
  assert.equal(signedDirectionDelta(358,2),-4)
  assert.ok(Math.abs(a.match.heightRatio-1.2)<1e-9)
})
test('rejects ambiguous or incompatible partitions and missing values',()=>{
  assert.equal(compareWaveComponents(ref,[primary,{...primary,name:'secondary_swell_wave'}]).status,'ambiguous')
  assert.equal(compareWaveComponents(ref,[other]).status,'no_candidate')
  assert.equal(compareWaveComponents({...ref,periodS:null},[primary]).status,'reference_unusable')
})
test('extracts exact UTC hour and valid components only; never substitutes aggregate',()=>{
  const payload={utc_offset_seconds:0,hourly:{time:['2026-12-14T14:00','2026-12-14T15:00'],swell_wave_height:[1.5,2],swell_wave_period:[6,7],swell_wave_direction:[358,12],wave_height:[3,4],wind_wave_height:[1,2],wind_wave_period:[null,5],wind_wave_direction:[0,10]}}
  assert.deepEqual(extractPartitions(payload,t),[primary])
  assert.deepEqual(extractPartitions(payload,'2026-12-14T14:30:00Z'),[])
  assert.deepEqual(extractPartitions({...payload,utc_offset_seconds:3600},t),[])
})
