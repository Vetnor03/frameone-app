import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectView} from '../lib/render.mjs'
test('visible calculation errors are separate from correct titles and clipping',t=>{
  const view={innerText:''}
  globalThis.document={querySelector:()=>view,createTreeWalker:()=>({nextNode:()=>false})}
  globalThis.NodeFilter={SHOW_TEXT:4}
  t.after(()=>{delete globalThis.document;delete globalThis.NodeFilter})
  for(const value of ['Infinity','-Infinity','NaN']){
    view.innerText='Orbit\n'+value+' pages/day'
    assert.deepEqual(inspectView(['Orbit']),{invalid:false,clipped:0,expectedOk:true,invalidNumber:true})
  }
  view.innerText='Orbit 12 pages/day'
  assert.equal(inspectView(['Orbit']).invalidNumber,false)
})
