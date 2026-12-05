import { createHmac, timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { priceSeedCount, validateAnswers } from '@/app/lib/customerSurvey'
import { sendCustomerSurveyConfirmation } from '@/app/lib/customerSurveyEmail'
import { sendSurveyAdminNotification } from '@/app/lib/customerSurveyAdminEmail'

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
 const secret=process.env.CUSTOMER_SURVEY_CODE_SECRET||key
 // A separate HMAC namespace gives a reproducible, approximately uniform group per invited email.
 const pricingSeed=createHmac('sha256',secret).update('customer-survey-price-v3:'+email).digest().readUInt32BE(0)%priceSeedCount
 const sign=(expires:string)=>createHmac('sha256',secret).update('customer-survey-session-v2:'+email+':'+expires).digest('hex')
 if(body.action==='start') {
  // On Vercel use the edge-provided client IP, never store a raw IP address.
  const ip=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||'unknown'
  const bucket=createHmac('sha256',secret).update('customer-survey-rate:'+ip).digest('hex')
  const limit=await db.rpc('customer_survey_allow_start',{p_bucket:bucket})
  if(limit.error)return response({error:'Midlertidig utilgjengelig.'},503)
  if(limit.data!==true)return response({error:'For mange forsøk. Prøv igjen om litt.'},429)
  const {data,error}=await db.from('customer_survey_2026').select('completed_at').eq('email',email).maybeSingle()
  if(error)return response({error:'Midlertidig utilgjengelig.'},503)
  if(!data)return response({error:'Vi finner ikke denne e-postadressen. Bruk adressen du meldte interesse med.'},403)
  if(data.completed_at)return response({ok:true,alreadyCompleted:true})
  const expires=String(Date.now()+24*60*60*1000)
  return response({ok:true,ticket:expires+'.'+sign(expires),pricingSeed})
 }
 if(body.action==='complete') {
  const ticket=typeof body.ticket==='string'?body.ticket:''
  const match=/^(\d{13})\.([a-f0-9]{64})$/.exec(ticket)
  if(!match||Number(match[1])<=Date.now()||!timingSafeEqual(Buffer.from(match[2],'hex'),Buffer.from(sign(match[1]),'hex')))return response({error:'Start undersøkelsen på nytt med e-postadressen din.'},403)
  const answers=validateAnswers(body.answers,pricingSeed)
  if(!answers)return response({error:'Kontroller svarene dine.'},400)
  // Single conditional update: two concurrent submissions can never overwrite answers or earn two rewards.
  const now=new Date().toISOString()
  const {data,error}=await db.from('customer_survey_2026').update({answers,completed_at:now,complimentary_passepartout_earned_at:now}).eq('email',email).is('completed_at',null).select('email').maybeSingle()
  if(error)return response({error:'Kunne ikke lagre. Prøv igjen.'},503)
  if(data){
   // Only the request that recorded completion may send a receipt. Email failure must not undo the reward.
   const confirmationEmailSent=await sendCustomerSurveyConfirmation(data.email)
   await sendSurveyAdminNotification(db,data.email,answers)
   return response({ok:true,confirmationEmailSent})
  }
  const existing=await db.from('customer_survey_2026').select('completed_at').eq('email',email).maybeSingle()
  if(existing.error)return response({error:'Kunne ikke lagre. Prøv igjen.'},503)
  if(existing.data?.completed_at)return response({ok:true,alreadyCompleted:true})
  return response({error:'Start undersøkelsen på nytt med e-postadressen din.'},403)
 }
 return response({error:'Ugyldig forespørsel.'},400)
}
