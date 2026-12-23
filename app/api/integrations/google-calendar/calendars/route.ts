import { NextResponse } from 'next/server'
import { getAuthenticatedUserId } from '@/app/lib/integrations/spond/server'
import { googleCalendarChoices, saveGoogleCalendarChoices } from '@/app/lib/integrations/google-calendar/server'
import { validCalendarSelection } from '@/app/lib/integrations/google-calendar/client'
import { calendarFailure } from '@/app/lib/integrations/google-calendar/feedback'

export const runtime = 'nodejs'

async function calendars(req: Request) {
  const headers = { 'Cache-Control': 'private, no-store' }
  const userId = await getAuthenticatedUserId(req)
  if (!userId) return NextResponse.json({ code: 'reconnect' }, { status: 401, headers })
  try {
    if (req.method === 'GET') return NextResponse.json(await googleCalendarChoices(userId), { headers })
    const body = await req.json().catch(() => null)
    if (!validCalendarSelection(body?.calendarIds)) throw new Error('invalid_selection')
    return NextResponse.json(await saveGoogleCalendarChoices(userId, body.calendarIds), { headers })
  } catch (error) {
    const code = calendarFailure(error)
    console.warn('[google-calendar:selection]', req.method, code)
    return NextResponse.json({ code }, { status: code === 'invalid_selection' ? 400 : 502, headers })
  }
}

export { calendars as GET, calendars as POST }
