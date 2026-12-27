import { createClient } from '@supabase/supabase-js';
import { models } from '../../../RemindArt/models';
export async function POST(req:Request){
 const fail=()=>Response.json({ok:false},{status:400});
 if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return fail();
 const data=await req.json().catch(()=>null) as Record<string,unknown>|null;
 if(!data||typeof data.intent!=='string')return fail();
 const email=typeof data?.email==='string'?data.email.trim().toLowerCase():'';
 const model=models.find(m=>m.size===data?.size);
 if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||data.consent!==true||data.company)return fail();
 const support=data.intent==='support';
 if(!support && (!model||!['yes','maybe','no'].includes(data.intent)))return fail();
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const unavailable=()=>Response.json({ok:false},{status:503});
 if(!url||!key)return unavailable();
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 if(support){
   const {error}=await db.from('remind_art_support_interest').upsert({email,consent_at:new Date().toISOString()},{onConflict:'email'});
   return error?unavailable():Response.json({ok:true});
 }
 if(!model)return fail();
 const {error}=await db.from('remind_art_interest').upsert({
   email,size:model.size,price_nok:model.price,intent:data.intent,consent_at:new Date().toISOString()
 },{onConflict:'email'});
 if(error)return unavailable();
 return Response.json({ok:true});
}
