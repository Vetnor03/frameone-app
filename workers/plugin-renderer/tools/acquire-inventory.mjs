// Controlled *source acquisition* stage; never run in the render guest or
// production server. Only canonical public GitHub HTTPS, no checkout, hooks,
// submodules, arbitrary archive URLs, credentials, code execution or assets.
// The provider VM also denies all other egress. Results remain non-publishable.
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
const exec=promisify(execFile)
const MAX_CANDIDATES=200
const REPO=/^https:\/\/github\.com\/[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i
const KEY=/^[a-z0-9][a-z0-9_.-]{0,199}$/i
const strategyEnv={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_ASKPASS:'/bin/false',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',
  GIT_CONFIG_COUNT:'3',GIT_CONFIG_KEY_0:'credential.helper',GIT_CONFIG_VALUE_0:'',
  GIT_CONFIG_KEY_1:'protocol.file.allow',GIT_CONFIG_VALUE_1:'never',
  GIT_CONFIG_KEY_2:'protocol.ext.allow',GIT_CONFIG_VALUE_2:'never'}
const inventoryScript=fileURLToPath(new URL('./source-inventory.mjs',import.meta.url))
function pending(candidate,reason){return {recipeId:candidate.key,repository:candidate.repository,status:'pending_source_review',reason,rightsReviewed:false,publishable:false}}
function valid(candidate){return candidate?.status==='candidate'&&typeof candidate.key==='string'&&KEY.test(candidate.key)&&
  typeof candidate.repository==='string'&&REPO.test(candidate.repository)&&!candidate.repository.endsWith('.git')&&!candidate.repository.endsWith('/.')&&!candidate.repository.endsWith('/..')}
function clean(candidate){
  return {
    key:candidate.key,status:'candidate',repository:candidate.repository,
    name:typeof candidate.name==='string'?candidate.name.slice(0,120):'',
    declaredLicense:candidate.declaredLicense,
    ...(typeof candidate.sourceHint==='string'&&candidate.sourceHint.length<=180?{sourceHint:candidate.sourceHint}:{}),
    ...(Number.isSafeInteger(candidate.upstreamRecipeId)&&candidate.upstreamRecipeId>0?{upstreamRecipeId:candidate.upstreamRecipeId}:{}),
  }
}

export async function acquireInventory(candidates,{concurrency=4,deadlineMs=300000,onProgress=()=>{}}={}) {
  if(!Array.isArray(candidates)||candidates.length>MAX_CANDIDATES)throw Error('invalid candidate file')
  if(!Number.isInteger(concurrency)||concurrency<1||concurrency>4||!Number.isInteger(deadlineMs)||deadlineMs<5000||deadlineMs>300000)throw Error('invalid execution budget')
  const groups=new Map(),results=[],seen=new Set()
  for(const raw of candidates) {
    if(!valid(raw)||seen.has(raw.key))throw Error('invalid or duplicate catalog candidate')
    seen.add(raw.key)
    const candidate=clean(raw)
    if(candidate.declaredLicense!=='MIT'){results.push(pending(candidate,'license_policy_pending'));continue}
    const key=candidate.repository.toLowerCase()
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(candidate)
  }
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'remind-recipe-acquisition-'))
  const queue=[...groups.values()]
  const deadline=Date.now()+deadlineMs
  let index=0,completed=0
  try {
    async function worker(){
      while(index<queue.length) {
        const n=index++
        const group=queue[n]
        if(Date.now()>deadline-15000){results.push(...group.map(c=>pending(c,'batch_deadline')));continue}
        const checkout=path.join(directory,String(n))
        try {
          await exec('git',['-c','core.hooksPath=/dev/null','clone','--quiet','--no-checkout','--depth','1','--filter=blob:none','--no-tags','--template=','--',group[0].repository,checkout],
            {timeout:15000,maxBuffer:64*1024,env:strategyEnv})
          const {stdout}=await exec('git',['-C',checkout,'count-objects','-v'],{timeout:3000,maxBuffer:4096,env:strategyEnv})
          const packKiB=Number(stdout.match(/^size-pack:\s*(\d+)/m)?.[1]??'0')
          if(packKiB>32768)throw Error('source_size_limit')
          const timeout=Math.max(1000,Math.min(25000,deadline-Date.now()))
          const read=await exec(process.execPath,[inventoryScript,JSON.stringify(group),checkout],{timeout,maxBuffer:512*1024,env:strategyEnv})
          const rows=JSON.parse(read.stdout)
          if(!Array.isArray(rows)||rows.length!==group.length||rows.some((r,i)=>r.recipeId!==group[i].key||r.publishable!==false))throw Error('invalid inspection')
          results.push(...rows)
        } catch(error) {
          const reason=error.message==='source_size_limit'?'source_size_limit':error.killed?'source_timeout':'source_acquisition_or_inspection_failed'
          results.push(...group.map(c=>pending(c,reason)))
        } finally {
          await fs.rm(checkout,{recursive:true,force:true})
          if(++completed%10===0)onProgress({completedRepositories:completed,totalRepositories:queue.length,records:results.length})
        }
      }
    }
    await Promise.all(Array.from({length:concurrency},worker))
    return results.sort((a,b)=>a.recipeId.localeCompare(b.recipeId))
  } finally {await fs.rm(directory,{recursive:true,force:true})}
}

if(process.argv[1]?.endsWith('/acquire-inventory.mjs')){
  try{
    if(process.argv.length!==4)throw Error('Usage: node tools/acquire-inventory.mjs candidates.json inventory.json')
    const stat=await fs.stat(process.argv[2])
    if(!stat.isFile()||stat.size>2*1024*1024)throw Error('invalid manifest')
    const candidates=JSON.parse(await fs.readFile(process.argv[2],'utf8'))
    const results=await acquireInventory(candidates,{onProgress:p=>console.log(JSON.stringify(p))})
    await fs.writeFile(process.argv[3],JSON.stringify(results,null,2),{mode:0o600})
    const counts={}
    for(const row of results)counts[row.status]=(counts[row.status]??0)+1
    console.log(JSON.stringify({complete:true,total:results.length,counts}))
  }catch{console.error('Inventory failed; examine bounded inputs and environment.');process.exitCode=1}
}
