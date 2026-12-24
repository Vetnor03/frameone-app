// Operator-only host-side command; not a public app route. Receives a single
// reviewed job on stdin. Credentials are only used by the SDK on this host.
import { Sandbox } from '@vercel/sandbox'
import { MAX_JOB_BYTES } from '../plugin-renderer/lib/policy.mjs'
import { runIsolatedJob } from './lib/controller.mjs'
try {
  const chunks=[]
  let size=0
  for await(const part of process.stdin) {
    size+=part.length
    if(size>MAX_JOB_BYTES) throw Error('job_limit')
    chunks.push(part)
  }
  const job=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const credentials={token:process.env.VERCEL_TOKEN,teamId:process.env.VERCEL_TEAM_ID,projectId:process.env.VERCEL_PROJECT_ID}
  const result=await runIsolatedJob(job,{createSandbox:options=>Sandbox.create(options),snapshotId:process.env.PLUGIN_RENDER_SNAPSHOT_ID,credentials})
  process.stdout.write(JSON.stringify(result)+'\n')
} catch { process.stdout.write(JSON.stringify({status:'blocked',reason:'invalid_job',publishable:false})+'\n') }
