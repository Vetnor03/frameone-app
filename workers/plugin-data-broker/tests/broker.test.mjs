import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compileRegistry, buildSourceUrl, normalizeRequest, projectData, BrokerRejection} from '../lib/policy.mjs'
import {createDataBroker} from '../lib/broker.mjs'
import {noaaLab} from '../lab/noaa.mjs'
const request={recipeId:noaaLab.recipeId,sourceRevision:noaaLab.sourceRevision,tenantId:'tenant-a',instanceId:'frame-a',params:{station_id:'9414290'}}
const time=Date.UTC(2026,11,24,12,0,0)
function fixture(url){
  if(url.pathname.includes('datagetter'))return {predictions:[{t:'2026-12-24 01:00',v:'1.2',type:'H',ignored:'secret-like extra'}],raw:'not projected'}
  return {stations:[{id:'9414290',name:'Example Station',state:'CA',other:'not projected'}]}
}

test('builds exactly reviewed HTTPS destinations from fixed path/query plus typed parameters',()=>{
  const {manifest,params}=normalizeRequest(request,compileRegistry([noaaLab]))
  const urls=manifest.sources.map(s=>buildSourceUrl(s,params,time))
  assert.equal(urls[0].hostname,'api.tidesandcurrents.noaa.gov')
  assert.equal(urls[0].pathname,'/api/prod/datagetter')
  assert.equal(urls[0].searchParams.get('begin_date'),'20261223')
  assert.equal(urls[0].searchParams.get('station'),'9414290')
  assert.equal(urls[0].searchParams.get('datum'),'MLLW')
  assert.equal(urls[1].pathname,'/mdapi/prod/webapi/stations/9414290.json')
  for(const station_id of ['../private','9414290?x=1','http://127.0.0.1','1','94142900','9414290%2f'])assert.throws(()=>normalizeRequest({...request,params:{station_id}},compileRegistry([noaaLab])),/invalid_params/)
  assert.throws(()=>normalizeRequest({...request,params:{station_id:'9414290',url:'http://127.0.0.1'}},compileRegistry([noaaLab])),/invalid_params/)
})

test('rejects arbitrary hosts/URLs, path traversals, duplicate namespaces, unknown fields and reserved output names',()=>{
  const copy=()=>structuredClone(noaaLab)
  for(const mutate of [
    m=>m.sources[0].host='127.0.0.1',m=>m.sources[0].host='https://example.test:8443',
    m=>m.sources[0].path=['..'],m=>m.sources[0].path=['%2e%2e'],m=>m.sources[0].path=[{param:'not-reviewed'}],
    m=>m.sources[0].headers={Authorization:'fake'},m=>m.sources[0].as='trmnl',
    m=>m.sources[1].as='IDX_0',m=>m.sources[0].projection.fields.constructor={type:'string'},
    m=>m.sources[0].query.date={dateOffsetDays:100},m=>m.ttlSeconds=1,
  ]){const m=copy();mutate(m);assert.throws(()=>compileRegistry([m]),/invalid_registry/)}
  assert.throws(()=>compileRegistry([noaaLab,noaaLab]),/invalid_registry/)
  const m=copy(),registry=compileRegistry([m]);m.sources[0].host='evil.example'
  assert.equal(registry(noaaLab.recipeId).sources[0].host,'api.tidesandcurrents.noaa.gov')
})

test('only explicit fields survive bounded projection; invalid provider shape fails closed',()=>{
  const source=noaaLab.sources[0]
  const out=projectData(fixture(new URL('https://example.test/datagetter')),source.projection)
  assert.deepEqual(out,{predictions:[{t:'2026-12-24 01:00',v:'1.2',type:'H'}]})
  assert.throws(()=>projectData({error:'provider payload'},source.projection),/provider_schema/)
  assert.throws(()=>projectData({predictions:[{t:'a'.repeat(50),v:'1.2',type:'H'}]},source.projection),/provider_schema/)
  assert.throws(()=>projectData({predictions:[{t:'x',v:1.2,type:'H'}]},source.projection),/provider_schema/)
  const excessive={predictions:Array.from({length:100},()=>({t:'x',v:'2',type:'L'}))}
  assert.equal(projectData(excessive,source.projection).predictions.length,80)
  assert.throws(()=>projectData({predictions:[JSON.parse('{"__proto__":{"t":"fake"},"v":"1","type":"H"}')]},source.projection),/provider_schema/)
})

test('generic non-NOAA policy supports a root object and numeric coordinates without code',async()=>{
  const recipe={recipeId:'lab-weather',sourceRevision:'a'.repeat(40),policyRevision:1,ttlSeconds:300,staleSeconds:600,
    params:{latitude:{type:'number',min:-90,max:90},longitude:{type:'number',min:-180,max:180}},
    sources:[{as:null,host:'weather.example.org',path:['forecast'],query:{lat:{param:'latitude'},lon:{param:'longitude'},format:'json'},
      projection:{type:'object',fields:{temperature:{type:'number',path:['current','temperature']},rain:{type:'boolean',path:['current','rain']}}}}]}
  const broker=createDataBroker([recipe],{now:()=>time,fetchJson:async url=>{
    assert.equal(url.searchParams.get('lat'),'58.9');assert.equal(url.searchParams.get('lon'),'5.7')
    return {current:{temperature:4,rain:true},discard:'irrelevant'}
  }})
  const request={recipeId:recipe.recipeId,sourceRevision:recipe.sourceRevision,tenantId:'test',instanceId:'test',params:{latitude:58.9,longitude:5.7}}
  assert.deepEqual((await broker.get(request)).data,{temperature:4,rain:true})
  assert.equal((await broker.get({...request,params:{latitude:91,longitude:5.7}})).reason,'invalid_params')
})

test('atomic multi-source fetch, cache, copy isolation, scope/revision/parameter isolation',async()=>{
  let calls=0
  const broker=createDataBroker([noaaLab],{now:()=>time,fetchJson:async url=>{calls++;return fixture(url)}})
  const first=await broker.get(request)
  assert.equal(first.status,'fresh');assert.equal(calls,2);assert.equal(first.publishable,false)
  assert.deepEqual(Object.keys(first.data),['IDX_0','IDX_1'])
  first.data.IDX_0.predictions[0].v='changed'
  const second=await broker.get(request)
  assert.equal(second.status,'cached');assert.equal(calls,2);assert.equal(second.data.IDX_0.predictions[0].v,'1.2')
  for(const change of [{tenantId:'tenant-b'},{instanceId:'frame-b'},{params:{station_id:'1234567'}}])assert.equal((await broker.get({...request,...change})).status,'fresh')
  assert.equal(calls,8)
  assert.equal((await broker.get({...request,sourceRevision:'b'.repeat(40)})).reason,'unapproved_recipe')
  assert.equal((await broker.get({...request,url:'https://evil.example'})).reason,'invalid_request')
  assert.equal(calls,8)
})

test('concurrent same-key refreshes are deduplicated',async()=>{
  let calls=0
  const broker=createDataBroker([noaaLab],{now:()=>time,fetchJson:async url=>{calls++;await new Promise(r=>setTimeout(r,20));return fixture(url)}})
  const rows=await Promise.all(Array.from({length:10},()=>broker.get(request)))
  assert.equal(calls,2);assert.ok(rows.every(r=>r.status==='fresh'))
  rows[0].data.IDX_0.predictions[0].v='changed'
  assert.equal(rows[1].data.IDX_0.predictions[0].v,'1.2')
})

test('transient fallback has bounded staleness/backoff and policy failure purges cache',async()=>{
  let now=time,mode='ok',calls=0
  const broker=createDataBroker([noaaLab],{now:()=>now,fetchJson:async url=>{
    calls++
    if(mode==='down')throw new BrokerRejection('provider_http',true)
    if(mode==='private')throw new BrokerRejection('private_destination')
    return fixture(url)
  }})
  assert.equal((await broker.get(request)).status,'fresh')
  now+=3600001;mode='down'
  const stale=await broker.get(request)
  assert.equal(stale.status,'stale');assert.equal(calls,3)
  assert.equal((await broker.get(request)).status,'stale');assert.equal(calls,3)
  now+=60001;mode='private'
  assert.equal((await broker.get(request)).reason,'private_destination');assert.equal(calls,4)
  mode='down';assert.equal((await broker.get(request)).status,'blocked')
  now+=60001;mode='ok';assert.equal((await broker.get(request)).status,'fresh')
  now+=3600000+21600000;mode='down';assert.equal((await broker.get(request)).status,'blocked')
})

test('second-source failure cannot publish or cache a partial result',async()=>{
  let calls=0
  const broker=createDataBroker([noaaLab],{now:()=>time,fetchJson:async url=>{calls++;if(url.pathname.includes('stations'))return {error:'unavailable'};return fixture(url)}})
  const result=await broker.get(request)
  assert.equal(result.status,'blocked');assert.equal(result.reason,'provider_schema');assert.equal(result.data,undefined)
  assert.equal((await broker.get(request)).status,'blocked');assert.equal(calls,4)
})
