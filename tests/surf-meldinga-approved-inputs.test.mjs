import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
register('./typescript-test-loader.mjs', import.meta.url)
const { APPROVED_MELDINGA_INPUTS, activeInputApprovals, applyApprovedMeldingaInputs }=await import('../app/lib/surf/meldingaApprovedInputs.ts')
const now=new Date('2026-12-14T14:15:00Z')
const series={mt:['2026-12-14T14:00','2026-12-14T15:00'],wt:['2026-12-14T14:00','2026-12-14T15:00'],
  pH:[2,2],pP:[8,8],pD:[270,270],sH:[1,1],sP:[8,8],sD:[358,358],windS:[6,6],windD:[358,358],
  marine_source:'live',weather_source:'live',wind_unavailable:false,forecastPoint:{requestLat:58.779,requestLon:5.509}}
const approval={approved:true,evidenceId:'synthetic-fixture',approvalVersion:'test',modelVersion:'v1',sourceCohort:'bore:secondary_swell_wave:0:medium',
  targetSpotId:'bore',targetCohort:'bore:secondary_swell_wave:0:medium',targetLat:58.779,targetLon:5.509,
  metric:'height',correction:1.1,trainingDays:7,validationDays:3,baselineMae:1,candidateMae:0.8,
  validFrom:'2026-12-14T00:00:00Z',expiresAt:'2026-12-15T00:00:00Z',maxLeadHours:0}
const args={connected:true,spotId:'bore',hasPersonalExperiences:false,modelVersion:'v1',now,approvals:[approval]}
test('production approval list empty; disconnected and all fail-closed cases return identical series',()=>{
  assert.equal(APPROVED_MELDINGA_INPUTS.length,0)
  for(const a of [{...args,connected:false},{...args,hasPersonalExperiences:true},{...args,spotId:'hellesto'},{...args,modelVersion:'v2'},{...args,approvals:[]},{...args,approvals:[{...approval,approved:false}]},{...args,approvals:[{...approval,expiresAt:'2026-12-14T12:00:00Z'}]},{...args,approvals:[{...approval,correction:2}]},{...args,approvals:[{...approval,candidateMae:0.99}]}])assert.equal(applyApprovedMeldingaInputs(series,a),series)
  const stale={...series,weather_source:'stale_cache'}
  assert.equal(applyApprovedMeldingaInputs(stale,args),stale)
})
test('corrects only approved component and lead hour, never mutates raw series or combined wave',()=>{
  const corrected=applyApprovedMeldingaInputs(series,args)
  assert.deepEqual(corrected.sH,[1.1,1])
  assert.deepEqual(series.sH,[1,1])
  assert.equal(corrected.pH,series.pH)
  assert.equal(corrected.pP,series.pP)
  assert.equal(corrected.pD,series.pD)
  assert.equal(applyApprovedMeldingaInputs(series,{...args,approvals:[approval,approval]}),series)
})
test('independent wind and circular direction corrections are gated by explicitly approved cohort and horizon',()=>{
  const wind={...approval,sourceCohort:'bore:wind:0:moderate',targetCohort:'bore:wind:0:moderate',metric:'wind_direction',correction:4,maxLeadHours:1}
  const corrected=applyApprovedMeldingaInputs(series,{...args,approvals:[wind]})
  assert.deepEqual(corrected.windD,[2,2])
  assert.deepEqual(series.windD,[358,358])
  assert.equal(activeInputApprovals([{...wind,trainingDays:6}],args.modelVersion,now).length,0)
  const wrong={...series,forecastPoint:{requestLat:58.8,requestLon:5.509}}
  assert.equal(applyApprovedMeldingaInputs(wrong,{...args,approvals:[wind]}),wrong)
})
