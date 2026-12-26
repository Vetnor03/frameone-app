import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { inflateSync } from 'node:zlib'
import { buildDemoInkPlane } from '../../../app/lib/externalImage/inkPlane.mjs'
import { validateJob } from '../../plugin-renderer/lib/policy.mjs'
import { runIsolatedJob, VM_TIMEOUT_MS } from '../lib/controller.mjs'
import { validateWorkerResult } from '../lib/result.mjs'

const raw={version:1,recipeId:'demo',sourceRevision:'1'.repeat(40),strategy:'static',variant:'quadrant',columns:2,rows:2,theme:'light',markup:'<p>Example input</p>'}
const job=validateJob(raw)
const packet=Buffer.from(buildDemoInkPlane(392,232,'light',0))
const payload={recipeId:raw.recipeId,sourceRevision:raw.sourceRevision,variant:raw.variant,width:392,height:232,theme:'light',
  status:'lab_pass',publishable:false,diagnostics:{clippedTextNodes:0,expectedTextMatched:true},
  rmi1:packet.toString('base64'),previewPng:'Untrusted preview bytes are intentionally ignored'}
const config={snapshotId:'snap_test_immutable',credentials:{token:'host-only-token',teamId:'team_test',projectId:'prj_test',env:{SUPABASE_SERVICE_ROLE_KEY:'never-forward'}}}
function simulator({result=payload,exitCode=0,writeError=false,stopError=false,oversized=false}={}) {
  const calls=[]
  const vm={
    async writeFiles(files){calls.push(['write',files]);if(writeError)throw Error('write failed')},
    async runCommand(cmd){calls.push(['run',cmd]);return {exitCode}},
    async readFile(file){calls.push(['read',file]);return Readable.from([oversized?Buffer.alloc(600*1024):Buffer.from(JSON.stringify(result))])},
    async stop(){calls.push(['stop']);if(stopError)throw Error('stop failed')},
  }
  return {calls,createSandbox:async options=>{calls.push(['create',options]);return vm}}
}
test('one immutable-snapshot guest is isolated, nonpersistent, no ports, short lived, with no guest credentials',async()=>{
  const sim=simulator()
  const result=await runIsolatedJob(raw,{...config,createSandbox:sim.createSandbox})
  assert.equal(result.status,'lab_pass')
  assert.equal(result.publishable,false)
  const options=sim.calls[0][1]
  assert.deepEqual(options.source,{type:'snapshot',snapshotId:config.snapshotId})
  assert.deepEqual(options.resources,{vcpus:1})
  assert.equal(options.networkPolicy,'deny-all')
  assert.equal(options.timeout,VM_TIMEOUT_MS)
  assert.equal(options.persistent,false)
  assert.deepEqual(options.ports,[])
  assert.equal(options.env,undefined)
  assert.equal(options.mounts,undefined)
  assert.equal(options.token,'host-only-token')
  const upload=sim.calls[1][1][0]
  assert.equal(upload.path,'/vercel/sandbox/job.json')
  assert.equal(upload.mode,0o600)
  assert.deepEqual(JSON.parse(upload.content.toString()),raw)
  assert.equal(JSON.stringify(sim.calls[2]).includes('Example input'),false)
  assert.deepEqual(sim.calls.at(-1),['stop'])
})
test('the guest PNG is ignored; trusted host creates a valid 1-bit native PNG from exact ink',()=>{
  const r=validateWorkerResult(payload,job)
  const png=Buffer.from(r.previewPng,'base64')
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16),392)
  assert.equal(png.readUInt32BE(20),232)
  assert.equal(png[24],1)
  const chunks=[]
  for(let offset=8;offset<png.length;) {
    const len=png.readUInt32BE(offset)
    if(png.subarray(offset+4,offset+8).toString()==='IDAT')chunks.push(png.subarray(offset+8,offset+8+len))
    offset+=12+len
  }
  const pixels=inflateSync(Buffer.concat(chunks))
  const stride=49
  assert.equal(pixels.length,(stride+1)*232)
  for(let y=0;y<232;y++) {
    assert.equal(pixels[y*(stride+1)],0)
    for(let x=0;x<stride;x++)assert.equal(pixels[y*(stride+1)+1+x],packet[16+y*stride+x]^255)
  }
  assert.equal(r.rmi1,payload.rmi1)
})
test('fails closed on mismatched geometry, revision, bad CRC or attempted publication',()=>{
  for(const changed of [{width:800},{sourceRevision:'2'.repeat(40)},{publishable:true},{rmi1:Buffer.from(packet.map((v,i)=>i===50?v^1:v)).toString('base64')}]) {
    assert.equal(validateWorkerResult({...payload,...changed},job).reason,'invalid_worker_result')
  }
})
test('lab pass with clipped text is downgraded to review; no arbitrary worker logs returned',()=>{
  const r=validateWorkerResult({...payload,diagnostics:{clippedTextNodes:1,expectedTextMatched:true}},job)
  assert.equal(r.status,'review')
  assert.deepEqual(validateWorkerResult({status:'blocked',publishable:false,reason:'untrusted raw output'},job),{status:'blocked',reason:'worker_blocked',publishable:false})
})
test('failed jobs, invalid results and upload failures always stop the VM',async()=>{
  for(const options of [{exitCode:1},{oversized:true},{writeError:true},{result:{status:'unknown'}}]) {
    const sim=simulator(options)
    const result=await runIsolatedJob(raw,{...config,createSandbox:sim.createSandbox})
    assert.equal(result.status,'blocked')
    assert.deepEqual(sim.calls.at(-1),['stop'])
  }
})
test('cleanup failure never returns a successful job; remote timeout remains bounded',async()=>{
  const sim=simulator({stopError:true})
  assert.equal((await runIsolatedJob(raw,{...config,createSandbox:sim.createSandbox})).reason,'sandbox_cleanup_failed')
})
test('invalid job or missing trusted snapshot does not start a VM',async()=>{
  const sim=simulator()
  assert.equal((await runIsolatedJob({...raw,variant:'full'},{...config,createSandbox:sim.createSandbox})).status,'blocked')
  assert.equal((await runIsolatedJob(raw,{...config,snapshotId:'',createSandbox:sim.createSandbox})).reason,'worker_not_configured')
  assert.equal(sim.calls.length,0)
})

test('operator zone for local dates is allowlisted and never selected by the recipe',async()=>{
  const sim=simulator()
  const opts={...config,createSandbox:sim.createSandbox}
  await runIsolatedJob({...raw,timeZone:'Europe/Berlin'},{...opts,timeZone:'Europe/Vienna'})
  assert.deepEqual(sim.calls[2][1].env,{TZ:'Europe/Vienna'})
  const count=sim.calls.length
  assert.equal((await runIsolatedJob(raw,{...opts,timeZone:'other'})).status,'blocked')
  assert.equal(sim.calls.length,count)
})
