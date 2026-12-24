// Metadata / static markup inspection only. Does not render or execute any
// third-party code, fetch data/asset URLs, publish entries, or grant rights.
import { execFileSync } from 'node:child_process'
import yaml from 'js-yaml'
import { inspectPinnedSource } from './inspect-source.mjs'
import { SHAPES, validateJob, RenderRejection } from '../lib/policy.mjs'

const MAX_FILE_BYTES=256*1024
const MEDIA_RISK=/\b(lyrics?|songs?|spotify|lastfm|last\.fm|music|audio|soundtrack|albums?|youtube|podcasts?|quotes?|simpsons|comic|anime|manga|movies?|plex|pokemon|pokémon|pinball|wingspan|lego|pbs kids|against humanity|magic: the gathering)\b/i
const falseLike=v=>[undefined,null,false,'','false','no'].includes(v)
const safeGit=(checkout,args,maxBuffer=MAX_FILE_BYTES)=>execFileSync('git',['-C',checkout,...args],{
  timeout:6000,maxBuffer,stdio:['ignore','pipe','ignore'],
})
function pending(candidate,reason) {
  return {recipeId:candidate.key,repository:candidate.repository,status:'pending_source_review',reason,rightsReviewed:false,publishable:false}
}

export function inspectInventory(candidate,checkout) {
  const source=inspectPinnedSource(candidate,checkout)
  if(source.status!=='source_pinned')return {...source,repository:candidate.repository,rightsReviewed:false,publishable:false}
  const base={...source}
  const {revision,sourceDir}=source
  const prefix=sourceDir==='.'?'':sourceDir+'/'
  try {
    const paths=safeGit(checkout,['ls-tree','-r','--name-only','-z',revision],1024*1024).toString('utf8').split('\0').filter(Boolean)
    const files=new Set(paths)
    const read=(name)=>safeGit(checkout,['cat-file','blob',revision+':'+prefix+name]).toString('utf8')
    const settings=yaml.load(read('settings.yml'),{schema:yaml.JSON_SCHEMA})
    if(!settings||typeof settings!=='object')return {...base,status:'pending_source_review',reason:'invalid_recipe_settings'}
    const strategy=typeof settings.strategy==='string'&&['static','polling','webhook'].includes(settings.strategy)?settings.strategy:'unknown'
    const reported={...base,strategy,
      requestedFramework:typeof settings.framework_version==='string'&&/^\d+\.\d+\.\d+$/.test(settings.framework_version)?settings.framework_version:null,
      layoutVariants:SHAPES.filter(shape=>files.has(prefix+shape.variant+'.liquid')).map(shape=>shape.variant),
      requiresAuthorization:!falseLike(settings.oauth_enabled),
      hasTransforms: Boolean(settings.serverless_language)||paths.some(p=>p.startsWith(prefix)&&/(?:^|\/)(?:transform|serverless)\.(?:js|ts|rb|py|php)$/i.test(p)),
      hasAssetFiles:paths.some(p=>p.startsWith(prefix)&&/\.(?:png|jpe?g|gif|webp|avif|svg|woff2?|ttf|otf|mp3|wav|mp4|m4a|ogg)$/i.test(p)),
      hasAdditionalNotices:paths.some(p=>p.startsWith(prefix)&&/(?:^|\/)(?:NOTICE|COPYING|THIRD_PARTY_NOTICES|LICENSES)(?:\.|\/|$)/i.test(p)),
      requiredFieldsWithoutDefault:Array.isArray(settings.custom_fields)?settings.custom_fields.filter(f=>f&&typeof f==='object'&&f.field_type!=='author_bio'&&falseLike(f.optional)&&f.default===undefined).length:0,
    }
    if(MEDIA_RISK.test((candidate.name??'')+' '+candidate.key.replace(/[-_]/g,' ')))return {...reported,status:'media_rights_pending',reason:'media_source_rights_review'}
    if(strategy!=='static'||reported.requiresAuthorization||reported.hasTransforms)return {...reported,status:'data_broker_required'}
    if(!falseLike(settings.dark_mode)||!falseLike(settings.no_screen_padding))return {...reported,status:'static_review_required',reason:'unsupported_screen_options'}
    // Do not import raw static_data/defaults into the host or automatically
    // run markup. Only read static layout text from the pinned code to apply
    // the already-bounded engine's non-executing structural checks.
    const shared=files.has(prefix+'shared.liquid')?read('shared.liquid'):''
    const variants=[]
    for(const shape of SHAPES) {
      if(!files.has(prefix+shape.variant+'.liquid')){variants.push({variant:shape.variant,status:'missing'});continue}
      try {
        const markup=read(shape.variant+'.liquid')
        validateJob({version:1,recipeId:candidate.key,sourceRevision:revision,strategy:'static',theme:'light',
          ...shape,shared,markup})
        // URLs/embedded images are rights-review evidence only; no request is made.
        const assetRefs=/(?:src\s*=|url\s*\(|data:image\/|<svg\b|https?:\/\/)/i.test(shared+'\n'+markup)
        variants.push({variant:shape.variant,status:'preflight_pass',assetRefs})
      } catch(error) {
        variants.push({variant:shape.variant,status:'blocked',reason:error instanceof RenderRejection?error.code:'source_read_failed'})
      }
    }
    return {...reported,status:variants.some(v=>v.status==='preflight_pass')?'static_candidate':'static_review_required',variants}
  }catch{return {...base,status:'pending_source_review',reason:'inventory_read_failed'}}
}

if (process.argv[1]?.endsWith('/source-inventory.mjs')) {
  try {
    const candidates=JSON.parse(process.argv[2])
    const checkout=process.argv[3]
    if(!Array.isArray(candidates)||candidates.length>100||typeof checkout!=='string')throw Error('invalid input')
    const results=candidates.map(candidate=>inspectInventory(candidate,checkout))
    process.stdout.write(JSON.stringify(results))
  } catch {process.exitCode=1}
}
