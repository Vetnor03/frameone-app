import { createHmac, randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { validateAnswers } from '@/app/lib/customerSurvey'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = {'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}
const response=(data:Record<string,unknown>,status=200)=>NextResponse.json(data,{status,headers})

export async function POST(request:Request) {
 const origin=request.headers.get('origin')
 if (origin && origin!==new URL(request.url).origin) return response({error:'Ugyldig forespørsel.'},403)
 if (!request.headers.get('content-type')?.startsWith('application/json')) return response({error:'Ugyldig forespørsel.'},415)
 const raw=await request.text()
 if(raw.length>16000) return response({error:'For langt svar.'},413)
 let body:Record<string,unknown>
 try { const value=JSON.parse(raw); if(!value||typeof value!=='object'||Array.isArray(value)) throw Error(); body=value } catch {return response({error:'Ugyldig skjema.'},400)}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():''
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response({error:'Skriv inn en gyldig e-postadresse.'},400)
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!url||!key) return response({error:'Midlertidig utilgjengelig.'},503)
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const digest=(code:string)=>createHmac('sha256',process.env.CUSTOMER_SURVEY_CODE_SECRET||key).update('customer-survey-v1:'+email+':'+code).digest('hex')
 if(body.action==='code') {
  if(!process.env.RESEND_API_KEY) return response({error:'Midlertidig utilgjengelig.'},503)
  const code=String(randomInt(0,100000000)).padStart(8,'0')
  const {data,error}=await db.rpc('customer_survey_issue_code',{p_email:email,p_hash:digest(code)})
  if(error){console.error('[customer-survey] code issue',error.code);return response({error:'Prøv igjen senere.'},503)}
  if(data===true){
   try {
    const result=await new Resend(process.env.RESEND_API_KEY).emails.send({from:'RE:MIND <login@re-mind.no>',to:email,subject:'Din kode til RE:MIND-undersøkelsen',text:'Din bekreftelseskode er '+code+'. Koden er gyldig i 15 minutter. Hvis du ikke ba om den, kan du se bort fra e-posten.'})
    if(result.error) console.error('[customer-survey] code delivery failed')
   } catch {console.error('[customer-survey] code delivery failed')}
  }
  // Deliberately identical for unknown, throttled and eligible addresses.
  return response({ok:true})
 }
 if(body.action==='complete') {
  const code=typeof body.code==='string'?body.code.trim():''
  const answers=validateAnswers(body.answers)
  if(!/^\d{8}$/.test(code)||!answers) return response({error:'Kontroller koden og svarene dine.'},400)
  const {data,error}=await db.rpc('customer_survey_complete',{p_email:email,p_hash:digest(code),p_answers:answers})
  if(error){console.error('[customer-survey] completion',error.code);return response({error:'Kunne ikke lagre. Prøv igjen.'},503)}
  if(data==='completed'||data==='already_completed') return response({ok:true,alreadyCompleted:data==='already_completed'})
  return response({error:'Koden er feil eller utløpt. Be om en ny kode om nødvendig.'},400)
 }
 return response({error:'Ugyldig forespørsel.'},400)
}
