import { NextResponse } from 'next/server'
import { getAuthenticatedUserId, publicIntegrationStatus, spondUserMessage, syncSpondFromStoredConnection } from '@/app/lib/integrations/spond/server'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    // Manual sync still forces a refresh; automatic Reminders loads respect
    // the existing 30-minute staleness limit to avoid extra Spond requests.
    const force = new URL(req.url).searchParams.get('force') !== 'false'
    const result = await syncSpondFromStoredConnection(userId, { force })
    return NextResponse.json({ provider: 'spond', connected: result.connected, skipped: result.skipped, item_count: result.itemCount })
  } catch (error) {
    return NextResponse.json({ ...publicIntegrationStatus({ status: 'reconnect_required' }), error: spondUserMessage(error) }, { status: 400 })
  }
}
