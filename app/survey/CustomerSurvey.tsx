'use client'
import { Fragment, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { CONTACT_EMAIL } from '@/app/lib/contactEmail'
import ConnectAppLogo from '@/app/components/ConnectAppLogo'
import { INTEGRATION_CATALOGUE } from '@/app/lib/integrations/catalog'
import { initialAnswers, uses, rooms, mounts, customization, accessories, barriers, likelihood, futureApps, requiredPrices, orderedPrices, pricingPath, valuePrice, valueOptions, valueExclusive, hasValueAdd, frequencies, priceSeedCount } from '@/app/lib/customerSurvey'
import type { Answers } from '@/app/lib/customerSurvey'

const inputClass='w-full rounded-xl border border-[#cec9bf] bg-white px-4 py-3 text-base text-[#252720] focus:outline-none focus:ring-2 focus:ring-[#526653]'
const btn='rounded-xl bg-[#303c30] px-5 py-3 font-medium text-white disabled:opacity-40'
const photos=[['/pilot-materials/combinations/OakGreen.jpg','Vår'],['/pilot-materials/combinations/WalnutBeige.jpg','Høst'],['/pilot-materials/combinations/OakRed.jpg','Jul']]
const steps=['Bruksområde','Plassering','Montering','Connect','Tilpasning','Ekstrautstyr','Pris','Kjøpsinteresse','Merverdi','Kjøpsbarrierer','Dine ønsker','Bekreft svarene']
export default function CustomerSurvey(){
 const [step,setStep]=useState(-1),[a,setA]=useState<Answers>(initialAnswers),[search,setSearch]=useState(''),[email,setEmail]=useState(''),[ticket,setTicket]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[done,setDone]=useState(false),[already,setAlready]=useState(false)
 const [confirmationEmailSent,setConfirmationEmailSent]=useState<boolean|null>(null)
 const [pricingSeed,setPricingSeed]=useState<number|null>(null)
 const [trialIntent,setTrialIntent]=useState('')
 const path=pricingSeed===null?null:pricingPath(a,pricingSeed,a.priceIntents)
 const target=path&&path.trials.length?valuePrice(path.trials):null
 const contentRef=useRef<HTMLDivElement>(null)
 const pageRef=useRef<HTMLElement>(null)
 const [keyboardOpen,setKeyboardOpen]=useState(false)
 useEffect(()=>{
  const viewport=window.visualViewport
  let restingHeight=viewport?.height??window.innerHeight
  let keyboard=false
  let frame=0
  const reveal=()=>{
   const field=document.activeElement
   const container=contentRef.current
   if(!keyboard||!(field instanceof HTMLElement)||!container?.contains(field))return
   const bounds=container.getBoundingClientRect()
   const target=field.getBoundingClientRect()
   if(target.bottom>bounds.bottom-12)container.scrollTop+=target.bottom-bounds.bottom+12
   else if(target.top<bounds.top+12)container.scrollTop+=target.top-bounds.top-12
  }
  const resize=()=>{
   const height=viewport?.height??window.innerHeight
   const field=document.activeElement
   const editing=field instanceof HTMLElement&&!!pageRef.current?.contains(field)&&field.matches('input:not([type=radio]):not([type=checkbox]), textarea')
   if(!editing&&!keyboard)restingHeight=height
   // Keep the compact layout until the keyboard actually closes, including during submit.
   keyboard=(editing||keyboard)&&restingHeight-height>120
   if(!keyboard&&!editing)restingHeight=height
   if(height>0)pageRef.current?.style.setProperty('--survey-viewport-height',`${Math.floor(height)}px`)
   pageRef.current?.style.setProperty('--survey-viewport-top',`${viewport?.offsetTop??0}px`)
   setKeyboardOpen(keyboard)
   cancelAnimationFrame(frame)
   frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(reveal)})
  }
  resize()
  viewport?.addEventListener('resize',resize)
  viewport?.addEventListener('scroll',resize)
  window.addEventListener('resize',resize)
  document.addEventListener('focusin',resize)
  document.addEventListener('focusout',resize)
  return ()=>{
   cancelAnimationFrame(frame)
   viewport?.removeEventListener('resize',resize)
   viewport?.removeEventListener('scroll',resize)
   window.removeEventListener('resize',resize)
   document.removeEventListener('focusin',resize)
   document.removeEventListener('focusout',resize)
  }
 },[])
 useEffect(()=>{
  if(!keyboardOpen&&step===-1)contentRef.current?.scrollTo({top:0,behavior:'instant'})
 },[keyboardOpen,step])
 useEffect(()=>{contentRef.current?.scrollTo({top:0,behavior:'instant'})},[step,done,a.priceIntents.length])
 const set=<K extends keyof Answers>(key:K,value:Answers[K])=>setA(old=>({...old,[key]:value,...(key==='room'&&value!=='Annet'?{roomOther:''}:{})}))
 const toggle=(key:'uses'|'apps'|'accessories'|'barriers',value:string,exclusive?:string)=>setA(old=>{
  const prev=old[key]; const next=prev.includes(value)?prev.filter(v=>v!==value):value===exclusive?[value]:[...prev.filter(v=>v!==exclusive),value]
  return {...old,[key]:next,...(key==='apps'&&!next.includes(old.priority)?{priority:''}:{}),...(key==='uses'&&!next.includes('Annet')?{usesOther:''}:{}),...(key==='uses'&&!next.includes(old.primaryUse)?{primaryUse:''}:{}),...(key==='barriers'&&!next.includes('Annet')?{barrierOther:''}:{})}
 })
 const options=(key:'room'|'mount'|'customization'|'valueIntent'|'priority',items:readonly string[])=> <div className="grid gap-[clamp(0.375rem,1.15cqh,0.75rem)]">{items.map(v=><Fragment key={v}><label className={'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 min-h-[clamp(2.75rem,8.5cqh,3.75rem)] text-sm sm:text-base '+(a[key]===v?'border-[#526653] bg-[#e4e9df]':'border-[#ded9d0] bg-white')}><input type="radio" name={key} checked={a[key]===v} onChange={()=>set(key,v)} className="accent-[#526653]"/><span>{v}</span></label>{key==='room'&&v==='Annet'&&a.room==='Annet'&&otherField('roomOther')}</Fragment>)}</div>
 const checks=(key:'uses'|'accessories'|'barriers',items:readonly string[],exclusive?:string)=><div className="grid gap-[clamp(0.375rem,1.15cqh,0.75rem)]">{items.map(v=><Fragment key={v}><label className={'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 min-h-[clamp(2.75rem,8.5cqh,3.75rem)] text-sm sm:text-base '+(a[key].includes(v)?'border-[#526653] bg-[#e4e9df]':'border-[#ded9d0] bg-white')}><input type="checkbox" checked={a[key].includes(v)} onChange={()=>toggle(key,v,exclusive)} className="accent-[#526653]"/>{key==='accessories'&&v==='Ekstra passepartouter'?'Ekstra innlegg':v}</label>{key==='uses'&&v==='Annet'&&a.uses.includes('Annet')&&otherField('usesOther')}{key==='barriers'&&v==='Annet'&&a.barriers.includes('Annet')&&otherField('barrierOther')}</Fragment>)}</div>
 const otherField=(key:'usesOther'|'roomOther'|'valueOther'|'barrierOther')=><label className="block space-y-1 pb-1 pl-3"><span className="text-sm">Spesifiser gjerne (valgfritt)</span><input className={inputClass} maxLength={200} value={a[key]} onChange={e=>set(key,e.target.value)} placeholder="Skriv her …"/></label>
 const q=(title:string,body:React.ReactNode,desc?:string)=><section className={(keyboardOpen?'flex flex-col justify-start':'flex min-h-full flex-col justify-center')+' gap-[clamp(0.75rem,2.5cqh,1.5rem)]'}><h1 className="text-[clamp(1.4rem,5cqh,2rem)] font-medium leading-tight tracking-tight">{title}</h1>{desc&&<p className="text-sm text-[#62675e]">{desc}</p>}{body}</section>
 const go=(n:number)=>{setErr('');setStep(n)}
 const next=()=>{
  if(step===7&&pricingSeed!==null&&trialIntent){
   const intents=[...a.priceIntents,trialIntent]
   const nextPath=pricingPath(a,pricingSeed,intents)
   if(!nextPath)return
   setA(old=>({...old,priceIntents:intents}))
   setTrialIntent('')
   if(nextPath.next===null)go(8)
   return
  }
  go(step+1)
 }
 const toggleValue=(v:string)=>setA(old=>{
  const exclusive=valueExclusive.some(e=>e===v)
  const selected=old.valueAdds.includes(v)
  const values=selected?old.valueAdds.filter(x=>x!==v):exclusive?[v]:[...old.valueAdds.filter(x=>!valueExclusive.some(e=>e===x)),v].slice(0,3)
  return {...old,valueAdds:values,valueOther:values.includes('Annet')?old.valueOther:'',valueIntent:''}
 })
 const canNext=step===1?!!a.room:step===2?!!a.mount:step===4?!!a.customization:step===6?requiredPrices(a)&&orderedPrices(a)&&pricingSeed!==null:step===7?!!trialIntent:step===8?!hasValueAdd(a.valueAdds)||!!a.valueIntent:true
 async function request(action:'start'|'complete'){
  setBusy(true);setErr('')
  try{const res=await fetch('/api/customer-survey',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,email,...(action==='complete'?{ticket,answers:a}:{})})});const data=await res.json();if(!res.ok)throw Error(data.error||'Prøv igjen.');if(action==='start'&&!data.alreadyCompleted){if(!Number.isInteger(data.pricingSeed)||data.pricingSeed<0||data.pricingSeed>=priceSeedCount)throw Error('Start undersøkelsen på nytt.');setPricingSeed(data.pricingSeed);setA(initialAnswers);setTrialIntent('');setTicket(data.ticket);go(0)}else{setAlready(!!data.alreadyCompleted);setConfirmationEmailSent(typeof data.confirmationEmailSent==='boolean'?data.confirmationEmailSent:null);setDone(true)}}catch(e){setErr(e instanceof Error?e.message:'Prøv igjen.')}finally{setBusy(false)}
 }
 const apps=[...INTEGRATION_CATALOGUE.map(app=>({key:app.key,name:app.name.no,logo:app.key})),...futureApps.map(app=>({...app,logo:null}))].sort((x,y)=>x.name.localeCompare(y.name,'nb'))
 return <main ref={pageRef} lang="nb" data-keyboard-open={keyboardOpen} className={'customer-survey-page flex min-h-0 flex-col bg-[#f3f1ec] px-4 text-[#252720] [color-scheme:light] sm:px-6 '+(keyboardOpen?'fixed inset-x-0 z-50 top-[var(--survey-viewport-top,0px)] h-[var(--survey-viewport-height,100dvh)] pt-[env(safe-area-inset-top)]':'h-[calc(var(--survey-viewport-height,100dvh)_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom))]')}>
 <header className={'mx-auto h-[clamp(2.75rem,7dvh,4rem)] w-full max-w-5xl shrink-0 items-center justify-between border-b border-black/10 '+(keyboardOpen?'hidden':'flex')}><span className="text-xl font-semibold tracking-[.16em]">RE:MIND</span><span className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#696b63]">Kundeundersøkelse</span></header>
 <div className={'mx-auto flex w-full min-h-0 flex-1 flex-col gap-[clamp(0.5rem,1.5dvh,1rem)] pt-3 pb-[clamp(0.5rem,2dvh,1.25rem)] '+(step<0||done?'max-w-5xl':'max-w-xl')}>
 {step>=0&&!done&&<div aria-label="Fremdrift" className="shrink-0 space-y-1"><div className="flex justify-between text-xs text-[#62675e]"><span>{steps[step]}</span><span>{step+1} av {steps.length}</span></div><div className="h-1.5 rounded-full bg-[#ded9d0]"><div className="h-full rounded-full bg-[#526653] transition-all" style={{width:((step+1)/steps.length*100)+'%'}}/></div></div>}
 <div ref={contentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [container-type:size] py-1">
 {(done||step===-1)?<section className={'mx-auto flex w-full max-w-xl flex-col gap-[clamp(0.75rem,2.5cqh,1.5rem)] '+(keyboardOpen?'':'min-h-full lg:max-w-none lg:grid lg:grid-cols-2 lg:items-center lg:gap-12')}>
 <div className={'relative mx-auto min-h-[clamp(7rem,24cqh,14rem)] w-full max-w-lg flex-1 lg:aspect-[9/7] lg:min-h-0 lg:max-w-none '+(keyboardOpen?'hidden':'')}>
 <Image src="/pilot-materials/survey-ukeplan.webp.PNG" alt="RE:MIND i valnøttramme med mørkt innlegg og eksempel på ukeplan" fill sizes="(min-width: 1024px) 480px, (min-width: 640px) 512px, 100vw" className="rounded-2xl object-contain" priority/>

 </div>
 <div className="flex shrink-0 flex-col gap-[clamp(0.75rem,2.5cqh,1.5rem)] pb-2">
 {done?<><h1 className="text-[clamp(1.8rem,5cqh,3rem)] font-medium tracking-tight">Tusen takk!</h1><p>{already?'Du har allerede svart. Fordelen din er registrert.':'Svarene dine er lagret! Du får et ekstra innlegg gratis ved første kjøp.'}</p><p>Fordelen er knyttet til e-postadressen din.</p>{confirmationEmailSent===true&&<p className="text-sm">Vi har sendt en bekreftelse til e-postadressen din.</p>}{confirmationEmailSent===false&&<p className="text-sm">Vi kunne ikke sende bekreftelsesmailen akkurat nå, men svarene og fordelen din er registrert.</p>}</>:<>
 <p className={'text-xs uppercase tracking-[.18em] text-[#687363] '+(keyboardOpen?'hidden':'')}>5–7 minutter · Kun for inviterte</p>
 <h1 className="text-[clamp(1.6rem,5cqh,2.75rem)] font-medium leading-tight tracking-tight">Bli med å forme RE:MIND.</h1>
 <p className={keyboardOpen?'hidden':undefined}>Fortell oss hva som er viktig for deg – fra apper og design til pris.</p><p className={'text-xs text-[#62675e] '+(keyboardOpen?'hidden':'')}>Bildet viser et eksempel på en mulig fremtidig skoleintegrasjon.</p>
 <p className={keyboardOpen?'hidden':undefined}>Som takk får du et ekstra innlegg gratis ved første kjøp. Ingen kjøpsplikt.</p>
 <form className="space-y-[clamp(0.625rem,2cqh,1rem)]" onSubmit={e=>{e.preventDefault();request('start')}}><label className="block space-y-2"><span className="text-sm font-medium">Din registrerte e-postadresse</span><input type="email" required autoComplete="email" className={inputClass} maxLength={254} value={email} onChange={e=>{setEmail(e.target.value);setTicket('');setPricingSeed(null);setTrialIntent('');setA(initialAnswers);setErr('')}} placeholder="din@epost.no"/></label><button className={btn+' w-full'} disabled={busy||!email}>{busy?'Sjekker …':'Start undersøkelsen'}</button>{err&&<p role="alert" className="rounded-lg bg-[#f7e0dc] p-3 text-sm text-[#7a3027]">{err}</p>}</form>
 </>}
 </div>
 </section>:<>
 {step===0&&q('Hva ville du brukt RE:MIND til?',<>{checks('uses',uses)}{a.uses.length>1&&<label className="block space-y-1"><span className="text-sm font-medium">Hva er viktigst for deg? (valgfritt)</span><select className={inputClass} value={a.primaryUse} onChange={e=>set('primaryUse',e.target.value)}><option value="">Ingen valgt</option>{a.uses.map(v=><option key={v}>{v}</option>)}</select></label>}<label className="block space-y-1"><span className="text-sm font-medium">Hvor ofte tror du at du ville sett på RE:MIND? (valgfritt)</span><select className={inputClass} value={a.frequency} onChange={e=>set('frequency',e.target.value)}><option value="">Velg gjerne</option>{frequencies.map(v=><option key={v}>{v}</option>)}</select></label></>,'Velg alle som passer.')}
 {step===1&&q('Hvor ville du plassert RE:MIND?',options('room',rooms))}
 {step===2&&q('Vegg eller bord?',options('mount',mounts))}
 {step===3&&q('Hvilke apper ville du koblet til?',<><input className={inputClass} placeholder="Søk etter app" value={search} onChange={e=>setSearch(e.target.value)}/><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{apps.filter(app=>app.name.toLowerCase().includes(search.toLowerCase())).map(app=><button type="button" aria-pressed={a.apps.includes(app.key)} key={app.key} onClick={()=>toggle('apps',app.key)} className={'flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs sm:text-sm '+(a.apps.includes(app.key)?'border-[#526653] bg-[#e4e9df]':'border-[#ded9d0] bg-white')}>{app.logo?<ConnectAppLogo appKey={app.logo}/>:<span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e6e2d9] text-xs font-semibold">{app.name.slice(0,2)}</span>}<span>{app.name}</span>{a.apps.includes(app.key)&&<span className="text-xs">✓ Valgt</span>}</button>)}</div><p className="text-xs text-[#62675e]">{a.apps.length} valgt · Du kan også velge ingen.</p>{a.apps.length>0&&<label className="block space-y-2"><span>Hvilken er viktigst? (valgfritt)</span><select className={inputClass} value={a.priority} onChange={e=>set('priority',e.target.value)}><option value="">Ingen valgt</option>{apps.filter(app=>a.apps.includes(app.key)).map(app=><option key={app.key} value={app.key}>{app.name}</option>)}</select></label>}<label className="block space-y-2"><span>Savner du en app? (valgfritt)</span><input className={inputClass} maxLength={200} value={a.missingApp} onChange={e=>set('missingApp',e.target.value)}/></label></>,'Velg gjerne fremtidige integrasjoner også. Tilgjengelighet ved lansering er ikke garantert.')}
 {step===4&&q('Ville du endret utseendet gjennom året?',<><div className="grid grid-cols-3 gap-2">{photos.map(([src,label])=><figure key={src}><Image src={src} alt={'RE:MIND – '+label} width={600} height={450} className="h-auto w-full rounded-lg"/><figcaption className="mt-1 text-center text-xs">{label}</figcaption></figure>)}</div>{options('customization',customization)}</>,'Bytte ramme eller innlegg etter sesong.')}
 {step===5&&q('Hvilket ekstrautstyr ville du kjøpt?',checks('accessories',accessories,'Ingen'))}
 {step===6&&q('Hva synes du RE:MIND er verdt?',<div className="grid gap-3">{([{key:'goodValuePrice',label:'Ved hvilken pris ville du opplevd RE:MIND som et godt kjøp?'},{key:'stretchPrice',label:'Ved hvilken pris ville du syntes RE:MIND var dyr, men fortsatt vurdert å kjøpe den?'},{key:'tooExpensivePrice',label:'Ved hvilken pris ville RE:MIND vært for dyr til at du ville vurdert et kjøp?'}] as const).map(({key,label})=><label key={key} className="block space-y-1"><span className="text-sm font-medium">{label}</span><div className="relative"><input className={inputClass+' pr-12'} type="text" inputMode="numeric" pattern="[0-9]*" required maxLength={6} value={a[key]} onChange={e=>set(key,e.target.value.replace(/[^0-9]/g,''))} placeholder="Beløp"/><span aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#62675e]">kr</span></div></label>)}<p className="text-xs text-[#62675e]">Fyll ut alle tre beløpene ut fra din egen vurdering. På neste side vises en eksempelpris.</p>{!orderedPrices(a)&&<p role="alert" className="text-sm text-[#7a3027]">Kontroller at prisene er i stigende rekkefølge.</p>}</div>,'Tenk deg at RE:MIND er ferdig utviklet og tilgjengelig for kjøp, med komplett ramme, skjerm og app.')}
 {step===7&&q('Kunne du tenke deg å kjøpe RE:MIND?',<><div className="rounded-xl border border-[#ded9d0] bg-white px-4 py-3 text-center"><p className="text-xs text-[#62675e]">{a.priceIntents.length?'Alternativ utsalgspris':'Eksempel på utsalgspris'}</p><p className="text-3xl font-semibold tabular-nums">{path?.next?.toLocaleString('nb-NO')} kr</p></div><p className="text-sm">Hvis RE:MIND ble tilgjengelig til denne prisen, hvor sannsynlig er det at du ville kjøpt den i løpet av de neste tre månedene?</p><div className="grid gap-2">{likelihood.map(v=><label key={v} className={'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm sm:text-base '+(trialIntent===v?'border-[#526653] bg-[#e4e9df]':'border-[#ded9d0] bg-white')}><input type="radio" name="trialIntent" checked={trialIntent===v} onChange={()=>setTrialIntent(v)} className="accent-[#526653]"/>{v}</label>)}</div><p className="text-xs text-[#62675e]">Hypotetisk pris – ikke et tilbud.</p></>)}
 {step===8&&q('Hva kunne gjort RE:MIND verdt '+target?.toLocaleString('nb-NO')+' kr for deg?',<><div className="grid gap-2">{valueOptions.map(v=><Fragment key={v}><label className={'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm sm:text-base '+(a.valueAdds.includes(v)?'border-[#526653] bg-[#e4e9df]':'border-[#ded9d0] bg-white')}><input type="checkbox" checked={a.valueAdds.includes(v)} disabled={!a.valueAdds.includes(v)&&a.valueAdds.length>=3&&!valueExclusive.some(e=>e===v)} onChange={()=>toggleValue(v)} className="accent-[#526653]"/>{v}</label>{v==='Annet'&&a.valueAdds.includes(v)&&otherField('valueOther')}</Fragment>)}</div>{hasValueAdd(a.valueAdds)&&<div className="space-y-2"><p className="text-sm font-medium">Hvis dette var inkludert, hvor sannsynlig er det at du ville kjøpt RE:MIND til {target?.toLocaleString('nb-NO')} kr i løpet av de neste tre månedene?</p>{options('valueIntent',likelihood)}</div>}<p className="text-xs text-[#62675e]">Hypotetiske alternativer – ikke et løfte om funksjoner eller pris.</p></>,'Velg opptil tre av de viktigste forbedringene (valgfritt).')}
 {step===9&&q('Hva kunne hindret deg i å kjøpe RE:MIND?',checks('barriers',barriers,'Ingenting spesielt'),'Velg alle som passer.')}
 {step===10&&q('Hva er ditt største ønske for RE:MIND?',<textarea aria-label="Dine ønsker" className={inputClass} rows={5} maxLength={2000} value={a.feedback} onChange={e=>set('feedback',e.target.value)} placeholder="Fortell oss gjerne …"/>,'Valgfritt. Unngå sensitive opplysninger.')}
 {step===11&&q('Klar til å sende inn?',<><p>Du får et ekstra innlegg gratis ved første kjøp.</p><p className="text-sm">Registreres på: <strong>{email.trim().toLowerCase()}</strong></p><p className="text-xs leading-relaxed text-[#62675e]">Svar og e-post lagres for produktutvikling og registrering av fordelen. Ingen kjøpsplikt eller kontantverdi. Kontakt {CONTACT_EMAIL} hvis du ønsker innsyn eller sletting.</p></>)}
 </>}
 </div>
 {step>=0&&!done&&<footer className="shrink-0 space-y-2 border-t border-black/10 pt-2">
 {err&&<p role="alert" className="rounded-lg bg-[#f7e0dc] p-2 text-sm text-[#7a3027]">{err}</p>}
 <div className="flex justify-between gap-3">{step!==7&&step!==8&&<button type="button" disabled={busy} className="rounded-xl border border-[#cec9bf] px-5 py-3 disabled:opacity-40" onClick={()=>go(step-1)}>Tilbake</button>}{step<steps.length-1?<button className={btn+" ml-auto"} disabled={!canNext} onClick={next}>Neste</button>:<button className={btn} disabled={busy||!ticket} onClick={()=>request('complete')}>{busy?'Lagrer …':'Send inn svar'}</button>}</div>
 </footer>}
 </div></main>
}
