import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareTitlePreview} from '../tools/title-preview.mjs'

const icon='<img\n class="image"\n src="https://example.org/assets/brand.svg"\n >'
const title='<div class="title_bar">\n'+icon+'<span>Test</span></div>'
const base={version:1,recipeId:'test',sourceRevision:'a'.repeat(40),theme:'light',
  strategy:'static',variant:'full',columns:4,rows:4,markup:'<span>body</span>'}

test('title preview is a separate job and records review evidence without source URLs',()=>{
  for(const key of ['shared','markup']){
    const raw=Object.freeze({...base,[key]:title})
    const {job,evidence}=prepareTitlePreview(raw)
    assert.equal(job[key],title.replace(icon,''))
    assert.equal(raw[key],title)
    assert.equal(evidence.requiresAssetReview,true)
    assert.equal(evidence.publishable,false)
    assert.notEqual(evidence.originalSha256,evidence.previewSha256)
    assert.ok(!JSON.stringify(evidence).includes('example.org'))
  }
})

test('do not remove ordinary images, dynamic sources or multiple logos',()=>{
  for(const markup of [icon,title+title,title.replace('brand','{{ name }}'),title.replace('https','http'),
    title.replace('title_bar','layout'),title.replace('brand.svg','brand.svg?q=1')]){
    assert.throws(()=>prepareTitlePreview({...base,markup}),/expected_single_title_icon/)
  }
})

test('other external references stay subject to normal browser policy',()=>{
  const {job}=prepareTitlePreview({...base,markup:title+icon})
  assert.equal(job.markup,title.replace(icon,'')+icon)
  assert.throws(()=>prepareTitlePreview({...base,markup:title+'<script></script>'}),/active_markup/)
})
test('one extensionless title icon with optional stroke class stays diagnostic only',()=>{
  const markup=title.replace('brand.svg','train').replace('/assets/','/').replace('class="image"','class="image image-stroke"')
  const {job,evidence}=prepareTitlePreview({...base,markup})
  assert.doesNotMatch(job.markup,/<img/)
  assert.equal(evidence.requiresAssetReview,true)
  assert.throws(()=>prepareTitlePreview({...base,markup:markup.replace('train','train?x=1')}))
})
