import { NextResponse } from 'next/server'
import { authenticateUserForDevice, deviceIdFrom } from '@/app/lib/device/updateStateAuth'
import { REMINDER_CELL_SOURCES } from '@/app/lib/device/reminderCellSources.mjs'
import { connectedReminderSourceKeys, loadConnectedReminderSourceUsers } from '@/app/lib/device/reminderSourceDiscovery'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const deviceId = deviceIdFrom(new URL(req.url).searchParams.get('device_id'))
  if (!deviceId) return NextResponse.json({ error: 'Missing device_id' }, { status: 400 })
  const auth = await authenticateUserForDevice(req, deviceId)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  try {
    const { data, error } = await auth.supabase.from('device_members').select('user_id').eq('device_id', deviceId)
    if (error) throw error
    const members = [...new Set((data || []).map(row => String(row.user_id)))]
    const users = await loadConnectedReminderSourceUsers(auth.supabase, members, deviceId)
    return NextResponse.json({ sources: connectedReminderSourceKeys(users, REMINDER_CELL_SOURCES) }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch {
    return NextResponse.json({ error: 'Could not discover reminder sources' }, { status: 500 })
  }
}
