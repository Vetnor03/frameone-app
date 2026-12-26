import test from 'node:test'
import assert from 'node:assert/strict'
import {createDataBroker} from '../lib/broker.mjs'
import {vienna,berlin,viennaExpected} from '../lab/transit.mjs'

const request=(m,params)=>({recipeId:m.recipeId,sourceRevision:m.sourceRevision,tenantId:'lab',instanceId:'demo',params})
test('Vienna projects four rows, discards extra fields and uses local real or planned time',async()=>{
  const departures=Array.from({length:6},(_,i)=>({departureTime:{
    timePlanned:'2026-12-26T16:34:00.000+0100',timeReal:i?null:'2026-12-26T16:33:37.000+0100'
  }}))
  const line={name:'U1',towards:'Leopoldau',departures:{departure:departures}}
  let calls=0
  const broker=createDataBroker([vienna],{fetchJson:async url=>{
    calls++
    assert.equal(url.href,'https://www.wienerlinien.at/ogd_realtime/monitor?stopId=4111')
    return {extra:'ignored',data:{monitors:[{locationStop:{properties:{title:'Stephansplatz'}},lines:[line]}]}}
  }})
  const req=request(vienna,{wl_station:'4111'})
  const result=await broker.get(req)
  assert.equal(result.status,'fresh')
  assert.equal(result.data.extra,undefined)
  assert.deepEqual(viennaExpected(result.data),['Stephansplatz','Leopoldau','U1','16:33','16:34','16:34','16:34'])
  assert.equal((await broker.get(req)).status,'cached')
  assert.equal(calls,1)
})
test('Berlin rejects non-numeric stops, keeps nulls and never projects logos',async()=>{
  let calls=0
  const broker=createDataBroker([berlin],{fetchJson:async url=>{
    calls++
    assert.equal(url.pathname,'/stops/900100003/departures')
    return {departures:[{line:{productName:'S',name:'S3',logo:'unused'},stop:{name:'Test'},plannedWhen:'2026-12-26T15:32:00Z'}]}
  }})
  assert.equal((await broker.get(request(berlin,{stopId:'abc'}))).status,'blocked')
  const result=await broker.get(request(berlin,{stopId:'900100003'}))
  assert.equal(calls,1)
  assert.equal(result.data.departures[0].delay,null)
  assert.equal(result.data.departures[0].line.logo,undefined)
})
