// Offline static inspection of pinned polling settings and original variants.
// No execution, no URL requests, no credentials/URL/template text in results.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import yaml from 'js-yaml'
import {matchesMitText} from './inspect-source.mjs'
import {SHAPES,validateJob,RenderRejection} from '../lib/policy.mjs'
const KEY=/^[a-z0-9][a-z0-9_.-]{0,199}$/
const REPO=/^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/
const PATH=/^(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/
const HOST=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const SEG=/^[A-Za-z0-9_.-]{1,140}$/
const FIELD=/^[A-Za-z][A-Za-z0-9_-]{0,79}$/
const credential=/^(?:[a-z0-9]+[_-])*(?:api[_-]?key|access[_-]?token|refresh[_-]?token|token|auth(?:orization)?|secret|pass(?:word)?|client[_-]?id|username|user[_-]?name|cookie|session|email)(?:[_-][a-z0-9]+)*$/i
const EMPTY=new Set([undefined,null,false,'','false','no'])
const validPath=p=>typeof p==='string'&&PATH.test(p)&&!p.split('/').some(s=>['.','..'].includes(s))
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const git=(checkout,args,maxBuffer=256*1024)=>execFileSync('git',['-C',checkout,...args],{timeout:6000,maxBuffer,stdio:['ignore','pipe','ignore']})
export function validPinnedCandidate(r){
  return r?.status==='data_broker_required'&&r.strategy==='polling'&&r.hasTransforms===false&&r.requiresAuthorization===false&&
    typeof r.recipeId==='string'&&KEY.test(r.recipeId)&&typeof r.repository==='string'&&REPO.test(r.repository)&&!r.repository.endsWith('.git')&&
    !r.repository.endsWith('/.')&&!r.repository.endsWith('/..')&&typeof r.revision==='string'&&/^[a-f0-9]{40}$/.test(r.revision)&&
    r.license==='MIT'&&validPath(r.licensePath)&&typeof r.licenseSha256==='string'&&/^[a-f0-9]{64}$/.test(r.licenseSha256)&&
    (r.sourceDir==='.'||validPath(r.sourceDir))
}
const base=r=>({recipeId:r.recipeId,sourceRevision:r.revision,rightsReviewed:false,publishable:false})
export const pending=(r,reason)=>({...base(r),status:'pending_source_review',reason})
function scanUrl(raw,params){
  const flags=new Set(),expressions=[]
  if(typeof raw!=='string'||raw.length>2048||raw.includes('RMEXPR')||/{%-?|%}/.test(raw))return {valid:false,flags:['url_control_or_length'],expressions:0}
  const replaced=raw.replace(/{{-?\s*([\s\S]*?)\s*-?}}/g,(_,expr)=>{
    const index=expressions.length
    const simple=/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(expr)&&params.has(expr)
    const date=/^["']now["']\s*\|\s*date:\s*["']%s["']\s*\|\s*(?:minus|plus):\s*(?:0|86400)\s*\|\s*date:\s*["']%Y%m%d["']$/.test(expr)
    expressions.push(simple?'parameter':date?'utc_date':'derived')
    return 'RMEXPR'+index+'X'
  })
  if(expressions.length>24||/[{}\s\\]/.test(replaced))return {valid:false,flags:['unresolved_url'],expressions:expressions.length}
  const authority=replaced.match(/^https:\/\/([^/?#]+)(?:[/?#]|$)/)
  if(!authority)return {valid:false,flags:['non_https_or_invalid'],expressions:expressions.length}
  if(/RMEXPR/i.test(authority[1]))return {valid:false,flags:['dynamic_host'],expressions:expressions.length}
  let url
  try{url=new URL(replaced)}catch{return {valid:false,flags:['invalid_url'],expressions:expressions.length}}
  if(!HOST.test(url.hostname)||url.username||url.password||url.port||url.hash||url.hostname.endsWith('.local')||url.hostname.endsWith('.internal')||url.hostname.endsWith('.localhost'))return {valid:false,flags:['private_or_credential_destination'],expressions:expressions.length}
  const rawPath=replaced.slice(authority[0].endsWith('/')?authority[0].length-1:authority[0].length).split(/[?#]/)[0]
  if(url.hostname.length>253||url.pathname.split('/').length>18||url.pathname.endsWith('/')||rawPath.split('/').some(s=>s==='.'||s==='..'||/%2e/i.test(s)))flags.add('endpoint_shape_review')
  const token=/RMEXPR(\d+)X/g
  const paramsUsed=new Set()
  const kind=i=>{paramsUsed.add(Number(i));return expressions[Number(i)]}
  for(const seg of url.pathname.split('/').filter(Boolean)){
    const matches=[...seg.matchAll(token)]
    if(matches.length){
      const type=kind(matches[0][1])
      if(matches.length!==1||!/^RMEXPR\d+X(?:\.[A-Za-z0-9]{1,12})?$/.test(seg)||type!=='parameter')flags.add('path_template_review')
    }else if(!SEG.test(seg)||seg==='.'||seg==='..')flags.add('endpoint_shape_review')
  }
  const seen=new Set()
  for(const [key,value] of url.searchParams){
    if(credential.test(key))flags.add('credential_or_personal_parameter')
    if(!FIELD.test(key)||seen.has(key)||value.length>256)flags.add('query_shape_review')
    seen.add(key)
    const matches=[...value.matchAll(token)]
    if(matches.length){
      const type=kind(matches[0][1])
      if(matches.length!==1||!/^RMEXPR\d+X$/.test(value)||type==='derived')flags.add('query_template_review')
    }
  }
  if(seen.size>24||paramsUsed.size!==expressions.length)flags.add('query_shape_review')
  // Do not emit actual endpoint URLs, query values, expressions or field names.
  return {valid:true,flags:[...flags].sort(),expressions:expressions.length,host:url.hostname,hasDerived:expressions.includes('derived')}
}
export function classifyPollingSettings(settings){
  const flags=new Set(),params=new Set()
  if(!plain(settings)||settings.strategy!=='polling')return {status:'pending_source_review',reason:'strategy_changed'}
  const custom=Array.isArray(settings.custom_fields)?settings.custom_fields:[]
  for(const f of custom){
    if(!plain(f)||f.field_type==='author_bio'||typeof f.keyname!=='string')continue
    // "about" or other author-bio metadata never becomes a user parameter.
    if(FIELD.test(f.keyname))params.add(f.keyname)
    if(credential.test(f.keyname)||/password|secret|token/i.test(String(f.field_type??'')))flags.add('credential_or_personal_parameter')
  }
  if(settings.serverless_language||!EMPTY.has(settings.oauth_enabled))flags.add('authorization_or_transform')
  if(settings.polling_verb!=='get')flags.add('method_review')
  if(!EMPTY.has(settings.polling_body))flags.add('body_review')
  if(!EMPTY.has(settings.polling_headers)){
    const header=typeof settings.polling_headers==='string'?settings.polling_headers.trim():''
    // Only a single User-Agent header has an obvious noncredential purpose;
    // even that needs a provider-specific reviewed contact and policy.
    flags.add(/^user-agent\s*=[^\r\n]+$/i.test(header)?'user_agent_review':'header_or_credentials_review')
  }
  if(!EMPTY.has(settings.dark_mode)||!EMPTY.has(settings.no_screen_padding))flags.add('screen_options_review')
  const urls=typeof settings.polling_url==='string'&&settings.polling_url.length<=8192?settings.polling_url.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[]
  if(urls.length<1||urls.length>3)flags.add('source_count_review')
  const checks=urls.slice(0,3).map(s=>scanUrl(s,params))
  for(const c of checks)for(const f of c.flags)flags.add(f)
  // Raw URL parsing is intentionally conservative, and never policy approval.
  const destinationFlags=['dynamic_host','private_or_credential_destination','non_https_or_invalid','credential_or_personal_parameter','header_or_credentials_review','authorization_or_transform']
  let status
  if([...flags].some(f=>destinationFlags.includes(f)))status='credential_or_destination_review'
  else if(flags.size)status='contract_extension_review'
  else status='declarative_contract_candidate'
  return {status,flags:[...flags].sort(),configuredSources:urls.length,parsedSources:checks.filter(c=>c.valid).length,
    fixedHostCount:new Set(checks.filter(c=>c.valid).map(c=>c.host)).size,
    parameterCount:params.size,templateExpressions:checks.reduce((n,x)=>n+x.expressions,0)}
}
export function inspectPinnedPolling(r,checkout){
  if(!validPinnedCandidate(r))return pending(r,'invalid_pin')
  try{
    const remote=git(checkout,['config','--get','remote.origin.url'],4096).toString().trim().replace(/\.git$/,'').replace(/\/$/,'')
    if(remote.toLowerCase()!==r.repository.toLowerCase())return pending(r,'repository_mismatch')
    if(git(checkout,['cat-file','-t',r.revision],256).toString().trim()!=='commit')return pending(r,'revision_missing')
    const license=git(checkout,['cat-file','blob',r.revision+':'+r.licensePath])
    if(!matchesMitText(license)||createHash('sha256').update(license).digest('hex')!==r.licenseSha256)return pending(r,'license_digest')
    const prefix=r.sourceDir==='.'?'':r.sourceDir+'/'
    const paths=new Set(git(checkout,['ls-tree','-r','--name-only','-z',r.revision],1024*1024).toString().split('\0'))
    const read=name=>git(checkout,['cat-file','blob',r.revision+':'+prefix+name]).toString()
    const settings=yaml.load(read('settings.yml'),{schema:yaml.JSON_SCHEMA})
    const contract=classifyPollingSettings(settings)
    if(contract.status==='pending_source_review')return pending(r,contract.reason)
    const shared=paths.has(prefix+'shared.liquid')?read('shared.liquid'):''
    const variants=[]
    for(const shape of SHAPES){
      if(!paths.has(prefix+shape.variant+'.liquid')){variants.push({variant:shape.variant,status:'missing'});continue}
      try{
        const markup=read(shape.variant+'.liquid'),combined=shared+'\n'+markup
        const externalAssetReference=/(?:src\s*=|url\s*\(|href\s*=)\s*["']?\s*(?:https?:\/\/|\/\/|{{)/i.test(combined)
        const namedPartial=/{%-?\s*(?:template|render)\b/i.test(combined)
        const inlineSvg=/<svg\b/i.test(combined)
        const evidence={variant:shape.variant,externalAssetReference,namedPartial,inlineSvg}
        try{
          validateJob({version:1,recipeId:r.recipeId,sourceRevision:r.revision,strategy:'static',theme:'light',...shape,shared,markup})
          variants.push({...evidence,status:'structural_pass'})
        }catch(error){variants.push({...evidence,status:'blocked',reason:error instanceof RenderRejection?error.code:'layout_inspection_failed'})}
      }catch{variants.push({variant:shape.variant,status:'blocked',reason:'source_read_failed'})}
    }
    return {...base(r),...contract,variants}
  }catch{return pending(r,'source_inspection_failed')}
}
if(process.argv[1]?.endsWith('/polling-contract-inventory.mjs')){
  try{
    const rows=JSON.parse(process.argv[2]);if(!Array.isArray(rows)||rows.length>100)throw Error('invalid input')
    process.stdout.write(JSON.stringify(rows.map(r=>inspectPinnedPolling(r,process.argv[3]))))
  }catch{process.exitCode=1}
}
