import puppeteer from 'puppeteer-core'
import { loadFrameworkAssets } from './lib/assets.mjs'
import { renderJob } from './lib/render.mjs'
import { validateJob, MAX_JOB_BYTES, RenderRejection } from './lib/policy.mjs'

// Deployment contract: single job per isolated OS/container process, no network,
// no secrets, unprivileged identity, read-only filesystem and hard CPU/memory/
// process/time limits. This entrypoint never disables the Chromium sandbox.
// No HTTP listener, database, provider access or install/publish capability.
async function readJob() {
  const chunks = []
  let length = 0
  for await (const chunk of process.stdin) {
    length += chunk.length
    if (length > MAX_JOB_BYTES) throw new RenderRejection('job_limit')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

const timeout = setTimeout(() => process.exit(124), 25000)
let browser
try {
  if (!process.env.PLUGIN_FRAMEWORK_DIR || !process.env.CHROMIUM_EXECUTABLE) throw new RenderRejection('worker_not_configured')
  const input = await readJob()
  validateJob(input)
  const assets = await loadFrameworkAssets(process.env.PLUGIN_FRAMEWORK_DIR)
  browser = await puppeteer.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    headless: true,
    args: ['--disable-dev-shm-usage','--disable-background-networking','--disable-extensions','--no-proxy-server'],
  })
  const result = await renderJob(browser, assets, input)
  process.stdout.write(JSON.stringify(result) + '\n')
} catch (error) {
  process.stdout.write(JSON.stringify({ status: 'blocked', reason: error instanceof RenderRejection ? error.code : 'worker_failed', publishable: false }) + '\n')
} finally {
  if (browser) await browser.close().catch(() => {})
  clearTimeout(timeout)
}
