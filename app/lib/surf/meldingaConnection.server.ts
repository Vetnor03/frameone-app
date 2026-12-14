import { createHash } from 'node:crypto'
import { getAuthenticatedUserId, getSupabaseAdmin } from '@/app/lib/integrations/spond/server'

// Fail-closed connection lookup for future score paths. Do not trust a client
// connected flag or infer a frame from an account's first membership.
export async function resolveMeldingaConnection(req: Request, requestedDeviceId?: string | null): Promise<{connected:boolean;deviceId:string|null}> {
  const off = {connected:false,deviceId:null}
  if (process.env.MELDINGA_CONNECT_ENABLED !== '1' || process.env.MELDINGA_ENHANCEMENT_ENABLED !== '1') return off
  const bearer = req.headers.get('authorization') || ''
  if (!bearer.startsWith('Bearer ')) return off
  const token = bearer.slice(7).trim()
  if (!token) return off
  try {
    const admin = getSupabaseAdmin()
    const userId = await getAuthenticatedUserId(req)
    let deviceId: string
    if (userId) {
      deviceId = String(requestedDeviceId || '').trim()
      if (!deviceId) return off
      const member = await admin.from('device_members').select('role').eq('device_id',deviceId).eq('user_id',userId).maybeSingle()
      if (member.error || !member.data) return off
    } else {
      const hash = createHash('sha256').update(token).digest('hex')
      const device = await admin.from('devices').select('device_id').eq('device_token_hash',hash).maybeSingle()
      if (device.error || !device.data?.device_id) return off
      deviceId = String(device.data.device_id)
      if (requestedDeviceId && requestedDeviceId !== deviceId) return off
    }
    const integration = await admin.from('surf_meldinga_connections').select('device_id').eq('device_id',deviceId).maybeSingle()
    if (integration.error || !integration.data) return off
    return {connected:true,deviceId}
  } catch {
    return off
  }
}
