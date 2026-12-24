import { createHash } from 'node:crypto'
import { compileRegistry, normalizeRequest, buildSourceUrl, projectData, BrokerRejection, MAX_DATA_BYTES, reject } from './policy.mjs'
import { fetchPublicJson } from './network.mjs'
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const MAX_CACHE_ENTRIES=192
const MAX_CONCURRENT_REFRESHES=8
const TRANSIENT_BACKOFF_MS=60000
const blocked=reason=>({status:'blocked',reason,publishable:false})
const copy=value=>JSON.parse(JSON.stringify(value))
function result(entry,status){
  return {status,recipeId:entry.recipeId,sourceRevision:entry.sourceRevision,policyRevision:entry.policyRevision,data:copy(entry.data),fetchedAt:new Date(entry.fetchedAt).toISOString(),expiresAt:new Date(entry.expiresAt).toISOString(),publishable:false}
}
/** Offline/lab service. The host must derive tenant/instance from verified
 * authentication and authorization, never accept them from an app payload.
 * No provider tokens, catalog code, renderer, database or OTA access. */
export function createDataBroker(manifests,{fetchJson=fetchPublicJson,now=Date.now}={}){
  const lookup=compileRegistry(manifests)
  const cache=new Map(),inflight=new Map(),backoffs=new Map()
  function put(map,key,value){
    map.delete(key);map.set(key,value)
    while(map.size>MAX_CACHE_ENTRIES)map.delete(map.keys().next().value)
  }
  async function get(request){
    let normalized,key,current,entry
    try{
      normalized=normalizeRequest(request,lookup)
      current=now()
      if(!Number.isSafeInteger(current)||current<0||current>4102444800000)reject('invalid_clock')
      const {manifest,params,tenantId,instanceId}=normalized
      key=digest([tenantId,instanceId,manifest.recipeId,manifest.sourceRevision,manifest.policyRevision,params])
      entry=cache.get(key)
      if(entry&&current<entry.expiresAt){put(cache,key,entry);return result(entry,'cached')}
      if(inflight.has(key))return copy(await inflight.get(key))
      const stale=()=>entry&&current<entry.staleUntil?result(entry,'stale'):null
      if((backoffs.get(key)??0)>current)return stale()??blocked('provider_backoff')
      if(inflight.size>=MAX_CONCURRENT_REFRESHES)return stale()??blocked('broker_busy')
      // Group results are atomic. No partly refreshed source set or external
      // code. Sequential GETs bound provider concurrency; 3-source max.
      const refresh=Promise.resolve().then(async()=>{
        try{
          let data={}
          for(const source of manifest.sources){
            const url=buildSourceUrl(source,params,current)
            const response=await fetchJson(url)
            const projected=projectData(response,source.projection)
            if(source.as===null)data=projected
            else data[source.as]=projected
          }
          let nodes=0
          function count(value,depth=0){
            if(++nodes>2500||depth>12)reject('projection_limit')
            if(value!==null&&typeof value==='object')for(const child of Object.values(value))count(child,depth+1)
          }
          count(data)
          if(Buffer.byteLength(JSON.stringify(data))>MAX_DATA_BYTES)reject('projection_limit')
          const fetchedAt=now()
          const expiresAt=fetchedAt+manifest.ttlSeconds*1000
          const fresh={recipeId:manifest.recipeId,sourceRevision:manifest.sourceRevision,policyRevision:manifest.policyRevision,data,fetchedAt,expiresAt,staleUntil:expiresAt+manifest.staleSeconds*1000}
          put(cache,key,fresh);backoffs.delete(key)
          return result(fresh,'fresh')
        }catch(error){
          if(error instanceof BrokerRejection){
            if(error.transient){
              put(backoffs,key,now()+TRANSIENT_BACKOFF_MS)
              // Evaluate staleness at completion, not at start.
              if(entry&&now()<entry.staleUntil)return result(entry,'stale')
            }else{cache.delete(key);backoffs.delete(key)}
            return blocked(error.code)
          }
          return blocked('broker_failure')
        }
      })
      inflight.set(key,refresh)
      try{return copy(await refresh)}finally{inflight.delete(key)}
    }catch(error){return blocked(error instanceof BrokerRejection?error.code:'broker_failure')}
  }
  return Object.freeze({get})
}
