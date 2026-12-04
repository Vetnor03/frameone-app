import { INTEGRATION_CATALOGUE } from '@/app/lib/integrations/catalog'

export const uses = ['Familiens avtaler og aktiviteter','Påminnelser og gjøremål','Handlelister og middagsplanlegging','Vær og nyheter','Hobbyer og fritidsinteresser','Smart hjem','Annet'] as const
export const rooms = ['Kjøkken','Stue','Gang / entré','Hjemmekontor','Soverom','Annet','Vet ikke'] as const
export const mounts = ['På veggen','På bord / benk','Begge deler','Vet ikke'] as const
export const customization = ['Ja','Kanskje, avhengig av pris','Nei','Vet ikke'] as const
export const accessories = ['Ekstra rammer','Ekstra passepartouter','Sesongkolleksjoner','Ingen'] as const
export const barriers = ['Pris','Manglende integrasjoner','Batteritid','Utseende eller størrelse','Usikker på hvor mye jeg ville brukt den','Personvern','Eventuelle abonnementskostnader','Ingenting spesielt'] as const
export const likelihood = ['Svært sannsynlig','Ganske sannsynlig','Usikker','Lite sannsynlig','Helt uaktuelt'] as const
export const futureApps = [{key:'apple-calendar',name:'Apple Kalender'},{key:'apple-reminders',name:'Apple Påminnelser'},{key:'homey',name:'Homey'},{key:'finn',name:'FINN'},{key:'unibet',name:'Unibet'}] as const
export const appKeys = [...INTEGRATION_CATALOGUE.map(a=>a.key),...futureApps.map(a=>a.key)]
export const initialAnswers = { uses: [] as string[],usesOther:'',room:'',roomOther:'',mount:'',apps:[] as string[],priority:'',missingApp:'',customization:'',accessories:[] as string[],expectedPrice:'',purchase5999:'',followup:'',barriers:[] as string[],feedback:'' }
export type Answers = typeof initialAnswers
export function followupPrice(answer:string) { return likelihood.slice(0,2).some(v=>v===answer) ? 6999 : 4999 }
export function validateAnswers(raw:unknown) {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
 const a = raw as Record<string,unknown>
 const one=(key:string,opts:readonly string[])=> typeof a[key]==='string' && opts.includes(a[key])
 const many=(key:string,opts:readonly string[])=>Array.isArray(a[key]) && a[key].length<=opts.length && new Set(a[key]).size===a[key].length && a[key].every((v:unknown)=>typeof v==='string'&&opts.includes(v))
 const txt=(key:string,max:number)=>typeof a[key]==='string'&&(a[key] as string).length<=max
 if (!many('uses',uses)||!one('room',rooms)||!one('mount',mounts)||!many('apps',appKeys)||!txt('priority',80)||!txt('missingApp',200)||!one('customization',customization)||!many('accessories',accessories)||!txt('expectedPrice',6)||!one('purchase5999',likelihood)||!one('followup',likelihood)||!many('barriers',barriers)||!txt('feedback',2000)) return null
 const optionalText=(key:string,max:number)=>a[key]===undefined||txt(key,max)
 if (!optionalText('usesOther',200)||!optionalText('roomOther',200)) return null
 const v=a as Answers
 if ((v.apps.length>0&&!v.apps.includes(v.priority))||(!v.apps.length&&v.priority)|| (v.expectedPrice!==''&&(!/^\d{1,6}$/.test(v.expectedPrice)||Number(v.expectedPrice)>100000))) return null
 if ((v.accessories.includes('Ingen')&&v.accessories.length>1)||(v.barriers.includes('Ingenting spesielt')&&v.barriers.length>1)) return null
 return {version:1,uses:v.uses,usesOther:v.uses.includes('Annet')?(v.usesOther??'').trim():'',room:v.room,roomOther:v.room==='Annet'?(v.roomOther??'').trim():'',mount:v.mount,apps:v.apps,priority:v.priority,missingApp:v.missingApp.trim(),customization:v.customization,accessories:v.accessories,expectedPrice:v.expectedPrice===''?null:Number(v.expectedPrice),purchase5999:v.purchase5999,followupPrice:followupPrice(v.purchase5999),followup:v.followup,barriers:v.barriers,feedback:v.feedback.trim()}
}
