// Usage: node tools/plan-batch.mjs candidates.json reviewed-local-sources.json
// Only operator-supplied local inputs; stdout is a private preparation artifact.
// This does not run a browser, fetch sources, or approve anything.
import fs from 'node:fs/promises'
import { planCandidateBatch } from './prepare-reviewed.mjs'
async function readArray(file, maxBytes) {
  const stat = await fs.stat(file)
  if (!stat.isFile() || stat.size > maxBytes) throw new Error('Invalid input size')
  const value = JSON.parse(await fs.readFile(file,'utf8'))
  if (!Array.isArray(value) || value.length > 1000) throw new Error('Invalid manifest')
  return value
}
try {
  if (process.argv.length !== 4) throw new Error('Expected candidate and reviewed-source manifests')
  const candidates = await readArray(process.argv[2],2*1024*1024)
  const reviewed = await readArray(process.argv[3],2*1024*1024)
  const plan = planCandidateBatch(candidates,reviewed)
  process.stdout.write(JSON.stringify(plan)+'\n')
} catch {
  process.stderr.write('Batch planning failed. Check the local manifest inputs.\n')
  process.exitCode = 1
}
