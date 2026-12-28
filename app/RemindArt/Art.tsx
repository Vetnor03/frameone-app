/* eslint-disable @next/next/no-img-element */
"use client";
import { CONTACT_EMAIL } from '../lib/contactEmail'
import {useEffect,useRef,useState} from 'react';
import {models,checkout} from './models';
import Support from './Support';
import { trackArt } from './analytics';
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
 function open(i:number){I(i);S('');modal.current?.showModal();trackArt('Art Interest Opened',models[i].size)}
 useEffect(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let last=-1;
 const scroll=()=>{
 const top=story.current!.getBoundingClientRect().top;
 const step=top< -innerHeight*.63?2:top< -innerHeight*.18?1:0;
 if(last!==step&&!motion.matches){if(last!==-1||step>0){F(step>0);D(step===2)} last=step}
 };
 scroll();window.addEventListener('scroll',scroll,{passive:true});
 return ()=>window.removeEventListener('scroll',scroll)
 },[]);
 return <>
 <div id="topp" aria-hidden="true"/>
 <header><a className="logo" href="#topp" onClick={()=>M(false)}>RE:MIND <i>Art</i></a>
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
 <div className="hero-actions">
  <a className="pill light" href="#storrelser">Meld interesse</a>
  <a className="explore" href="#opplev">Opplev rammen <span aria-hidden="true">↓</span></a>
 </div>
 <a className="hero-support" href="#stott">Støtt utviklingen av RE:MIND Art <span aria-hidden="true">→</span></a>
</div>
 <div className="caption"><span>Designet i Stavanger</span><span>40,5″　/　Valnøtt</span></div></section>
 <section id="opplev" ref={story}><div className="pin">
 <div className="stage"><Frame daily={daily} flowers={flowers} photo={photo}/></div>
 <div className="controls"><small>RE:MIND Art　/　Visninger</small>
 <h2>Velg hva rammen viser.</h2>
 <p>La kunsten fylle hele flaten, eller vis dato, vær og påminnelser under bildet.</p>
 <small className="try-label" id="try-view">Prøv selv</small>
 <div className="switch" role="group" aria-labelledby="try-view">{['Fullskjerm','Med oversikt'].map((n,i)=><button key={n} aria-pressed={daily===!!i} onClick={()=>D(!!i)}>{n}</button>)}</div>
 <div className="swatch">{['art','flowers'].map((n,i)=><button key={n} aria-label={i?'Blomster i blå vase':'Jærkysten'} aria-pressed={!photo&&flowers===!!i} onClick={()=>choose(i)}><img src={'/remind-art/'+n+'.webp'} alt=""/></button>)}
 <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Velg eget bilde" onChange={e=>{preview(e.target.files?.[0]);e.target.value=''}}/>
 <button className="choose-photo" onClick={()=>picker.current?.click()}>{photo?'Bytt eget bilde':'+ Last opp eget bilde'}</button></div>
 <div className="local-note" aria-live="polite">{photoError||'Bildet vises bare på enheten din.'}</div>
 </div></div></section>
 <section id="design"><img src="/remind-art/detail.webp" alt="Konsept for baksiden med matt aluminium, synlig skrue og gjæret valnøtt"/><div><small>Materialer　/　Sandnes</small><h2>Håndverk fra Sandnes.</h2><p>Hos <a href="https://www.hfsramme.no/">HFS Ramme</a> i Sandnes lages rammene for hånd. Vi har samarbeidet med verkstedet om de første rammene våre og ønsker å ta det samme håndverket med inn i Art.</p><p>En dobbel passepartout gir motivet dybde. På baksiden skjuler matt aluminium elektronikken og veggfestet.</p><p>Målet er et helt år mellom hver lading. Med USB-C i underkant skal rammen kunne bli hengende mens den lader.</p><aside>Batteritiden er et utviklingsmål og er ennå ikke målt.</aside></div></section>
 <section id="connect"><div><small>Kalender og påminnelser</small><h2>Kunsten først.<br/>Dagen under.</h2><p>Koble til kalenderen og oppgavelistene du bruker. Velg hva du vil se under bildet, fra neste møte til kveldens konsert.</p></div>
 <div>{groups(tasks).map(([title,...items],i)=><details key={title} open={i===0}><summary>{title}</summary>{items.map(x=><div key={x}>{x}</div>)}</details>)}</div></section>
 <section id="storrelser"><small>Størrelser og planlagte priser</small><h2>Bli med fra starten.</h2>
 <p className="interest-intro">Velg størrelse og meld interesse helt uforpliktende. Vi gir deg beskjed når vi har nytt om rammen.</p>
 <div className="art-gallery">
  <Frame flowers/>
  <img className="art-viewer" src="/remind-art/viewer.webp" alt="" width="560" height="840" loading="lazy"/>
  <Frame/>
 </div>
 <div className="compare">{models.map((m,i)=><article key={m.size}><h3>{m.size}</h3><p>{price(m.price)}</p>
 <button className="pill" onClick={()=>open(i)} aria-label={'Meld interesse for '+m.size}>Meld interesse</button></article>)}</div>
 <p className="note">Prisene er inkludert mva. Størrelsen viser skjermens diagonal. Bildene er konseptvisualiseringer. Produktet er under utvikling.</p>
 </section><Support/></main>
 <footer><a className="logo" href="#topp">RE:MIND <i>Art</i></a><span>Stavanger, Norge</span><a href="#topp">Til toppen</a></footer>
 <dialog ref={modal} aria-labelledby="title"><button className="close" aria-label="Lukk" onClick={()=>modal.current?.close()}>×</button>
 <small>RE:MIND Art　/　{selected.size}</small>
 <h3 id="title">{status==='done'?'Takk for interessen!':'Meld interesse'}</h3>
 {status==='done'?<><p>Du står på listen for {selected.size}. Vi tar kontakt når vi har nytt om denne størrelsen.</p>
 <div className="support-invite">
  <p>Vil du hjelpe oss å bygge den første rammen? Du kan støtte utviklingen med et valgfritt beløp.</p>
  <div className="invite-actions">
   <a className="pill" href="#stott" onClick={()=>modal.current?.close()}>Støtt utviklingen</a>
   <button type="button" onClick={()=>modal.current?.close()}>Ferdig</button>
  </div>
 </div></>:<form key={idx} onSubmit={async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);S('busy');
 try{const res=await fetch('/api/remind-art/interest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:f.get('email'),consent:f.has('consent'),company:f.get('company'),intent:f.get('intent'),size:selected.size})});if(!res.ok||!(await res.json() as {ok?:boolean}).ok)throw Error();S('done');trackArt('Art Interest Saved',selected.size)}catch{S('error');trackArt('Art Interest Failed',selected.size)}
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
