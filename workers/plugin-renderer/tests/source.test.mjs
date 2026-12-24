import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { prepareReviewedRecipe, planCandidateBatch } from '../tools/prepare-reviewed.mjs'
import { inspectPinnedSource, matchesMitText } from '../tools/inspect-source.mjs'

const repository='https://github.com/example/demo'
const candidate={ status:'candidate', key:'demo', repository, declaredLicense:'MIT' }
// Standard MIT permission text used to verify the code-license text matcher.
const license=`MIT License

Copyright (c) 2026 Example Author

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`

function localRepo(strategy='static') {
  const checkout=mkdtempSync(path.join(tmpdir(),'plugin-source-'))
  const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
  git('init');git('config','user.name','Test');git('config','user.email','test@example.invalid')
  git('remote','add','origin',repository+'.git')
  mkdirSync(path.join(checkout,'src'))
  writeFileSync(path.join(checkout,'LICENSE'),license)
  writeFileSync(path.join(checkout,'src/settings.yml'),'name: Example\nstrategy: '+strategy+'\n')
  writeFileSync(path.join(checkout,'src/full.liquid'),'<div>Native</div>')
  git('add','.');git('commit','-m','Fixture')
  return {checkout,revision:git('rev-parse','HEAD'),licenseSha256:createHash('sha256').update(license).digest('hex')}
}

test('MIT code license text matcher rejects partial or additional terms',()=>{
  assert.equal(matchesMitText(Buffer.from(license)),true)
  assert.equal(matchesMitText(Buffer.from('MIT License')),false)
  assert.equal(matchesMitText(Buffer.from(license+'Not for commercial use')),false)
})

test('pins local source without granting rights or accepting another repository',()=>{
  const repo=localRepo()
  try {
    const report=inspectPinnedSource(candidate,repo.checkout)
    assert.equal(report.status,'source_pinned')
    assert.equal(report.revision,repo.revision)
    assert.equal(report.licenseSha256,repo.licenseSha256)
    assert.equal(report.rightsReviewed,false)
    assert.equal(report.publishable,false)
    assert.equal(inspectPinnedSource({...candidate,repository:'https://github.com/example/other'},repo.checkout).reason,'source_mismatch')
  } finally {rmSync(repo.checkout,{recursive:true,force:true})}
})

test('only pinned reviewed content yields jobs; absent variants are blocked',()=>{
  const repo=localRepo()
  try {
    const source=inspectPinnedSource(candidate,repo.checkout)
    const spec={...source,checkout:repo.checkout,rightsReviewed:true}
    const prepared=prepareReviewedRecipe(spec)
    assert.equal(prepared.jobs.length,1)
    assert.equal(prepared.jobs[0].variant,'full')
    assert.equal(prepared.rejected.length,3)
    assert.ok(prepared.rejected.every(r=>r.reason==='source_missing'&&!r.publishable))
    assert.equal(prepareReviewedRecipe({...spec,rightsReviewed:false}).jobs.length,0)
    assert.equal(prepareReviewedRecipe({...spec,licenseSha256:'0'.repeat(64)}).rejected[0].reason,'license_digest')
    writeFileSync(path.join(repo.checkout,'src/full.liquid'),'<script>Modified working tree</script>')
    assert.equal(prepareReviewedRecipe(spec).jobs[0].markup,'<div>Native</div>')
    const pending=planCandidateBatch([candidate],[])
    assert.equal(pending.jobs.length,0)
    assert.equal(pending.results[0].status,'pending_source_review')
    assert.equal(planCandidateBatch([candidate],[spec]).jobs.length,1)
    assert.equal(planCandidateBatch([candidate],[{...spec,repository:'https://github.com/example/other'}]).jobs.length,0)
  } finally {rmSync(repo.checkout,{recursive:true,force:true})}
})

test('polling source is rejected without rendering or executing it',()=>{
  const repo=localRepo('polling')
  try {
    const spec={...inspectPinnedSource(candidate,repo.checkout),checkout:repo.checkout,rightsReviewed:true}
    const result=prepareReviewedRecipe(spec)
    assert.equal(result.jobs.length,0)
    assert.equal(result.rejected.length,4)
    assert.ok(result.rejected.every(r=>r.reason==='unsupported_strategy'))
  } finally {rmSync(repo.checkout,{recursive:true,force:true})}
})

test('inventory separates static structural pass, missing variants, data, and media rights', async () => {
  const {inspectInventory}=await import('../tools/source-inventory.mjs')
  const repo=localRepo()
  try {
    const report=inspectInventory(candidate,repo.checkout)
    assert.equal(report.status,'static_candidate')
    assert.equal(report.variants[0].status,'preflight_pass')
    assert.equal(report.variants.filter(v=>v.status==='missing').length,3)
    assert.equal(report.rightsReviewed,false)
    assert.equal(report.publishable,false)
    assert.ok(!JSON.stringify(report).includes('<div>Native</div>'))
    assert.equal(inspectInventory({...candidate,name:'Spotify music'},repo.checkout).status,'media_rights_pending')
    const poll=localRepo('polling')
    try {assert.equal(inspectInventory(candidate,poll.checkout).status,'data_broker_required')}
    finally {rmSync(poll.checkout,{recursive:true,force:true})}
  } finally {rmSync(repo.checkout,{recursive:true,force:true})}
})

test('monorepo paths and recipe IDs must match a pinned source tree', () => {
  const repo=localRepo()
  try {
    const git=(...args)=>execFileSync('git',['-C',repo.checkout,...args],{stdio:['ignore','pipe','ignore']})
    mkdirSync(path.join(repo.checkout,'second','src'),{recursive:true})
    writeFileSync(path.join(repo.checkout,'second/src/settings.yml'),'name: Second\nstrategy: static\nid: 123\n')
    writeFileSync(path.join(repo.checkout,'second/src/full.liquid'),'<div>Second</div>')
    git('add','.');git('commit','-m','Second recipe')
    assert.equal(inspectPinnedSource(candidate,repo.checkout).reason,'ambiguous_recipe_directory')
    assert.equal(inspectPinnedSource({...candidate,sourceHint:'second',upstreamRecipeId:123},repo.checkout).sourceDir,'second/src')
    assert.equal(inspectPinnedSource({...candidate,sourceHint:'second',upstreamRecipeId:124},repo.checkout).reason,'recipe_id_mismatch')
    assert.equal(inspectPinnedSource({...candidate,sourceHint:'../second'},repo.checkout).reason,'ambiguous_recipe_directory')
    writeFileSync(path.join(repo.checkout,'second/LICENSE'),'Additional restrictions')
    git('add','.');git('commit','-m','Nested license')
    assert.equal(inspectPinnedSource({...candidate,sourceHint:'second'},repo.checkout).reason,'nested_license_review')
  } finally {rmSync(repo.checkout,{recursive:true,force:true})}
})

test('inventory rejects invalid manifests before acquisition and keeps other licenses pending',async () => {
  const {acquireInventory}=await import('../tools/acquire-inventory.mjs')
  await assert.rejects(acquireInventory([candidate,candidate]),/duplicate/)
  await assert.rejects(acquireInventory([{...candidate,repository:'https://example.invalid/a/b'}]),/invalid/)
  const [result]=await acquireInventory([{...candidate,declaredLicense:'Apache-2.0'}])
  assert.equal(result.reason,'license_policy_pending')
  assert.equal(result.publishable,false)
})
