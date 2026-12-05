import { Resend } from 'resend'
import type { SupabaseClient } from '@supabase/supabase-js'
import { INTEGRATION_CATALOGUE } from '@/app/lib/integrations/catalog'
import { futureApps, likely, surveyPrices, valueOptions } from '@/app/lib/customerSurvey'

// Server-only recipient; never accept an address from a survey submission.
import { SURVEY_ADMIN_EMAIL } from '@/app/lib/contactEmail'
export { SURVEY_ADMIN_EMAIL }
type Answer = Record<string, unknown>
const object = (v:unknown):Answer => v && typeof v==='object' && !Array.isArray(v) ? v as Answer : {}
const strings = (v:unknown):string[] => Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[]
const label = (v:unknown):string => typeof v==='string'&&v.trim()?v:'Ikke besvart'
const amount = (v:unknown):v is number => typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100000
const nok = (v:unknown):string => amount(v)?Math.round(v).toLocaleString('nb-NO')+' kr':'–'
const list = (v:unknown):string => strings(v).join(', ')||'Ikke besvart'
const names = new Map<string,string>([...INTEGRATION_CATALOGUE.map(a=>[a.key,a.name.no] as [string,string]),...futureApps.map(a=>[a.key,a.name] as [string,string])])
const appName=(key:string)=>names.get(key)||key
const trialRows = (a:Answer) => Array.isArray(a.priceTrials)?a.priceTrials.map(object).filter(t=>surveyPrices.some(p=>p===t.price)&&typeof t.intent==='string'):[]
const top = (answers:Answer[],key:string,allowed?:readonly string[]) => {
 const counts=new Map<string,number>()
 for(const a of answers)for(const v of new Set(strings(a[key])))if(!allowed||allowed.includes(v))counts.set(v,(counts.get(v)||0)+1)
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'nb')).slice(0,3)
}
const priceStats=(rows:Answer[],key:string)=>{
 const values=rows.map(r=>r[key]).filter(amount).sort((a,b)=>a-b)
 if(!values.length)return '– (n=0)'
 const mid=Math.floor(values.length/2)
 const median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2
 return nok(values.reduce((a,b)=>a+b,0)/values.length)+' i snitt · median '+nok(median)+' (n='+values.length+')'
}
export function buildSurveyAdminRecap(latest:unknown,completedRows:readonly {answers:unknown}[]|null){
 const a=object(latest)
 const rows=completedRows?.map(r=>object(r.answers))??[]
 // Only comparable version 3 thresholds and observed trials; no imputation or pooling older designs.
 const comparable=rows.filter(r=>r.version===3)
 const trials=trialRows(a)
 const selected=strings(a.valueAdds)
 const paired=comparable.filter(r=>typeof r.valueBaselineIntent==='string'&&typeof r.valueIntent==='string')
 const uplift=paired.filter(r=>!likely(String(r.valueBaselineIntent))&&likely(String(r.valueIntent))).length
 const lines=[
  'NY BESVARELSE · RE:MIND',
  '',
  'PRIS – NYTT SVAR',
  'Godt kjøp: '+nok(a.goodValuePrice),
  'Dyr, men vurderes: '+nok(a.stretchPrice),
  'For dyr: '+nok(a.tooExpensivePrice),
  ...trials.map(t=>nok(t.price)+': '+label(t.intent)),
  '',
  'HVA KUNNE ØKT VERDIEN? · '+nok(a.valuePrice),
  'Valgte forbedringer: '+(selected.join(', ')||'Ikke besvart'),
  ...(typeof a.valueOther==='string'&&a.valueOther.trim()?['Annet: '+a.valueOther]:[]),
  'Kjøpsinteresse før: '+(a.valueBaselineIntent?label(a.valueBaselineIntent):'Ikke testet ved denne prisen'),
  'Med forbedringene: '+label(a.valueIntent),
  '',
  'OPPDATERT MARKEDSOVERSIKT',
 ]
 if(completedRows===null)lines.push('Kunne ikke hente fullstendig statistikk akkurat nå.')
 else{
  lines.push('Fullførte kundesvar: '+rows.length+' · sammenlignbar prisversjon: '+comparable.length,
   'Godt kjøp: '+priceStats(comparable,'goodValuePrice'),
   'Dyr, men vurderes: '+priceStats(comparable,'stretchPrice'),
   'For dyr: '+priceStats(comparable,'tooExpensivePrice'),
   '',
   'Kjøpsinteresse per faktisk testet pris (svært/ganske sannsynlig):')
  for(const price of surveyPrices){
   const observed=comparable.flatMap(trialRows).filter(t=>t.price===price)
   const control=comparable.filter(r=>r.pricingArm==='random-control').map(r=>trialRows(r)[0]).filter(t=>t?.price===price)
   const count=(items:Answer[])=>items.filter(t=>likely(String(t.intent))).length+'/'+items.length
   lines.push(nok(price)+': '+count(observed)+' positive · uavhengig førstepris: '+count(control))
  }
  const topValues=top(comparable,'valueAdds',valueOptions.filter(v=>!['Allerede verdt prisen','Ingenting – prisen er for høy uansett','Vet ikke','Annet'].includes(v)))
  lines.push('Mest ønskede forbedringer: '+(topValues.map(([v,n])=>v+' ('+n+')').join(', ')||'Ingen ennå'),
   'Merverdi: '+uplift+'/'+paired.length+' gikk fra ikke-positiv til positiv kjøpsinteresse ved samme pris.',
   'Små utvalg og adaptive priser: tallene er indikasjoner, ikke en salgsprognose.')
 }
 lines.push('','PRODUKTINNSIKT – NYTT SVAR',
  'Bruksområder: '+list(a.uses),
  'Viktigst: '+(typeof a.primaryUse==='string'&&a.primaryUse?a.primaryUse:strings(a.uses).length===1?strings(a.uses)[0]:'Ikke besvart'),
  'Forventet bruk: '+label(a.frequency),
  'Plassering: '+label(a.room)+' · '+label(a.mount),
  'Integrasjoner: '+(strings(a.apps).map(appName).join(', ')||'Ingen valgt'),
  'Viktigste app: '+(typeof a.priority==='string'&&a.priority?appName(a.priority):'Ikke besvart'),
  'Savnet app: '+label(a.missingApp),
  'Tilpasning: '+label(a.customization),
  'Ekstrautstyr: '+list(a.accessories).replaceAll('passepartouter','innlegg'),
  'Kjøpsbarrierer: '+list(a.barriers),
  ...(typeof a.barrierOther==='string'&&a.barrierOther.trim()?['Annen barriere: '+a.barrierOther]:[]),
  'Kommentar: '+label(a.feedback),
  '',
  'Internt · Testadressen er ekskludert. Ikke videresend personlige fritekstsvar.')
 const subject=completedRows===null?'RE:MIND · Nytt kundesvar':'RE:MIND · Nytt kundesvar #'+rows.length+' · vurderer '+nok(a.stretchPrice)
 return {subject,text:lines.join('\n')}
}
export async function sendSurveyAdminNotification(db:SupabaseClient,email:string,answers:unknown):Promise<void>{
 if(email.trim().toLowerCase()===SURVEY_ADMIN_EMAIL)return
 try{
  const apiKey=process.env.RESEND_API_KEY
  if(!apiKey){console.error('[customer-survey] Admin notification unavailable: RESEND_API_KEY missing.');return}
  const {data,error,count}=await db.from('customer_survey_2026').select('answers',{count:'exact'}).not('completed_at','is',null).neq('email',SURVEY_ADMIN_EMAIL)
  // Do not silently publish partial aggregates if the Data API row limit is reached.
  const complete=!error&&data&&count===data.length?data:null
  const recap=buildSurveyAdminRecap(answers,complete)
  const result=await new Resend(apiKey).emails.send({from:'RE:MIND <login@re-mind.no>',to:[SURVEY_ADMIN_EMAIL],subject:recap.subject,text:recap.text})
  if(result.error||!result.data?.id)console.error('[customer-survey] Admin notification failed.')
 }catch{
  console.error('[customer-survey] Admin notification failed.')
 }
}
