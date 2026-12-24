// Restricted acquisition VM only: no secrets, no checkout, no repo code,
// no endpoint calls. Reacquire exact previously pinned Git commit and license.
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {validPinnedCandidate,pending} from './polling-contract-inventory.mjs'
const exec=promisify(execFile)
const env={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_ASKPASS:'/bin/false',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',
  GIT_CONFIG_COUNT:'3',GIT_CONFIG_KEY_0:'credential.helper',GIT_CONFIG_VALUE_0:'',
  GIT_CONFIG_KEY_1:'protocol.file.allow',GIT_CONFIG_VALUE_1:'never',GIT_CONFIG_KEY_2:'protocol.ext.allow',GIT_CONFIG_VALUE_2:'never'}
const script=fileURLToPath(new URL('./polling-contract-inventory.mjs',import.meta.url))
const run=(cmd,args,timeout,maxBuffer=65536)=>exec(cmd,args,{timeout,maxBuffer,env})
export async function acquirePollingContracts(rows,{deadlineMs=150000,onProgress=()=>{}}={}){
  if(!Array.isArray(rows)||rows.length>100||rows.some(r=>!validPinnedCandidate(r))||new Set(rows.map(r=>r.recipeId)).size!==rows.length||!Number.isSafeInteger(deadlineMs)||deadlineMs<1000||deadlineMs>240000)throw Error('invalid pinned candidates')
  const groups=new Map(),results=[]
  for(const row of rows){const k=row.repository.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(row)}
  const queue=[...groups.values()],root=await fs.mkdtemp(path.join(os.tmpdir(),'remind-contract-scan-')),deadline=Date.now()+deadlineMs
  let index=0,completed=0
  try{
    async function worker(){
      while(index<queue.length){
        const n=index++,group=queue[n],checkout=path.join(root,String(n))
        if(Date.now()>deadline-18000){results.push(...group.map(r=>pending(r,'batch_deadline')));continue}
        try{
          await run('git',['-c','core.hooksPath=/dev/null','clone','--quiet','--no-checkout','--depth','1','--filter=blob:none','--no-tags','--template=','--',group[0].repository,checkout],15000)
          const ready=[],failed=[]
          for(const row of group){
            try{
              try{await run('git',['-C',checkout,'cat-file','-e',row.revision+'^{commit}'],5000)}
              catch{await run('git',['-C',checkout,'-c','core.hooksPath=/dev/null','fetch','--quiet','--depth','1','--filter=blob:none','--no-tags','origin',row.revision],12000)}
              ready.push(row)
            }catch{failed.push(pending(row,'revision_unavailable'))}
          }
          const pack=await run('git',['-C',checkout,'count-objects','-v'],3000)
          if(Number(pack.stdout.match(/^size-pack:\s*(\d+)/m)?.[1]??0)>32768)throw Error('source_size_limit')
          let scanned=[]
          if(ready.length){
            const response=await run(process.execPath,[script,JSON.stringify(ready),checkout],Math.max(1000,Math.min(30000,deadline-Date.now())),512*1024)
            scanned=JSON.parse(response.stdout)
            if(!Array.isArray(scanned)||scanned.length!==ready.length||scanned.some((r,i)=>r.recipeId!==ready[i].recipeId||r.publishable!==false||r.rightsReviewed!==false))throw Error('invalid result')
          }
          results.push(...scanned,...failed)
        }catch(error){results.push(...group.map(r=>pending(r,error.message==='source_size_limit'?'source_size_limit':error.killed?'source_timeout':'acquisition_failed')))}
        finally{await fs.rm(checkout,{force:true,recursive:true});if(++completed%5===0)onProgress({completed,totalRepositories:queue.length,records:results.length})}
      }
    }
    await Promise.all(Array.from({length:4},worker))
    return results.sort((a,b)=>a.recipeId.localeCompare(b.recipeId))
  }finally{await fs.rm(root,{force:true,recursive:true})}
}
if(process.argv[1]?.endsWith('/acquire-polling-contracts.mjs')){
  try{
    if(process.argv.length!==4||(await fs.stat(process.argv[2])).size>2*1024*1024)throw Error('invalid input')
    const rows=JSON.parse(await fs.readFile(process.argv[2],'utf8')),results=await acquirePollingContracts(rows,{onProgress:r=>console.log(JSON.stringify(r))})
    await fs.writeFile(process.argv[3],JSON.stringify(results,null,2),{mode:0o600})
    const counts={};for(const r of results)counts[r.status]=(counts[r.status]??0)+1
    console.log(JSON.stringify({complete:true,total:results.length,counts}))
  }catch{console.error('Contract scan failed');process.exitCode=1}
}
