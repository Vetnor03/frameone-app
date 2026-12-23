import { authenticatePhysicalDevice, deviceIdFrom } from '@/app/lib/device/updateStateAuth'
import { pilotEndedForDevice } from '@/app/lib/device/pilotLifecycle'

export async function POST(req: Request) {
  const deviceId = deviceIdFrom((await req.json().catch(() => null))?.device_id)
  if (!deviceId) return new Response(null, { status: 400 })
  const auth = await authenticatePhysicalDevice(req, deviceId)
  if ('error' in auth) return new Response(null, { status: auth.status })
  if (await pilotEndedForDevice(auth.supabase, deviceId)) return new Response(null, { status: 403 })

  // Atomically consume once, even if two probes saw the same pending flag.
  const { data, error } = await auth.supabase.from('device_update_state')
    .update({ wifi_setup_until: null }).eq('device_id', deviceId)
    .gt('wifi_setup_until', new Date().toISOString()).select('device_id').maybeSingle()
  if (error) return new Response(null, { status: 503 })
  return data ? new Response('claimed') : new Response(null, { status: 409 })
}
