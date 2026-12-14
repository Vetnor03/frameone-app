import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
register('./typescript-test-loader.mjs', import.meta.url)
const { fitMeldingaResidual, meldingaEnhancedRating } = await import('../app/lib/surf/meldingaCalibration.ts')
const now = new Date('2026-12-14T12:00:00Z')
const base = {connected:true,baseline:3,personalMatch:false,spotId:'hellesto',cohort:'similar-exposure',modelVersion:'v1',now}
const direct = {pair:{condition:'green',size:1},current:true,mapping:{version:'synthetic-fixture',approved:true,ratings:{'green:1':5}}}
const samples = Array.from({length:10},(_,i)=>({spotId:'bore',day:`2026-12-${String(i+1).padStart(2,'0')}`,cohort:base.cohort,baseline:3,target:4}))
const fit = (rows=samples) => fitMeldingaResidual({samples:rows,sourceSpotId:'bore',cohort:base.cohort,validationStartDay:'2026-12-08'})
test('disconnected, personal match and unavailable data keep baseline exactly',()=>{
  for (const args of [{...base,connected:false,direct},{...base,personalMatch:true,direct},base,{...base,direct:{...direct,current:false}},{...base,direct:{...direct,mapping:{...direct.mapping,approved:false}}}]) {
    assert.deepEqual(meldingaEnhancedRating(args),{rating:3,adjustment:0,source:'baseline'})
  }
})
test('direct correction is bounded and uses explicit condition + size mapping',()=>{
  assert.deepEqual(meldingaEnhancedRating({...base,direct}),{rating:3.5,adjustment:0.5,source:'meldinga_direct'})
  assert.equal(meldingaEnhancedRating({...base,direct:{...direct,pair:{condition:'green',size:2}}}).rating,3)
})
test('Bore fit uses independent days and rejects poor held-out outcomes',()=>{
  const candidate = fit()
  assert.equal(candidate.trainingDays,7)
  assert.equal(candidate.validationDays,3)
  assert.equal(candidate.valid,true)
  assert.equal(candidate.correction,0.35)
  assert.equal(fit(Array(100).fill(samples[0])),null)
  assert.equal(fit(samples.map((s,i)=>i>=7?{...s,target:2}:s)).valid,false)
})
test('transfer requires matching cohort, explicitly approved spot, version and freshness',()=>{
  const transfer={candidate:fit(),approvedSpotIds:['hellesto'],modelVersion:'v1',expiresAt:'2026-12-15T00:00:00Z'}
  assert.equal(meldingaEnhancedRating({...base,transfer}).source,'meldinga_transfer')
  for (const args of [{...base,spotId:'unknown',transfer},{...base,cohort:'different',transfer},{...base,modelVersion:'v2',transfer},{...base,transfer:{...transfer,expiresAt:'2026-12-13T00:00:00Z'}},{...base,connected:false,transfer},{...base,direct:{...direct,current:false},transfer}]) {
    assert.equal(meldingaEnhancedRating(args).rating,3)
  }
})
