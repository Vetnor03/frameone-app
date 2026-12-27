/* eslint-disable @next/next/no-img-element */
"use client";
import { CONTACT_EMAIL } from '../lib/contactEmail'
import {useEffect,useRef,useState} from 'react';
import {models,checkout} from './models';
const groups=[
 ['Kalendere','Google Kalender','Apple Kalender via iCal-lenke','Outlook Kalender og Teams-møter','Andre iCal-kalendere'],
 ['Oppgaver og påminnelser','RE:MIND Påminnelser','Todoist','Microsoft To Do','Google Tasks · under vurdering'],
 ['Familie og nærmiljø','Spond-meldinger · eksperimentell','Renovasjon · eksperimentell','Lokale arrangementer','IRN Bønnetid']
];
const price=(n:number)=>String(n).slice(0,2)+' '+String(n).slice(2)+' kr';
function Frame({daily=false,flowers=false}:{daily?:boolean,flowers?:boolean}){
 return <div className="wood"><div className="mat"><div className={'display '+(daily?'daily':'')}>
 <div className="paint"><img src="/remind-art/art.webp" alt="Kysten på Jæren" aria-hidden={flowers}/><img src="/remind-art/flowers.webp" alt="Blomster i blå vase" aria-hidden={!flowers} style={{opacity:+flowers}}/></div>
 <div className="agenda" aria-hidden={!daily}><div>Onsdag 12. mai <span>☼ 16°</span></div><p>15.30　Hente Nora</p><p>18.00　Middag med venner</p></div>
 </div></div></div>
}
export default function Home(){
 const [daily,D]=useState(false),[flowers,F]=useState(false),[idx,I]=useState(1),[menu,M]=useState(false),[status,S]=useState('');
 const modal=useRef<HTMLDialogElement>(null),story=useRef<HTMLElement>(null);
 const selected=models[idx],link=checkout(selected.stripe);
 function open(i:number){I(i);S('');modal.current?.showModal()}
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
 <header id="topp"><a className="logo" href="#topp">RE:MIND <i>Art</i></a>
 <nav className={menu?'open':''} onClick={()=>M(false)}><a href="#opplev">Visninger</a><a href="#design">Materialer</a><a href="#connect">Connect</a><a href="#storrelser">Størrelser</a></nav>
 <a className="pill" href="#storrelser" onClick={()=>M(false)}>Meld interesse</a><button className="menu" aria-expanded={menu} aria-label="Meny" onClick={()=>M(!menu)}>{menu?'×':'☰'}</button></header>
 <main>
 <section className="hero"><div className="wall">
 <img src="/remind-art/hero.webp" width="1536" height="1024" alt="Liggende RE:MIND Art i valnøtt med kystlandskap og dagens oversikt nederst" fetchPriority="high"/>
 <svg className="strip" viewBox="0 0 960 640" role="img" aria-label="Eksempel for onsdag 12. mai i Stavanger. 16 grader, lettskyet. Hente Nora klokken 15.30 og middag med venner klokken 18.00.">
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
   <text x="726" y="373">Hente Nora</text><text x="726" y="388">Middag med venner</text>
  </g>
 </svg>
</div>
<div className="headline"><small>Digital kunstramme i e-papir</small>
 <h1>Kunst med<br/>plass til <em>livet.</em></h1>
 <p>La kunsten fylle rammen, eller gi plass til dagens avtaler, været og det du vil huske.</p>
 <a className="pill light" href="#opplev">Opplev rammen</a></div>
 <div className="caption"><span>Designet i Stavanger</span><span>40,5″　/　Valnøtt</span></div></section>
 <section id="opplev" ref={story}><div className="pin">
 <div className="stage"><Frame daily={daily} flowers={flowers}/></div>
 <div className="controls"><small>RE:MIND Art　/　Visninger</small>
 <h2>{daily?'Dagen under kunsten.':'Hele flaten til kunsten.'}</h2>
 <p>{daily?'Se dato, vær og påminnelser i et eget felt under bildet. Velg selv hva som får plass på veggen.':'Et maleri fra Jæren eller et fotografi fra din egen samling. E-papiret bruker lyset i rommet, uten bakgrunnsbelysning.'}</p>
 <div className="switch">{['Fullskjerm','Med oversikt'].map((n,i)=><button key={n} aria-pressed={daily===!!i} onClick={()=>D(!!i)}>{n}</button>)}</div>
 <div className="swatch">Velg motiv {['art','flowers'].map((n,i)=><button key={n} aria-label={i?'Blomster i blå vase':'Jærkysten'} aria-pressed={flowers===!!i} onClick={()=>F(!!i)}><img src={'/remind-art/'+n+'.webp'} alt=""/></button>)}</div>
 </div></div></section>
 <section id="design"><img src="/remind-art/detail.webp" alt="Konsept for baksiden med matt aluminium, synlig skrue og gjæret valnøtt"/><div><small>Materialer　/　Baksiden</small><h2>Helt inn<br/>til veggen.</h2><p>På forsiden gir en dobbel passepartout dybde mellom treverket og motivet. Bak planlegger vi matt aluminium med skjult veggfeste.</p><p>Målet er et helt år mellom hver lading. Med USB-C i underkant skal rammen kunne bli hengende mens den lader.</p><aside>Batteritiden er et utviklingsmål og er ennå ikke målt.</aside></div></section>
 <section id="connect"><div><small>RE:MIND Connect</small><h2>Én plass for<br/>hele dagen.</h2><p>Velg hvilke avtaler og oppgaver familien skal se. Vi bygger Art videre på kildene i RE:MIND Connect.</p></div>
 <div>{groups.map(([title,...items],i)=><details key={title} open={i===0}><summary>{title}</summary>{items.map(x=><div key={x}>{x}</div>)}</details>)}<aside>Planlagte kilder i Art. Apple Kalender krever en delbar kalenderlenke.</aside></div></section>
 <section id="storrelser"><small>Størrelser og planlagte priser</small><h2>Hvilken passer hos deg?</h2>
 <div className="compare">{models.map((m,i)=><article key={m.size}><div className="scale"><Frame flowers={!i}/></div><h3>{m.size}</h3><p>{price(m.price)}</p>
 <button className="pill" onClick={()=>open(i)} aria-label={'Meld interesse for '+m.size}>Meld interesse</button></article>)}</div>
 <p className="note">Prisene er inkludert mva. Størrelsen viser skjermens diagonal. Bildene er konseptvisualiseringer. Produktet er under utvikling.</p>
 </section></main>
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
