import { MAX_JOB_BYTES, validateJob } from '../../plugin-renderer/lib/policy.mjs'
import { validateWorkerResult } from './result.mjs'

const ROOT='/vercel/sandbox'
const WORKER=ROOT+'/workers/plugin-renderer'
const BROWSER=ROOT+'/workers/plugin-sandbox-controller/browser-runtime/node_modules/@sparticuz/chromium/build/index.js'
const MAX_RESULT_BYTES=512*1024
export const VM_TIMEOUT_MS=60000

// Fixed operator-controlled command; recipe data is a file, never shell
// interpolation, argument, executable path, mount, or environment variable.
// The snapshot contains the verified dependency installation and framework.
const RUN_COMMAND=`set -eu
command -v curl >/dev/null
if curl -sS --max-time 3 --connect-timeout 2 -o /dev/null https://registry.npmjs.org/; then exit 15; fi
node -e "if(['SUPABASE_SERVICE_ROLE_KEY','VERCEL_OIDC_TOKEN','VERCEL_TOKEN','TRMNL_CATALOG_TEST_TOKEN'].some(k=>process.env[k]))process.exit(1)"
export PLUGIN_FRAMEWORK_DIR=${ROOT}/framework/public
export LD_LIBRARY_PATH=${ROOT}/chromium-runtime/lib
export FONTCONFIG_PATH=/tmp/fonts
export CHROMIUM_EXECUTABLE="$(node --input-type=module -e "import chromium from '${BROWSER}'; console.log(await chromium.executablePath())")"
exec node run-job.mjs < ${ROOT}/job.json > ${ROOT}/result.json`

async function boundedRead(stream) {
  if (!stream) throw Error('missing_result')
  let size=0
  const chunks=[]
  try {
    for await (const chunk of stream) {
      const bytes=Buffer.from(chunk)
      size+=bytes.length
      if (size>MAX_RESULT_BYTES) throw Error('result_limit')
      chunks.push(bytes)
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } finally { stream.destroy?.() }
}
const blocked=reason=>({status:'blocked',reason,publishable:false})

/** One ephemeral, egress-denied VM per job. Never reuse a guest or create a
 * persistent snapshot from a guest that processed recipes. The snapshot ID
 * and account credentials are operator configuration, not job data. */
export async function runIsolatedJob(rawJob,{createSandbox,snapshotId,credentials={},timeZone}) {
  let job
  let encoded
  try {
    job=validateJob(rawJob)
    encoded=Buffer.from(JSON.stringify(rawJob))
    if(encoded.length>MAX_JOB_BYTES) return blocked('job_limit')
  } catch { return blocked('invalid_job') }
  if(typeof snapshotId!=='string'||!/^[A-Za-z0-9_-]{8,200}$/.test(snapshotId)) return blocked('worker_not_configured')
  if(timeZone!==undefined&&!['UTC','Europe/Vienna','Europe/Berlin'].includes(timeZone))return blocked('invalid_job')
  let vm, result
  try {
    // Permit only host-side SDK authentication keys. Do not spread arbitrary
    // caller options into VM resources, networking, mounts, or environment.
    const auth = {}
    for (const key of ['token','teamId','projectId']) if(typeof credentials[key]==='string'&&credentials[key]) auth[key]=credentials[key]
    vm=await createSandbox({
      ...auth,source:{type:'snapshot',snapshotId},
      persistent:false,networkPolicy:'deny-all',ports:[],resources:{vcpus:1},
      region:'fra1',timeout:VM_TIMEOUT_MS,
    })
    await vm.writeFiles([{path:ROOT+'/job.json',content:encoded,mode:0o600}])
    const command=await vm.runCommand({cmd:'bash',args:['-c',RUN_COMMAND],cwd:WORKER,...(timeZone?{env:{TZ:timeZone}}:{})})
    if(command.exitCode!==0) result=blocked('worker_process_failed')
    else result=validateWorkerResult(await boundedRead(await vm.readFile({path:ROOT+'/result.json'})),job)
  } catch { result=blocked('sandbox_failed') }
  finally {
    if(vm) {
      try { await vm.stop() }
      catch {
        // VM hard timeout is still enforced remotely. Surface the cleanup
        // failure for monitoring; never return an ostensibly successful render.
        result=blocked('sandbox_cleanup_failed')
      }
    }
  }
  return result
}

