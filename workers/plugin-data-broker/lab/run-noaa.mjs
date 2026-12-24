import { createDataBroker } from '../lib/broker.mjs'
import { fetchPublicJson } from '../lib/network.mjs'
import { noaaLab } from './noaa.mjs'
// Run solely in a separate acquisition VM with NO credentials or ports and
// egress to api.tidesandcurrents.noaa.gov only. Public test station, not
// a pilot user's location. Report bounded structural evidence, not data.
let calls=0
const broker=createDataBroker([noaaLab],{fetchJson:async url=>{calls++;return fetchPublicJson(url)}})
const request={recipeId:noaaLab.recipeId,sourceRevision:noaaLab.sourceRevision,
  tenantId:'lab',instanceId:'noaa-example',params:{station_id:'9414290'}}
const first=await broker.get(request)
const second=await broker.get(request)
const summary={first:first.status,second:second.status,calls,
  ...(first.reason?{reason:first.reason}:{}),
  predictedRows:first.data?.IDX_0?.predictions?.length??0,stationRows:first.data?.IDX_1?.stations?.length??0,
  sameData:JSON.stringify(first.data)===JSON.stringify(second.data),
  publishable:false}
console.log(JSON.stringify(summary))
if(first.status!=='fresh'||second.status!=='cached'||calls!==2||summary.predictedRows<1||summary.stationRows!==1||!summary.sameData)process.exitCode=1
