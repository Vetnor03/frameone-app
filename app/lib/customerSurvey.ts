import { INTEGRATION_CATALOGUE } from '@/app/lib/integrations/catalog'

export const uses = ['Familiens avtaler og aktiviteter','Påminnelser og gjøremål','Handlelister og middagsplanlegging','Vær og nyheter','Hobbyer og fritidsinteresser','Smart hjem','Annet'] as const
export const rooms = ['Kjøkken','Stue','Gang / entré','Hjemmekontor','Soverom','Annet','Vet ikke'] as const
export const mounts = ['På veggen','På bord / benk','Begge deler','Vet ikke'] as const
export const customization = ['Ja','Kanskje, avhengig av pris','Nei','Vet ikke'] as const
export const accessories = ['Ekstra rammer','Ekstra passepartouter','Sesongkolleksjoner','Ingen'] as const
export const barriers = ['Pris','Manglende integrasjoner','Batteritid','Utseende eller størrelse','Usikker på hvor mye jeg ville brukt den','Personvern','Eventuelle abonnementskostnader','Ingenting spesielt','Annet'] as const
export const likelihood = ['Svært sannsynlig','Ganske sannsynlig','Usikker','Lite sannsynlig','Helt uaktuelt'] as const
export const futureApps = [{key:'apple-calendar',name:'Apple Kalender'},{key:'apple-reminders',name:'Apple Påminnelser'},{key:'homey',name:'Homey'},{key:'finn',name:'FINN'},{key:'unibet',name:'Unibet'}] as const
export const appKeys = [...INTEGRATION_CATALOGUE.map(a=>a.key),...futureApps.map(a=>a.key)]
export const frequencies = ['Flere ganger daglig','Daglig','Noen ganger i uken','Sjeldnere','Vet ikke'] as const
export const valueOptions = ['Flere integrasjoner med appene jeg bruker','Lengre batteritid','Større skjerm','Flere funksjoner','En ekstra ramme inkludert','Flere innlegg inkludert','Alle funksjoner uten abonnement','Lengre garanti','Annet','Allerede verdt prisen','Ingenting – prisen er for høy uansett','Vet ikke'] as const
export const valueExclusive = ['Allerede verdt prisen','Ingenting – prisen er for høy uansett','Vet ikke'] as const
export const initialAnswers = { uses: [] as string[],usesOther:'',primaryUse:'',frequency:'',room:'',roomOther:'',mount:'',apps:[] as string[],priority:'',missingApp:'',customization:'',accessories:[] as string[],goodValuePrice:'',stretchPrice:'',tooExpensivePrice:'',priceIntents:[] as string[],valueAdds:[] as string[],valueOther:'',valueIntent:'',barriers:[] as string[],barrierOther:'',feedback:'' }
export type Answers = typeof initialAnswers
// Proposed commercial test floor, not a promise of profitability or retail price.
export const surveyPrices = [4990,5990,6990,7990] as const
export const priceFields = ['goodValuePrice','stretchPrice','tooExpensivePrice'] as const
export const maxPriceQuestions = 3
export const priceSeedCount = 12
export function validPrice(value:unknown):value is string { return typeof value==='string'&&(value===''||(/^\d{1,6}$/.test(value)&&Number(value)<=100000)) }
export function requiredPrices(a:Record<typeof priceFields[number],unknown>) {
 return priceFields.every(key=>validPrice(a[key])&&a[key]!=='')
}
export function orderedPrices(a:Pick<Answers,typeof priceFields[number]>) {
 const values=priceFields.map(key=>a[key]).filter(v=>v!=='').map(Number)
 return values.every((v,i)=>i===0||v>=values[i-1])
}
export function likely(intent:string){return intent===likelihood[0]||intent===likelihood[1]}
export function startingPrice(a:Pick<Answers,typeof priceFields[number]>,seed:number):number {
 // One third independent randomized controls; two thirds adaptive with stable jitter.
 if(seed<4)return surveyPrices[seed]
 const target=a.stretchPrice!==''?Number(a.stretchPrice):a.goodValuePrice!==''?Number(a.goodValuePrice):a.tooExpensivePrice!==''?Number(a.tooExpensivePrice)-1000:5990
 const nearest=surveyPrices.reduce<number>((best,p,i)=>Math.abs(p-target)<Math.abs(surveyPrices[best]-target)?i:best,0)
 const jitter=[-1,0,0,1][seed%4]
 return surveyPrices[Math.max(0,Math.min(surveyPrices.length-1,nearest+jitter))]
}
export function pricingPath(a:Pick<Answers,typeof priceFields[number]>,seed:number,intents:readonly string[]) {
 const trials:{price:number,intent:string}[]=[]
 let next:number|null=startingPrice(a,seed)
 for(const intent of intents){
  if(next===null||!likelihood.some(v=>v===intent))return null
  trials.push({price:next,intent})
  const accepted=trials.filter(t=>likely(t.intent)).map(t=>t.price)
  const notAccepted=trials.filter(t=>!likely(t.intent)).map(t=>t.price)
  const low=accepted.length?Math.max(...accepted):0
  const high=notAccepted.length?Math.min(...notAccepted):Infinity
  const candidates=surveyPrices.filter(p=>p>low&&p<high)
  next=trials.length>=maxPriceQuestions||!candidates.length?null:candidates[Math.floor((candidates.length-1)/2)]
 }
 return {trials,next}
}
export function valuePrice(trials:readonly {price:number,intent:string}[]):number {
 const accepted=trials.filter(t=>likely(t.intent)).map(t=>t.price)
 const highest=accepted.length?Math.max(...accepted):0
 const rejected=trials.filter(t=>!likely(t.intent)&&t.price>highest).map(t=>t.price)
 if(rejected.length)return Math.min(...rejected)
 return surveyPrices.find(p=>p>highest)??surveyPrices[surveyPrices.length-1]
}
export function hasValueAdd(values:readonly string[]){return values.some(v=>!valueExclusive.some(e=>e===v))}
export function validateAnswers(raw:unknown,seed:number) {
 if(!Number.isInteger(seed)||seed<0||seed>=priceSeedCount)return null
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
 const a = raw as Record<string,unknown>
 const one=(key:string,opts:readonly string[])=> typeof a[key]==='string' && opts.includes(a[key])
 const many=(key:string,opts:readonly string[])=>Array.isArray(a[key]) && a[key].length<=opts.length && new Set(a[key]).size===a[key].length && a[key].every((v:unknown)=>typeof v==='string'&&opts.includes(v))
 const txt=(key:string,max:number)=>typeof a[key]==='string'&&(a[key] as string).length<=max
 if (!many('uses',uses)||!txt('primaryUse',100)||!one('frequency',['',...frequencies])||!one('room',rooms)||!one('mount',mounts)||!many('apps',appKeys)||!txt('priority',80)||!txt('missingApp',200)||!one('customization',customization)||!many('accessories',accessories)||!requiredPrices({goodValuePrice:a.goodValuePrice,stretchPrice:a.stretchPrice,tooExpensivePrice:a.tooExpensivePrice})||!Array.isArray(a.priceIntents)||a.priceIntents.length<1||a.priceIntents.length>maxPriceQuestions||!a.priceIntents.every(v=>typeof v==='string'&&likelihood.some(l=>l===v))||!many('valueAdds',valueOptions)||!one('valueIntent',['',...likelihood])||!many('barriers',barriers)||!txt('feedback',2000)) return null
 const optionalText=(key:string,max:number)=>a[key]===undefined||txt(key,max)
 if (!optionalText('usesOther',200)||!optionalText('roomOther',200)||!optionalText('valueOther',200)||!optionalText('barrierOther',200)) return null
 const v=a as Answers
 if (!orderedPrices(v)||(v.priority!==''&&!v.apps.includes(v.priority))||(v.primaryUse!==''&&!v.uses.includes(v.primaryUse))) return null
 if ((v.accessories.includes('Ingen')&&v.accessories.length>1)||(v.barriers.includes('Ingenting spesielt')&&v.barriers.length>1)) return null
 if(v.valueAdds.length>3||v.valueAdds.some(x=>valueExclusive.some(e=>e===x))&&v.valueAdds.length!==1)return null
 if(hasValueAdd(v.valueAdds)!==Boolean(v.valueIntent))return null
 const path=pricingPath(v,seed,v.priceIntents)
 if(!path||path.next!==null)return null
 const target=valuePrice(path.trials)
 return {version:3,uses:v.uses,usesOther:v.uses.includes('Annet')?(v.usesOther??'').trim():'',primaryUse:v.primaryUse,frequency:v.frequency,room:v.room,roomOther:v.room==='Annet'?(v.roomOther??'').trim():'',mount:v.mount,apps:v.apps,priority:v.priority,missingApp:v.missingApp.trim(),customization:v.customization,accessories:v.accessories,goodValuePrice:v.goodValuePrice===''?null:Number(v.goodValuePrice),stretchPrice:v.stretchPrice===''?null:Number(v.stretchPrice),tooExpensivePrice:v.tooExpensivePrice===''?null:Number(v.tooExpensivePrice),pricingArm:seed<4?'random-control':'adaptive',pricingSeed:seed,priceTrials:path.trials,valuePrice:target,valueBaselineIntent:path.trials.find(t=>t.price===target)?.intent??null,valueAdds:v.valueAdds,valueOther:v.valueAdds.includes('Annet')?(v.valueOther??'').trim():'',valueIntent:v.valueIntent||null,barriers:v.barriers,barrierOther:v.barriers.includes('Annet')?(v.barrierOther??'').trim():'',feedback:v.feedback.trim()}
}
