import {test} from 'node:test'
import assert from 'node:assert/strict'
import {classifyPollingSettings,validPinnedCandidate} from '../tools/polling-contract-inventory.mjs'
import {acquirePollingContracts} from '../tools/acquire-polling-contracts.mjs'
const settings={strategy:'polling',polling_verb:'get',custom_fields:[{keyname:'station_id',field_type:'string'},{keyname:'units',field_type:'select'}],
  polling_url:'https://api.example.org/forecast?station={{ station_id }}&units={{ units }}\nhttps://api.example.org/stations/{{ station_id }}.json'}
test('fixed reviewed-shape GET URLs support simple parameters and multiple sources without exporting input values',()=>{
  const r=classifyPollingSettings(settings)
  assert.equal(r.status,'declarative_contract_candidate')
  assert.equal(r.parsedSources,2);assert.equal(r.fixedHostCount,1);assert.equal(r.templateExpressions,3)
  const encoded=JSON.stringify(r)
  assert.ok(!encoded.includes('api.example.org')&&!encoded.includes('station_id')&&!encoded.includes('https://'))
})
test('credential, personal input, dynamic host, IP destination, unknown headers and non-HTTPS require review',()=>{
  for(const override of [
    {polling_url:'https://{{ station_id }}/path'},
    {polling_url:'https://127.0.0.1/secret'},
    {polling_url:'http://api.example.org/path'},
    {polling_url:'https://u:p@api.example.org/path'},
    {polling_url:'https://api.example.org/path?api_key=abc'},
    {polling_headers:'authorization=Bearer secret'},
    {custom_fields:[{keyname:'api_token',field_type:'password'}]},
  ])assert.equal(classifyPollingSettings({...settings,...override}).status,'credential_or_destination_review',JSON.stringify(override))
})
test('URL expressions, path concatenation, body, User-Agent and unsupported screen features are never executed',()=>{
  for(const override of [
    {polling_url:'https://api.example.org/path?lat={{ station_id | split: "," | first }}'},
    {polling_url:'https://api.example.org/data/prefix-{{ station_id }}/'},
    {polling_url:'https://api.example.org/a/../path'},
    {polling_url:'https://api.example.org/{% if true %}a{% endif %}'},
    {polling_headers:'user-agent=my-app'},
    {polling_verb:'post'},
    {polling_body:'{"something":"x"}'},
    {dark_mode:'yes'},
  ])assert.equal(classifyPollingSettings({...settings,...override}).status,'contract_extension_review',JSON.stringify(override))
})
test('reviewed date pattern classified with simple UTC day offset only',()=>{
  const r=classifyPollingSettings({...settings,polling_url:'https://api.example.org/predictions?begin_date={{ "now" | date: "%s" | minus: 86400 | date: "%Y%m%d" }}'})
  assert.equal(r.status,'declarative_contract_candidate')
  assert.equal(r.templateExpressions,1)
})
test('missing or changed source strategy and malformed pin fail before any acquisition',async()=>{
  assert.equal(classifyPollingSettings({...settings,strategy:'static'}).status,'pending_source_review')
  assert.equal(validPinnedCandidate({...settings,recipeId:'example'}),false)
  await assert.rejects(acquirePollingContracts([{recipeId:'example'}]),/invalid pinned candidates/)
})
