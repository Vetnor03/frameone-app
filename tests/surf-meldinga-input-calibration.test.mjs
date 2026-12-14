import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
register('./typescript-test-loader.mjs', import.meta.url)
const {collectInputSamples,fitInputCandidates}=await import('../app/lib/surf/meldingaInputCalibration.ts')
const now=new Date('2026-12-14T14:00:00Z')
const version='deterministic-v1'
function row(day,h=12,opts={}){
  const date='2026-12-'+String(day).padStart(2,'0')
  const hour=date+'T'+String(h).padStart(2,'0')+':00:00.000Z'
  return {spot_id:'bore',forecast_date:date,fetched_at:hour,model_version:version,comparison_status:'matched',
    comparison:{valid_time:hour,model_version:version,diagnostic_version:'partition-v1',native_marine_source:'live',native_weather_source:'live',
      native_inputs:{wind_speed_ms:6,wind_direction_deg:358},
      reference_row:{windSpeedMs:7,windDirectionFromDeg:2},
      wave_partition_comparison:{status:'diagnostic_only',primary:{status:'candidate',reference:{heightM:1.2,periodS:8.8,directionFromDeg:2},
      match:{name:'swell_wave',native:{heightM:1,periodS:8,directionFromDeg:358}}},secondary:{status:'reference_unusable'}},...opts}}
}
test('fits bounded ratios and circular direction corrections on held-out days, never approves',()=>{
  const data=Array.from({length:10},(_,i)=>[row(i+1,12),row(i+1,13)]).flat()
  const result=fitInputCandidates(data,version,now)
  assert.equal(result.uniqueHours,20)
  assert.equal(result.candidates.length,5)
  assert.ok(result.candidates.every(c=>c.status==='reference_agreement_improved'&&!c.approved&&c.trainingDays===7&&c.validationDays===3))
  const height=result.candidates.find(c=>c.metric==='height')
  assert.ok(height.correction>1 && height.correction<=1.15)
  assert.equal(result.candidates.find(c=>c.metric==='wave_direction').correction,2)
  assert.equal(result.approved,false)
})
test('duplicate polls and incomplete current day cannot satisfy sample requirements',()=>{
  const first=row(1)
  const data=[...Array(100).fill(first),row(14,12),row(14,13)]
  assert.equal(collectInputSamples(data,version,now).length,5)
  assert.ok(fitInputCandidates(data,version,now).candidates.every(c=>c.status==='insufficient_data'))
})
test('rejects stale or mismatched version, ambiguous/double matched wave; keeps independent wind',()=>{
  const original=row(1)
  assert.equal(collectInputSamples([{...original,model_version:'old'},row(2,12,{native_marine_source:'stale_cache'})],version,now).length,0)
  const diagnostic=original.comparison.wave_partition_comparison
  const ambiguous=row(2,12,{wave_partition_comparison:{...diagnostic,primary:{status:'ambiguous'}}})
  const double=row(3,12,{wave_partition_comparison:{...diagnostic,secondary:diagnostic.primary}})
  assert.deepEqual(collectInputSamples([ambiguous,double],version,now).map(s=>s.metric),['wind_speed','wind_direction','wind_speed','wind_direction'])
})
test('rejects corrections that do not improve held-out days',()=>{
  const data=Array.from({length:10},(_,i)=>[12,13].map(h=>row(i+1,h,i>=7?{reference_row:{windSpeedMs:5,windDirectionFromDeg:354}}:{}))).flat()
  assert.equal(fitInputCandidates(data,version,now).candidates.find(c=>c.metric==='wind_speed').status,'rejected')
})
