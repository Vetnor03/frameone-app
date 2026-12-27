/* eslint-disable @next/next/no-img-element */
"use client";
import { CONTACT_EMAIL } from '../lib/contactEmail'
import {useEffect,useRef,useState} from 'react';
import {models,checkout} from './models';
import Support from './Support';
const groups=(tasks:boolean)=>[
 ['Kalendere','Google Kalender','Apple Kalender via iCal-lenke','Outlook Kalender og Teams-møter','Andre iCal-kalendere'],
 ['Oppgaver og påminnelser','RE:MIND Påminnelser','Todoist','Microsoft To Do',...(tasks?['Google Tasks']:[])],
 ['Aktiviteter og nærmiljø','Spond-meldinger','Renovasjon','Lokale arrangementer','IRN Bønnetid']
];
const price=(n:number)=>String(n).slice(0,2)+' '+String(n).slice(2)+' kr';
function Frame({daily=false,flowers=false,photo=''}:{daily?:boolean,flowers?:boolean,photo?:string}){
 return <div className="wood"><div className="mat"><div className={'display '+(daily?'daily':'')}>
 <div className="paint"><img src="/remind-art/art.webp" alt="Kysten på Jæren" aria-hidden={flowers||!!photo}/><img src="/remind-art/flowers.webp" alt="Blomster i blå vase" aria-hidden={!flowers||!!photo} style={{opacity:+flowers}}/>{photo&&<img src={photo} alt="Ditt eget motiv"/>}</div>
 <div className="agenda" aria-hidden={!daily}><div>Onsdag 12. mai <span>☼ 16°</span></div><p>15.30　Galleriåpning</p><p>18.00　Middag med venner</p></div>
 </div></div></div>
}
export default function Home({tasks=false}:{tasks?:boolean}){
 const [photo,setPhoto]=useState('');
 const [photoError,setError]=useState('');
 const picker=useRef<HTMLInputElement>(null);
 const pending=useRef(0);
 useEffect(()=>()=>{if(photo)URL.revokeObjectURL(photo)},[photo]);
 function choose(i:number){pending.current++;setPhoto('');setError('');F(!!i)}
 function preview(file?:File){
   if(!file)return;
   const id=++pending.current;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024){
    setError('Velg et JPG-, PNG- eller WebP-bilde på opptil 25 MB.');return
   }
   const url=URL.createObjectURL(file);
   const img=new Image();
   img.onload=()=>{
    if(pending.current!==id){URL.revokeObjectURL(url);return}
    setError('');setPhoto(url);
   };
   img.onerror=()=>{URL.revokeObjectURL(url);if(pending.current===id)setError('Kunne ikke vise bildet. Prøv et annet motiv.')};
   img.src=url;
 }
 const [daily,D]=useState(false),[flowers,F]=useState(false),[idx,I]=useState(1),[menu,M]=useState(false),[status,S]=useState('');
 const modal=useRef<HTMLDialogElement>(null),story=useRef<HTMLElement>(null);
 const selected=models[idx],link=checkout(selected.stripe);
 function open(i:number){I(i);S('');modal.current?.showModal()}
 useEffect(()=>{
   const section=story.current;
   if(!section)return;
   const stops=Array.from(section.querySelectorAll<HTMLElement>('[data-view-stop]'));
   const motion=matchMedia('(prefers-reduced-motion: reduce)');
   let last=-1;
   let wheelUntil=0;
   function position(){
     if(motion.matches || !stops[0].offsetHeight)return null;
     const top=stops[0].getBoundingClientRect().top;
     const stride=stops[1].getBoundingClientRect().top-top;
     return stride>0 ? -top/stride : null;
   }
   function scroll(){
     const offset=position();
     if(offset===null)return;
     const step=Math.min(2,Math.max(0,Math.round(offset)));
     if(step===last)return;
     last=step;
     F(step>0);
     D(step===2);
   }
   // A long drag may cross several native snap positions before inertia begins.
   // Include entry from the hero. Keep taps and zoom native.
   let touch: { x:number; y:number; from:number; target?:HTMLElement; moved:boolean } | null=null;
   function touchStart(e:TouchEvent){
     touch=null;
     if(e.touches.length!==1 || modal.current?.open || (window.visualViewport?.scale ?? 1)>1.01)return;
     const offset=position();
     if(offset===null || offset< -2.4 || offset>2.03)return;
     const {clientX:x,clientY:y}=e.touches[0];
     touch={x,y,from:offset<-.03 ? -1 : Math.round(offset),moved:false};
   }
   function touchMove(e:TouchEvent){
     if(!touch || !e.cancelable || e.touches.length!==1)return;
     const dy=touch.y-e.touches[0].clientY;
     if(!touch.target){
       if(Math.abs(dy)<=Math.abs(touch.x-e.touches[0].clientX)){touch=null;return}
       if(touch.from===-1 && dy<0){touch=null;return}
       const next=touch.from+Math.sign(dy);
       touch.target=stops[next] ?? document.getElementById(next<0?'topp':'design') ?? undefined;
       if(!touch.target){touch=null;return}
     }
     e.preventDefault();
     if(!touch.moved && Math.abs(dy)>=24){
       touch.moved=true;
       touch.target.scrollIntoView({block:'start',behavior:'smooth'});
     }
   }
   function wheel(e:WheelEvent){
     if(!e.cancelable || e.ctrlKey || Math.abs(e.deltaY)<=Math.abs(e.deltaX) || modal.current?.open)return;
     const offset=position();
     if(offset===null)return;
     const now=performance.now();
     // A trackpad sends many events, including inertia, for a single swipe.
     if(now<wheelUntil){
       e.preventDefault();
       wheelUntil=Math.max(wheelUntil,now+140);
       return;
     }
     if(offset< -2.4 || offset>2.03)return;
     if(offset<-.03 && e.deltaY<0)return;
     const next=offset<-.03 ? 0 : Math.round(offset)+Math.sign(e.deltaY);
     const target=stops[next] ?? document.getElementById(next<0?'topp':'design');
     if(!target)return;
     e.preventDefault();
     wheelUntil=now+420;
     target.scrollIntoView({block:'start',behavior:'smooth'});
   }
   scroll();
   window.addEventListener('scroll',scroll,{passive:true});
   window.addEventListener('resize',scroll);
   const areas=[section,section.previousElementSibling as HTMLElement|null];
   for(const area of areas){
     area?.addEventListener('touchstart',touchStart,{passive:true});
     area?.addEventListener('touchmove',touchMove,{passive:false});
     area?.addEventListener('wheel',wheel,{passive:false});
   }
   return ()=>{
     window.removeEventListener('scroll',scroll);
     window.removeEventListener('resize',scroll);
     for(const area of areas){
       area?.removeEventListener('touchstart',touchStart);
       area?.removeEventListener('touchmove',touchMove);
       area?.removeEventListener('wheel',wheel);
     }
   };
 },[]);
 return <>
 <header id="topp"><a className="logo" href="#topp">RE:MIND <i>Art</i></a>
 <nav className={menu?'open':''} onClick={()=>M(false)}><a href="#opplev">Motiver</a><a href="#design">Materialer</a><a href="#connect">Kalender</a><a href="#storrelser">Størrelser</a><a href="#stott">Støtt utviklingen</a></nav>
 <a className="pill" href="#storrelser" onClick={()=>M(false)}>Meld interesse</a><button className="menu" aria-expanded={menu} aria-label="Meny" onClick={()=>M(!menu)}>{menu?'×':'☰'}</button></header>
 <main>
 <section className="hero"><div className="wall">
 <img src="/remind-art/hero.webp" width="1536" height="1024" alt="Liggende RE:MIND Art i valnøtt med kystlandskap og dagens oversikt nederst" fetchPriority="high"/>
 <svg className="strip" viewBox="0 0 960 640" role="img" aria-label="Eksempel for onsdag 12. mai i Stavanger. 16 grader, lettskyet. Galleriåpning klokken 15.30 og middag med venner klokken 18.00.">
  <g fill="#302c25" fontFamily="DM, sans-serif" fontSize="10.4">
   <path d="M576 361v31m99-31v31" stroke="#887961" strokeWidth=".55"/>
   <text x="502" y="370" fontSize="9.3" letterSpacing=".6">ONSDAG</text>
   <text x="501" y="390" fontFamily="Fraunces,serif" fontSize="20">12. mai</text>
   <g transform="translate(601 375)" fill="none" stroke="#393932" strokeWidth="1.28" strokeLinecap="round">
    <circle r="6" fill="#dba548" stroke="none"/>
    <path d="M0-9v-3M-9 0h-3M9 0h3M6-6l2.4-2.4M-6-6l-2.4-2.4M-6 6l-2 2"/>
    <path d="M0 11a5 5 0 010-10 7 7 0 0113 2 4 4 0 010 8Z" fill="#f3eddf"/>
   </g>
   <text x="621" y="383.5" fontFamily="Fraunces,serif" fontSize="20">16 °C</text>
   <g fontWeight="650"><text x="688" y="373">15.30</text><text x="688" y="388">18.00</text></g>
   <text x="726" y="373">Galleriåpning</text><text x="726" y="388">Middag med venner</text>
  </g>
 </svg>
</div>
<div className="headline"><small>Digital kunstramme i e-papir</small>
 <h1>Kunst med<br/>plass til <em>livet.</em></h1>
 <p>Velg kunst og fotografier fra utvalget vårt, eller last opp dine egne bilder. Vis motivet alene eller med dagens avtaler og vær.</p>
 <a className="pill light" href="#opplev">Opplev rammen</a></div>
 <div className="caption"><span>Designet i Stavanger</span><span>40,5″　/　Valnøtt</span></div></section>
 <section id="opplev" ref={story}>
 <div className="view-stops" aria-hidden="true">
   {[0,1,2].map(i=><div key={i} data-view-stop={i}/>)}
 </div>
 <div className="pin">
 <div className="stage"><Frame daily={daily} flowers={flowers} photo={photo}/></div>
 <div className="controls"><small>RE:MIND Art　/　Visninger</small>
 <h2>{daily?'Dagen under kunsten.':'Hele flaten til kunsten.'}</h2>
 <p>{daily?'Se dato, vær og påminnelser i et eget felt under bildet. Velg selv hva som får plass på veggen.':'Prøv et motiv fra utvalget eller last opp et eget bilde. E-papiret bruker lyset i rommet, uten bakgrunnsbelysning.'}</p>
 <div className="switch">{['Fullskjerm','Med oversikt'].map((n,i)=><button key={n} aria-pressed={daily===!!i} onClick={()=>D(!!i)}>{n}</button>)}</div>
 <div className="swatch">{['art','flowers'].map((n,i)=><button key={n} aria-label={i?'Blomster i blå vase':'Jærkysten'} aria-pressed={!photo&&flowers===!!i} onClick={()=>choose(i)}><img src={'/remind-art/'+n+'.webp'} alt=""/></button>)}
 <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Velg eget bilde" onChange={e=>{preview(e.target.files?.[0]);e.target.value=''}}/>
 <button className="choose-photo" onClick={()=>picker.current?.click()}>{photo?'Bytt eget bilde':'+ Last opp eget bilde'}</button></div>
 <div className="local-note" aria-live="polite">{photoError||'Bildet vises bare på enheten din.'}</div>
 </div></div></section>
 <section id="design"><img src="/remind-art/detail.webp" alt="Konsept for baksiden med matt aluminium, synlig skrue og gjæret valnøtt"/><div><small>Materialer　/　Sandnes</small><h2>Håndverk fra Sandnes.</h2><p>Hos <a href="https://www.hfsramme.no/">HFS Ramme</a> i Sandnes lages rammene for hånd. Vi har samarbeidet med verkstedet om de første rammene våre og ønsker å ta det samme håndverket med inn i Art.</p><p>En dobbel passepartout gir motivet dybde. På baksiden skjuler matt aluminium elektronikken og veggfestet.</p><p>Målet er et helt år mellom hver lading. Med USB-C i underkant skal rammen kunne bli hengende mens den lader.</p><aside>Batteritiden er et utviklingsmål og er ennå ikke målt.</aside></div></section>
 <section id="connect"><div><small>Kalender og påminnelser</small><h2>Kunsten først.<br/>Dagen under.</h2><p>Koble til kalenderen og oppgavelistene du bruker. Velg hva du vil se under bildet, fra neste møte til kveldens konsert.</p></div>
 <div>{groups(tasks).map(([title,...items],i)=><details key={title} open={i===0}><summary>{title}</summary>{items.map(x=><div key={x}>{x}</div>)}</details>)}</div></section>
 <section id="storrelser"><small>Størrelser og planlagte priser</small><h2>Hvilken passer hos deg?</h2>
 <div className="compare">{models.map((m,i)=><article key={m.size}><div className="scale"><Frame flowers={!i}/></div><h3>{m.size}</h3><p>{price(m.price)}</p>
 <button className="pill" onClick={()=>open(i)} aria-label={'Meld interesse for '+m.size}>Meld interesse</button></article>)}</div>
 <p className="note">Prisene er inkludert mva. Størrelsen viser skjermens diagonal. Bildene er konseptvisualiseringer. Produktet er under utvikling.</p>
 </section><Support/></main>
 <footer><a className="logo" href="#topp">RE:MIND <i>Art</i></a><span>Stavanger, Norge</span><a href="#topp">Til toppen</a></footer>
 <dialog ref={modal} aria-labelledby="title"><button className="close" aria-label="Lukk" onClick={()=>modal.current?.close()}>×</button>
 <small>RE:MIND Art　/　{selected.size}</small>
 <h3 id="title">{status==='done'?'Takk for interessen!':'Meld interesse'}</h3>
 {status==='done'?<><p>Du står på listen for {selected.size}. Vi tar kontakt når vi har nytt om denne størrelsen.</p><button className="pill" onClick={()=>modal.current?.close()}>Ferdig</button></>:<form key={idx} onSubmit={async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);S('busy');
 try{const res=await fetch('/api/remind-art/interest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:f.get('email'),consent:f.has('consent'),company:f.get('company'),intent:f.get('intent'),size:selected.size})});if(!res.ok||!(await res.json() as {ok?:boolean}).ok)throw Error();S('done')}catch{S('error')}
 }}>
 <label>Kan du tenke deg å kjøpe rammen for {price(selected.price)}?<select name="intent" required defaultValue=""><option value="" disabled>Velg svar</option><option value="yes">Ja</option><option value="maybe">Kanskje</option><option value="no">Nei, prisen er for høy</option></select></label>
 <input hidden name="company" tabIndex={-1} autoComplete="off"/>
 <label>E-postadresse<input name="email" type="email" maxLength={254} autoComplete="email" required placeholder="navn@eksempel.no"/></label>
 <label className="check"><input type="checkbox" name="consent" required/>Jeg samtykker til at Vetle Norstad lagrer e-postadressen og svaret mitt og kontakter meg om RE:MIND Art.</label>
 <aside>Uforpliktende. Ingen betaling. Du kan trekke samtykket og be om sletting ved å skrive til <a href={'mailto:'+CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</aside>
 {status==='error'&&<p role="alert">Kunne ikke lagre. Prøv igjen.</p>}
 <button className="pill" disabled={status==='busy'}>{status==='busy'?'Lagrer …':'Registrer interesse'}</button>
 {link&&<a className="pill" href={link}>Gå til Stripe</a>}</form>}</dialog></>
}
