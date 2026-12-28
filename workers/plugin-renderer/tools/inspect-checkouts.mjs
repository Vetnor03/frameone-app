// Usage: node tools/inspect-checkouts.mjs candidates.json trusted-checkouts.json
// Checkouts are acquired separately by an authorized importer. Never read
// paths from catalog metadata or execute any checked-out source.
import fs from 'node:fs/promises'
import { inspectPinnedSource } from './inspect-source.mjs'
async function json(file) {
  const stat=await fs.stat(file)
  if (!stat.isFile() || stat.size>2*1024*1024) throw new Error('Invalid manifest')
  return JSON.parse(await fs.readFile(file,'utf8'))
}
try {
  if (process.argv.length!==4) throw new Error('Expected two manifests')
  const candidates=await json(process.argv[2])
  const checkouts=await json(process.argv[3])
  if (!Array.isArray(candidates) || candidates.length>1000 || !checkouts || typeof checkouts!=='object' || Array.isArray(checkouts)) throw new Error('Invalid manifest')
  const reports=candidates.map(candidate=>{
    const checkout=Object.hasOwn(checkouts,candidate.key)?checkouts[candidate.key]:null
    return checkout?inspectPinnedSource(candidate,checkout):{recipeId:candidate.key,status:'pending_source_review',reason:'checkout_not_acquired',publishable:false}
  })
  process.stdout.write(JSON.stringify(reports)+'\n')
} catch {
  process.stderr.write('Checkout inspection failed. Check the trusted local inputs.\n')
  process.exitCode=1
}
