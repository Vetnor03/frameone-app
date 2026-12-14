import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { SURF_MODEL_VERSION } from '@/app/lib/surfScoring'
import { osloDate } from '@/app/lib/surf/meldingaReference'
import { fitInputCandidates } from '@/app/lib/surf/meldingaInputCalibration'

export const runtime='nodejs'
export const dynamic='force-dynamic'

export async function GET(req:Request){
  const secret=process.env.CRON_SECRET
  if(!secret)return NextResponse.json({error:'Cron not configured'},{status:503})
  if(req.headers.get('authorization')!=='Bearer '+secret)return NextResponse.json({error:'Unauthorized'},{status:401})
  if(process.env.MELDINGA_SHADOW_ENABLED!=='1')return NextResponse.json({ok:true,disabled:true})
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
  if(!url||!key)return NextResponse.json({error:'Storage not configured'},{status:503})
  const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const now=new Date(),today=osloDate(now)
  const start=osloDate(new Date(now.getTime()-30*86400000))
  try{
    const snapshots:unknown[]=[]
    const pageSize=500
    // At most 30 completed days * 100 quarter-hours (DST); no raw reference
    // payloads, only whitelisted snapshot comparison fields.
    for(let offset=0;offset<=3000;offset+=pageSize){
      const page=await admin.from('surf_reference_snapshots')
        .select('spot_id,forecast_date,fetched_at,model_version,comparison_status,comparison')
        .eq('spot_id','bore').eq('model_version',SURF_MODEL_VERSION)
        .gte('forecast_date',start).lt('forecast_date',today)
        .order('poll_slot',{ascending:true}).range(offset,offset+pageSize-1)
      if(page.error)throw new Error('Snapshot read failed')
      snapshots.push(...(page.data??[]))
      if(!page.data||page.data.length<pageSize)break
      if(offset===3000)throw new Error('Unexpected snapshot count')
    }
    const report=fitInputCandidates(snapshots,SURF_MODEL_VERSION,now)
    // Report only, no score modification or auto-approval.
    console.info('[meldinga-input-calibration]',JSON.stringify(report))
    return NextResponse.json({ok:true,lookbackStart:start,lookbackEndExclusive:today,snapshots:snapshots.length,...report},{headers:{'Cache-Control':'no-store'}})
  }catch{
    console.warn('[meldinga-input-calibration] report failed')
    return NextResponse.json({error:'Calibration report failed'},{status:502})
  }
}
