// Trusted declarative data policy. Never compile catalog URLs, Liquid,
// expressions, or repository code on a customer's behalf.
export class BrokerRejection extends Error {
  constructor(code, transient=false){super(code);this.name='BrokerRejection';this.code=code;this.transient=transient}
}
export const reject=(code,transient=false)=>{throw new BrokerRejection(code,transient)}
export const MAX_DATA_BYTES=48*1024
const KEY=/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/
const ID=/^[a-z0-9][a-z0-9_.-]{0,199}$/
const SHA=/^[a-f0-9]{40}$/
const SCOPE=/^[a-zA-Z0-9_-]{1,128}$/
const HOST=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const SEG=/^[a-zA-Z0-9_.-]{1,140}$/
const RESERVED=new Set(['__proto__','prototype','constructor','trmnl','size','testing_date'])
export const plain=v=>v!==null&&typeof v==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(v))
const safeKey=k=>typeof k==='string'&&KEY.test(k)&&!RESERVED.has(k)
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
const fields=(v,allowed)=>plain(v)&&Object.keys(v).every(k=>allowed.includes(k))
const segment=v=>typeof v==='string'&&SEG.test(v)&&!['.','..'].includes(v)
const path=v=>Array.isArray(v)&&v.length<=12&&v.every(s=>typeof s==='string'&&s.length<=100&&!RESERVED.has(s)&&s.length>0)
const literal=v=>typeof v==='string'&&v.length<=256&&!/[\x00-\x1f\x7f]/.test(v)
export function normalizeParam(spec,value) {
  if(value===undefined)value=spec.default
  if(spec.type==='number'&&typeof value==='number'&&Number.isFinite(value)&&value>=spec.min&&value<=spec.max)return value
  if(spec.type==='digits'&&typeof value==='string'&&/^\d+$/.test(value)&&value.length>=spec.minLength&&value.length<=spec.maxLength)return value
  if(spec.type==='token'&&typeof value==='string'&&/^[A-Za-z0-9_-]+$/.test(value)&&value.length<=spec.maxLength)return value
  if(spec.type==='enum'&&typeof value==='string'&&spec.values.includes(value))return value
  reject('invalid_params')
}
function validateParam(spec){
  if(!plain(spec))return false
  const t=spec.type
  if(t==='number'){
    if(!fields(spec,['type','min','max','default'])||!Number.isFinite(spec.min)||!Number.isFinite(spec.max)||spec.min>spec.max)return false
  }else if(t==='digits'){
    if(!fields(spec,['type','minLength','maxLength','default'])||!integer(spec.minLength,1,30)||!integer(spec.maxLength,spec.minLength,30))return false
  }else if(t==='token'){
    if(!fields(spec,['type','maxLength','default'])||!integer(spec.maxLength,1,80))return false
  }else if(t==='enum'){
    if(!fields(spec,['type','values','default'])||!Array.isArray(spec.values)||spec.values.length<1||spec.values.length>100||!spec.values.every(s=>literal(s)&&s.length<=80)||new Set(spec.values).size!==spec.values.length)return false
  }else return false
  try{if(Object.hasOwn(spec,'default'))normalizeParam(spec,spec.default)}catch{return false}
  return true
}
function validateProjection(node,depth=0,state={nodes:0}){
  if(!plain(node)||++state.nodes>256||depth>10||!path(node.path??[]))return false
  if(node.type==='object')return fields(node,['type','path','fields'])&&plain(node.fields)&&Object.keys(node.fields).length<=80&&Object.entries(node.fields).every(([k,v])=>safeKey(k)&&validateProjection(v,depth+1,state))
  if(node.type==='array')return fields(node,['type','path','limit','min','items'])&&integer(node.limit,1,200)&&integer(node.min??0,0,node.limit)&&validateProjection(node.items,depth+1,state)
  if(['string','number','boolean'].includes(node.type))return fields(node,['type','path','nullable','maxLength'])&&
    (node.nullable===undefined||typeof node.nullable==='boolean')&&(node.type==='string'?integer(node.maxLength??256,1,8192):node.maxLength===undefined)
  return false
}
function queryValue(v,params){
  return literal(v)||(fields(v,['param'])&&typeof v.param==='string'&&Object.hasOwn(params,v.param))||
    (fields(v,['dateOffsetDays'])&&integer(v.dateOffsetDays,-7,7))
}
function pathPart(v,params){
  if(segment(v))return true
  return fields(v,['param','suffix'])&&typeof v.param==='string'&&Object.hasOwn(params,v.param)&&['digits','token','enum'].includes(params[v.param].type)&&
    (v.suffix===undefined||/^\.[a-zA-Z0-9]{1,12}$/.test(v.suffix))&&
    (params[v.param].type!=='enum'||params[v.param].values.every(s=>segment(s)))
}
function validateSource(s,params){
  return fields(s,['as','host','path','query','projection'])&&
    (s.as===null||safeKey(s.as))&&typeof s.host==='string'&&HOST.test(s.host)&&s.host.length<=253&&
    Array.isArray(s.path)&&s.path.length>=1&&s.path.length<=16&&s.path.every(p=>pathPart(p,params))&&
    plain(s.query)&&Object.keys(s.query).length<=24&&Object.entries(s.query).every(([k,v])=>safeKey(k)&&queryValue(v,params))&&
    s.projection?.type==='object'&&validateProjection(s.projection)
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v)}return v}
export function compileRegistry(manifests) {
  // Caller must supply operator-reviewed manifests from the trusted code or
  // equivalent privileged registry. Do not expose this function through HTTP.
  if(!Array.isArray(manifests)||manifests.length>200)reject('invalid_registry')
  const registry=new Map()
  for(const raw of manifests){
    if(!fields(raw,['recipeId','sourceRevision','policyRevision','params','ttlSeconds','staleSeconds','sources'])||
      typeof raw.recipeId!=='string'||!ID.test(raw.recipeId)||typeof raw.sourceRevision!=='string'||!SHA.test(raw.sourceRevision)||
      !integer(raw.policyRevision,1,100000)||!integer(raw.ttlSeconds,300,86400)||!integer(raw.staleSeconds,0,259200)||
      !plain(raw.params)||Object.keys(raw.params).length>16||!Object.entries(raw.params).every(([k,p])=>safeKey(k)&&validateParam(p))||
      !Array.isArray(raw.sources)||raw.sources.length<1||raw.sources.length>3||!raw.sources.every(s=>validateSource(s,raw.params)))reject('invalid_registry')
    const namespaces=raw.sources.map(s=>s.as)
    if(new Set(namespaces).size!==namespaces.length||(namespaces.includes(null)&&namespaces.length!==1)||registry.has(raw.recipeId))reject('invalid_registry')
    // Deep copy protects a validated manifest against mutation by its caller.
    registry.set(raw.recipeId,freeze(JSON.parse(JSON.stringify(raw))))
  }
  return id=>registry.get(id)
}
export function normalizeRequest(request,lookup) {
  if(!fields(request,['recipeId','sourceRevision','tenantId','instanceId','params'])||
    typeof request.recipeId!=='string'||typeof request.sourceRevision!=='string'||
    typeof request.tenantId!=='string'||!SCOPE.test(request.tenantId)||typeof request.instanceId!=='string'||!SCOPE.test(request.instanceId)||!plain(request.params))reject('invalid_request')
  const manifest=lookup(request.recipeId)
  if(!manifest||request.sourceRevision!==manifest.sourceRevision)reject('unapproved_recipe')
  if(Object.keys(request.params).some(k=>!Object.hasOwn(manifest.params,k)))reject('invalid_params')
  const params=Object.create(null)
  for(const k of Object.keys(manifest.params).sort())params[k]=normalizeParam(manifest.params[k],Object.hasOwn(request.params,k)?request.params[k]:undefined)
  return {manifest,params,tenantId:request.tenantId,instanceId:request.instanceId}
}
function utcDate(now,offset){
  const d=new Date(now+offset*86400000);return d.toISOString().slice(0,10).replaceAll('-','')
}
export function buildSourceUrl(source,params,now){
  const parts=source.path.map(p=>{
    if(typeof p==='string')return p
    const v=String(params[p.param])+String(p.suffix??'')
    if(!segment(v))reject('invalid_params')
    return v
  })
  const url=new URL('https://'+source.host+'/'+parts.join('/'))
  for(const [k,v] of Object.entries(source.query)){
    url.searchParams.set(k,typeof v==='string'?v:Object.hasOwn(v,'param')?String(params[v.param]):utcDate(now,v.dateOffsetDays))
  }
  if(url.hostname!==source.host||url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.href.length>2048)reject('invalid_destination')
  return url
}
function resolve(value,p){
  for(const key of p??[]){
    if((!plain(value)&&!Array.isArray(value))||!Object.hasOwn(value,key))return undefined
    value=value[key]
  }
  return value
}
export function projectData(root,projection){
  let nodes=0
  function apply(value,node){
    if(++nodes>2800)reject('projection_limit')
    const v=resolve(value,node.path)
    if(node.type==='object'){
      if(!plain(v))reject('provider_schema')
      return Object.fromEntries(Object.entries(node.fields).map(([key,child])=>[key,apply(v,child)]))
    }
    if(node.type==='array'){
      if(!Array.isArray(v)||v.length<(node.min??0))reject('provider_schema')
      return v.slice(0,node.limit).map(item=>apply(item,node.items))
    }
    if(v===undefined||v===null){if(node.nullable)return null;reject('provider_schema')}
    if(typeof v!==node.type||(node.type==='number'&&!Number.isFinite(v))||
      (node.type==='string'&&(Buffer.byteLength(v)>(node.maxLength??256)||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v))))reject('provider_schema')
    return v
  }
  const out=apply(root,projection)
  if(Buffer.byteLength(JSON.stringify(out))>MAX_DATA_BYTES)reject('projection_limit')
  return out
}
