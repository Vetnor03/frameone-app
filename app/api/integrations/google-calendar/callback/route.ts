import { calendarFailure, calendarErrorCode } from '@/app/lib/integrations/google-calendar/feedback'
import { NextRequest, NextResponse } from 'next/server'
import { exchangeGoogleCode } from '@/app/lib/integrations/google-calendar/client'
import { connectGoogleCalendarForUser, GOOGLE_OAUTH_COOKIE, verifyGoogleOAuthState } from '@/app/lib/integrations/google-calendar/server'
import { connectGoogleTasksForUser, GOOGLE_TASKS_OAUTH_COOKIE } from '@/app/lib/integrations/google-tasks/server'
import { getSupabaseAdmin } from '@/app/lib/integrations/spond/server'
import { activateGoogleTasksForFrame } from '@/app/lib/integrations/google-tasks/frameActivation'

export const runtime = 'nodejs'
type Purpose = 'google-calendar' | 'google-tasks'

function redirectBack(req: NextRequest, purpose: Purpose, status: 'connected' | 'error', message?: string) {
  const url = new URL('/', req.url)
  url.searchParams.set(purpose === 'google-tasks' ? 'google_tasks' : 'google_calendar', status)
  if (message && purpose === 'google-calendar') {
    const code = calendarErrorCode(message)
    url.searchParams.set('calendar_error', code)
    console.warn('[google-calendar:connection-failed]', code)
  } else if (message) url.searchParams.set('message', message.slice(0, 160))
  const response = NextResponse.redirect(url)
  response.cookies.delete({ name: purpose === 'google-tasks' ? GOOGLE_TASKS_OAUTH_COOKIE : GOOGLE_OAUTH_COOKIE, path: '/api/integrations/google-calendar/callback' })
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  let purpose: Purpose = req.cookies.has(GOOGLE_TASKS_OAUTH_COOKIE) ? 'google-tasks' : 'google-calendar'
  if (url.searchParams.has('error')) return redirectBack(req, purpose, 'error', purpose === 'google-calendar' ? 'denied' : 'Google access was cancelled or denied.')
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  if (!code || !state || code.length > 4096) return redirectBack(req, purpose, 'error', purpose === 'google-calendar' ? 'expired' : 'Google connection expired. Please try again.')
  try {
    // Try each browser-bound nonce, and ONLY accept the purpose in the signed state.
    // The callback is shared with Calendar, but tasks cannot replace Calendar tokens.
    let verified: { userId: string; timeZone: string; purpose: Purpose; verifier: string; deviceId?: string } | null = null
    for (const candidate of [
      { purpose: 'google-tasks' as const, cookie: GOOGLE_TASKS_OAUTH_COOKIE },
      { purpose: 'google-calendar' as const, cookie: GOOGLE_OAUTH_COOKIE },
    ]) {
      const [nonce, verifier] = (req.cookies.get(candidate.cookie)?.value || '').split('.')
      if (!nonce || !verifier) continue
      try {
        const result = verifyGoogleOAuthState(state, nonce)
        if (result.purpose === candidate.purpose) {
          verified = {...result, verifier}
          break
        }
      } catch { /* Another integration's state must not validate this cookie. */ }
    }
    if (!verified) return redirectBack(req, purpose, 'error', purpose === 'google-calendar' ? 'expired' : 'Google connection expired. Please try again.')
    purpose = verified.purpose
    const tokens = await exchangeGoogleCode(code, verified.verifier)
    if (purpose === 'google-tasks') {
      await connectGoogleTasksForUser(verified.userId, tokens, verified.timeZone)
      if (verified.deviceId) {
        try {
          await activateGoogleTasksForFrame(getSupabaseAdmin(), verified.userId, verified.deviceId)
        } catch {
          // The account is authorized. Same-browser clients can retry activation
          // using their existing device-bound callback marker; never claim that
          // the physical frame was updated here.
          console.warn('[google-tasks:frame-activation] Could not persist selected frame')
        }
      }
    } else await connectGoogleCalendarForUser(verified.userId, tokens, verified.timeZone)
    return redirectBack(req, purpose, 'connected')
  } catch (error) {
    if (purpose === 'google-calendar') return redirectBack(req, purpose, 'error', calendarFailure(error))
    console.warn('[google-oauth:callback]', error instanceof Error ? error.message : 'connection failed')
    return redirectBack(req, purpose, 'error', 'Could not connect Google account. Please retry.')
  }
}
