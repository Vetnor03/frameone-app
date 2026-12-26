import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {buildDemoInkPlane} from '../../../app/lib/externalImage/inkPlane.mjs'
import {SHAPES} from '../../plugin-renderer/lib/policy.mjs'
import {runReviewedBatch,summarizeBatch,summarizeSlot} from '../lib/batch.mjs'
const inputs=SHAPES.map(shape=>({...shape,version:1,recipeId:'sample',sourceRevision:'f'.repeat(40),
  strategy:'static',theme:'light',expectedText:['Example'],markup:'<p>Example</p>'}))
function result(job){
  return {...job,status:'lab_pass',publishable:false,diagnostics:{clippedTextNodes:0,expectedTextMatched:true},
    rmi1:Buffer.from(buildDemoInkPlane(job.width,job.height,'light',0)).toString('base64')}
}
test('fresh guest per job, bounded parallelism, stable order and no raw content',async()=>{
  let live=0,peak=0,total=0
  const report=await runReviewedBatch(inputs,{snapshotId:'snap_test_only',createSandbox:async()=>{
    let job
    peak=Math.max(peak,++live)
    total++
    return {async writeFiles(files){job=JSON.parse(files[0].content)},
      async runCommand(){return {exitCode:0}},
      async readFile(){return Readable.from([JSON.stringify(result(job))])},
      async stop(){live--}}
  }})
  assert.deepEqual([total,peak,live,report.allFour],[4,2,0,1])
  assert.deepEqual(report.rows.map(r=>r.variant),inputs.map(j=>j.variant))
  assert.doesNotMatch(JSON.stringify(report),/Example|rmi1|previewPng/)
})
test('incomplete sets, missing text checks, mixed revisions and corrupt packets cannot qualify',()=>{
  const rows=inputs.map(j=>summarizeSlot(j,result(j)))
  assert.equal(summarizeBatch(rows.slice(1)).allFour,0)
  assert.equal(summarizeBatch([{...rows[0],sourceRevision:'a'.repeat(40)},...rows.slice(1)]).allFour,0)
  assert.equal(summarizeSlot({...inputs[0],expectedText:[]},result(inputs[0])).status,'review')
  assert.equal(summarizeSlot(inputs[0],{...result(inputs[0]),rmi1:'bad'}).status,'blocked')
  assert.throws(()=>summarizeBatch([...rows,...rows]))
})
test('invalid batches allocate no guests',async()=>{
  let calls=0
  const config={createSandbox(){calls++},snapshotId:'snap_test_only'}
  for(const jobs of [[],[...inputs,inputs[0]],[...inputs,{}],Array(33).fill(inputs[0])])
    await assert.rejects(runReviewedBatch(jobs,config))
  await assert.rejects(runReviewedBatch(inputs,config,5))
  assert.equal(calls,0)
})
test('visible non-finite result forces review even with valid packet and matched text',()=>{
  const data=result(inputs[0])
  data.diagnostics.invalidNumber=true
  const row=summarizeSlot(inputs[0],data)
  assert.equal(row.status,'review')
  assert.equal(row.diagnostics.invalidNumber,true)
})
