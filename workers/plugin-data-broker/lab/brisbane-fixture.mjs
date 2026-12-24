// Private lab-only synthetic data. The pinned source is reviewed only for
// this test, including its explicit Material Design Icons attribution.
// No source provider is contacted; the production endpoint contract remains
// under extension review. Reacquire the exact Git revision externally.
import fs from 'node:fs/promises'
import {createDataBroker} from '../lib/broker.mjs'
import {prepareBrokeredRecipe} from '../../plugin-renderer/tools/prepare-reviewed.mjs'
const recipeId='alisterscott-trmnl-bne-bin'
const sourceRevision='70fcdaeb2f774bf3998a954105ba2c5a4edf8e01'
const scalar=(type,key,nullable=false)=>({type,path:[key],...(nullable?{nullable:true}:{})})
const object=fields=>({type:'object',fields})
const array=(key,fields)=>({type:'array',path:[key],limit:10,min:1,items:object(fields)})
const manifest={recipeId,sourceRevision,policyRevision:1,params:{},ttlSeconds:300,staleSeconds:0,sources:[
  {as:'IDX_0',host:'fixture.example.org',path:['address'],query:{},projection:object({
    total_count:scalar('number','total_count'),
    results:array('results',{unit_number:scalar('string','unit_number',true),house_number:scalar('string','house_number'),
      street_name:scalar('string','street_name'),suburb:scalar('string','suburb'),zone:scalar('string','zone'),collection_day:scalar('string','collection_day')})
  })},
  {as:'IDX_1',host:'fixture.example.org',path:['schedule'],query:{},projection:object({
    results:array('results',{week_starting:scalar('string','week_starting'),zone:scalar('string','zone')})
  })},
]}
export async function prepareBrisbaneFixture(checkout){
  let calls=0
  const broker=createDataBroker([manifest],{fetchJson:async url=>{
    calls++
    if(url.hostname!=='fixture.example.org')throw Error('unexpected fixture destination')
    if(url.pathname==='/address')return {total_count:1,results:[{unit_number:null,house_number:'42',street_name:'Example Street',suburb:'Demo Suburb',zone:'A',collection_day:'WEDNESDAY'}]}
    if(url.pathname==='/schedule')return {results:[{week_starting:'2026-12-21',zone:'A'},{week_starting:'2026-12-28',zone:'B'}]}
    throw Error('unknown fixture path')
  }})
  const result=await broker.get({recipeId,sourceRevision,tenantId:'lab',instanceId:'example',params:{}})
  const spec={recipeId,revision:sourceRevision,repository:'https://github.com/alisterscott/trmnl-bne-bin',checkout,sourceDir:'src',
    license:'MIT',licensePath:'LICENSE',licenseSha256:'47cda0a9cb6c48169e7db0fe9d9facaaea729de2661941ea69d5e9be78fd6122',
    rightsReviewed:true,brokerPolicyRevision:1,
    fixtureSettings:{unitnumber:'',housenumber:'42',streetname:'Example Street',suburb:'Demo Suburb',include_green_waste:'yes'},
    testingDate:'2026-12-21',expectedText:['General Waste','Recycling','Wednesday']}
  const prepared=prepareBrokeredRecipe(spec,result)
  return {...prepared,fixtureFetches:calls,providerCalls:0,publishable:false}
}
if(process.argv[1]?.endsWith('/brisbane-fixture.mjs')){
  const r=await prepareBrisbaneFixture(process.argv[2])
  await fs.writeFile(process.argv[3],JSON.stringify(r),{mode:0o600})
  console.log(JSON.stringify({jobs:r.jobs.length,rejected:r.rejected,fixtureFetches:r.fixtureFetches,providerCalls:r.providerCalls,publishable:false}))
  if(r.jobs.length!==4)process.exitCode=1
}
