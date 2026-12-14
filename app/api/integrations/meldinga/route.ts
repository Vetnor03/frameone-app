import { NextResponse } from 'next/server'
import { getAuthenticatedUserId, getSupabaseAdmin } from '@/app/lib/integrations/spond/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const TABLE = 'surf_meldinga_connections'
function result(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}
async function authorized(req: Request, deviceId: string) {
  const userId = await getAuthenticatedUserId(req)
  if (!userId) return { ok:false as const, error: result({error:'Unauthorized'},401) }
  if (!deviceId || deviceId.length > 200) return { ok:false as const, error: result({error:'Missing or invalid deviceId'},400) }
  const admin = getSupabaseAdmin()
  const member = await admin.from('device_members').select('role').eq('device_id',deviceId).eq('user_id',userId).maybeSingle()
  if (member.error) return {ok:false as const,error:result({error:'Membership unavailable'},503)}
  if (!member.data) return {ok:false as const,error:result({error:'Forbidden'},403)}
  return {ok:true as const,admin,userId,canManage:['owner','admin'].includes(String(member.data.role))}
}
export async function GET(req: Request) {
  const available = process.env.MELDINGA_CONNECT_ENABLED === '1'
  try {
    const deviceId = new URL(req.url).searchParams.get('deviceId')?.trim() || ''
    const access = await authorized(req,deviceId)
    if (!access.ok) return access.error
    const row = await access.admin.from(TABLE).select('device_id').eq('device_id',deviceId).maybeSingle()
    if (row.error) return available ? result({error:'Connection unavailable'},503) : result({available:false,connected:false,canManage:false})
    return result({available,connected:!!row.data,canManage:access.canManage})
  } catch { return result({error:'Connection unavailable'},503) }
}
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(()=>null)
    if (!body || typeof body.deviceId !== 'string' || typeof body.connected !== 'boolean') return result({error:'Invalid request'},400)
    const deviceId = body.deviceId.trim()
    if (body.connected && process.env.MELDINGA_CONNECT_ENABLED !== '1') return result({error:'Integration not available'},503)
    const access = await authorized(req,deviceId)
    if (!access.ok) return access.error
    if (!access.canManage) return result({error:'Forbidden'},403)
    // One independent row per frame; no third-party credentials are needed.
    const write = body.connected
      ? await access.admin.from(TABLE).upsert({device_id:deviceId,connected_by:access.userId,updated_at:new Date().toISOString()},{onConflict:'device_id'})
      : await access.admin.from(TABLE).delete().eq('device_id',deviceId)
    if (write.error) return result({error:'Could not update connection'},503)
    return result({available:process.env.MELDINGA_CONNECT_ENABLED==='1',connected:body.connected,canManage:true})
  } catch { return result({error:'Could not update connection'},503) }
}
