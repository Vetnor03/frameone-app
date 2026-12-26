// Private operator input only. Pipe a reviewed JSON array on stdin.
import {Sandbox} from '@vercel/sandbox'
import {runReviewedBatch} from './lib/batch.mjs'
import {MAX_JOB_BYTES} from '../plugin-renderer/lib/policy.mjs'
try {
  let bytes=0
  const chunks=[]
  for await(const chunk of process.stdin){
    bytes+=chunk.length
    if(bytes>32*MAX_JOB_BYTES)throw Error('batch_limit')
    chunks.push(chunk)
  }
  const inputs=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const credentials={token:process.env.VERCEL_TOKEN,teamId:process.env.VERCEL_TEAM_ID,projectId:process.env.VERCEL_PROJECT_ID}
  const report=await runReviewedBatch(inputs,{credentials,timeZone:process.env.PLUGIN_RENDER_TIME_ZONE,snapshotId:process.env.PLUGIN_RENDER_SNAPSHOT_ID,
    createSandbox:options=>Sandbox.create(options)})
  console.log(JSON.stringify(report))
}catch{
  console.error('Batch failed. Check reviewed inputs and operator configuration.')
  process.exitCode=1
}
