"use client";
import {useState} from 'react';
import {CONTACT_EMAIL} from '../lib/contactEmail';

export default function Support(){
 const [status,setStatus]=useState<'idle'|'busy'|'done'|'error'>('idle');
 return <section id="stott">
  <div><small>Fra idé til ferdig ramme</small>
  <h2>Vil du støtte utviklingen?</h2>
  <p>Vi utvikler RE:MIND Art i Stavanger. Neste steg er å teste den store fargeskjermen, måle batteritiden og finne riktig innramming sammen med lokale håndverkere.</p></div>
  <div>
   <p>Har du lyst til å bidra med et valgfritt beløp? Legg igjen e-postadressen din, så gir vi beskjed når vi åpner for bidrag.</p>
   {status==='done'?<p role="status">Takk! Du står på listen for beskjed om støtte.</p>:<form onSubmit={async e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    setStatus('busy');
    try{
     const res=await fetch('/api/remind-art/interest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({intent:'support',email:data.get('email'),company:data.get('company'),consent:data.has('consent')})});
     if(!res.ok||!(await res.json()).ok)throw new Error();
     setStatus('done');
    }catch{setStatus('error')}
   }}>
    <input hidden name="company" autoComplete="off" tabIndex={-1}/>
    <label>E-postadresse<input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="navn@eksempel.no"/></label>
    <label className="check"><input type="checkbox" name="consent" required/>Vetle Norstad kan lagre e-postadressen min og gi meg beskjed når jeg kan støtte RE:MIND Art.</label>
    <button className="pill light" disabled={status==='busy'}>{status==='busy'?'Lagrer …':'Gi meg beskjed'}</button>
    {status==='error'&&<div role="alert">Kunne ikke lagre. Prøv igjen.</div>}
   </form>}
   <aside>Ingen betaling eller bestilling nå. Du kan trekke samtykket ved å skrive til <a href={'mailto:'+CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</aside>
  </div>
 </section>
}
