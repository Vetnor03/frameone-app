import { NextResponse } from 'next/server'
import { authenticateUserForDevice, deviceIdFrom } from '@/app/lib/device/updateStateAuth'
import { publishPilotRevision } from '@/app/lib/device/mqttPilotPublish'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const deviceId = deviceIdFrom((await req.json().catch(() => null))?.device_id)
  if (!deviceId) return NextResponse.json({ error: 'missing_device_id' }, { status: 400 })
  const auth = await authenticateUserForDevice(req, deviceId)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { data: device, error: lookupError } = await auth.supabase.from('devices')
    .select('owner_user_id, pilot_ended').eq('device_id', deviceId).maybeSingle()
  if (lookupError) return NextResponse.json({ error: 'lookup_failed' }, { status: 500 })
  if (!device || device.owner_user_id !== auth.userId || device.pilot_ended) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  // Covers a missed MQTT hint and the two-minute periodic HTTPS probe.
  const until = new Date(Date.now() + 180_000).toISOString()
  const { data, error } = await auth.supabase.from('device_update_state')
    .upsert({ device_id: deviceId, wifi_setup_until: until }, { onConflict: 'device_id' })
    .select('requested_revision').single()
  if (error) return NextResponse.json({ error: 'queue_failed' }, { status: 503 })
  // Only nudge the verifier. Never advance the display revision.
  if (data?.requested_revision > 0) {
    await publishPilotRevision(deviceId, data.requested_revision).catch(() => undefined)
  }
  return NextResponse.json({ expires_at: until }, { status: 202 })
}
