// Host only. The caller supplies reviewed jobs from planCandidateBatch,
// never a catalog of URLs or user requests. Each slot gets a fresh VM.
import {createHash} from 'node:crypto'
import {SHAPES,validateJob,MAX_JOB_BYTES} from '../../plugin-renderer/lib/policy.mjs'
import {runIsolatedJob} from './controller.mjs'
import {validateWorkerResult} from './result.mjs'

export function summarizeSlot(input, result) {
  const job=validateJob(input)
  const checked=validateWorkerResult(result,job)
  return summarizeVerified(job,checked)
}

function summarizeVerified(job,checked){
  const {recipeId,sourceRevision,shape:{variant}}=job
  const base={recipeId,sourceRevision,variant,publishable:false}
  if(checked.status==='blocked')return {...base,status:'blocked',reason:checked.reason}
  const packet=Buffer.from(checked.rmi1,'base64')
  const asserted=job.expected.some(t=>t.trim())
  return {...base,status:asserted?checked.status:'review',
    diagnostics:checked.diagnostics,hasTextCheck:asserted,packetBytes:packet.length,
    packetSha256:createHash('sha256').update(packet).digest('hex')}
}

export function summarizeBatch(rows) {
  const groups=new Map()
  for(const row of rows){
    const key=row.recipeId+'@'+row.sourceRevision
    if(!groups.has(key)) groups.set(key,new Map())
    const slots=groups.get(key)
    if(slots.has(row.variant)||!SHAPES.some(s=>s.variant===row.variant))throw Error('invalid_slot')
    slots.set(row.variant,row.status)
  }
  const counts={lab_pass:0,review:0,blocked:0}
  for(const row of rows){
    if(!Object.hasOwn(counts,row.status))throw Error('invalid_status')
    counts[row.status]++
  }
  const allFour=[...groups.values()].filter(slots=>SHAPES.every(s=>slots.get(s.variant)==='lab_pass')).length
  return {publishable:false,attemptedRecipes:groups.size,allFour,counts,rows}
}

export async function runReviewedBatch(inputs,options,concurrency=2){
  if(!Array.isArray(inputs)||!inputs.length||inputs.length>32||
     !Number.isInteger(concurrency)||concurrency<1||concurrency>4)throw Error('batch_limit')
  const seen=new Set()
  // Validate the complete batch before allocating any resources.
  const jobs=inputs.map(input=>{
    const json=JSON.stringify(input)
    if(typeof json!=='string'||Buffer.byteLength(json)>MAX_JOB_BYTES)throw Error('invalid_job')
    const copy=JSON.parse(json)
    const {recipeId,sourceRevision,shape}=validateJob(copy)
    const key=[recipeId,sourceRevision,shape.variant].join(':')
    if(seen.has(key))throw Error('duplicate_job')
    seen.add(key)
    return copy
  })
  let cursor=0
  const rows=[]
  async function worker(){
    while(cursor<jobs.length){
      const index=cursor++
      const job=jobs[index]
      const result=await runIsolatedJob(job,options)
      rows[index]=summarizeVerified(validateJob(job),result)
    }
  }
  await Promise.all(Array.from({length:Math.min(jobs.length,concurrency)},worker))
  return summarizeBatch(rows)
}
