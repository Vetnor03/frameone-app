import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeBooleanGroups} from '../lib/boolean-groups.mjs'
import {renderDocument} from '../lib/document.mjs'
import {validateJob} from '../lib/policy.mjs'
const makeJob=(markup,settings={})=>validateJob({version:1,recipeId:'group-test',sourceRevision:'a'.repeat(40),strategy:'static',theme:'light',variant:'full',columns:4,rows:4,markup,settings})
test('associative Boolean groups support nested homogeneous AND and OR across if/elsif/unless',async()=>{
  const markup='{% if a == "z" and (b != "x" and c == "y") %}first{% elsif a == "a" and (b == "x" and (c == "y")) %}second{% else %}wrong{% endif %}{% unless a == "z" or (b == "z" or c == "z") %}third{% endunless %}'
  const html=await renderDocument(makeJob(markup,{a:'a',b:'x',c:'y'}))
  assert.ok(html.includes('secondthird'))
  assert.ok(!html.includes('first')&&!html.includes('wrong'))
})
test('mixed logical grouping, ranges, filters, malformed or quoted text are not rewritten',()=>{
  for(const s of [
    '{% if a and (b or c) %}x{% endif %}','{% for n in (1..3) %}x{% endfor %}',
    '{% if a == "x(y)" %}x{% endif %}','{% if a and (b %}x{% endif %}',
    '{% if a and (b | default: true) %}x{% endif %}','{% comment %}{% if a and (b and c) %}{% endcomment %}',
    '{% raw %}{% if a and (b and c) %}{% endraw %}',
  ])assert.equal(normalizeBooleanGroups(s),s)
})
test('safe grouping preserves quotes and token boundaries; whitespace-control tags work',async()=>{
  const s='{%- if a == "(x)" and(b == "z") -%}ok{%- endif -%}'
  const normalized=normalizeBooleanGroups(s)
  assert.ok(normalized.includes('"(x)"'))
  assert.ok(normalized.includes('and b'))
  assert.ok((await renderDocument(makeJob(s,{a:'(x)',b:'z'}))).includes('ok'))
})
test('unhandled syntax and unknown filters fail closed with bounded diagnostic codes',async()=>{
  await assert.rejects(renderDocument(makeJob('{% if a and (b or c) %}x{% endif %}')),e=>e.code==='liquid_syntax')
  // The engine's exact error type differs by version for unknown filter;
  // the reason is bounded and never includes the template or input data.
  await assert.rejects(renderDocument(makeJob('{{ "test" | impossible_unapproved_filter }}')),e=>['liquid_syntax','liquid_filter'].includes(e.code))
})
