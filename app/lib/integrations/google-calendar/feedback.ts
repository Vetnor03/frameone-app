const messages = {
  denied: ['Google access was cancelled or denied. Allow calendar access to connect.', 'Google-tilgangen ble avbrutt eller avslått. Gi tilgang til kalenderne for å koble til.'],
  expired: ['Sign-in expired. Start again in Connect using the same browser.', 'Innloggingen utløp. Start på nytt i Connect i samme nettleser.'],
  reconnect: ['Reconnect Google Calendar and allow read access.', 'Koble til Google Calendar på nytt og gi lesetilgang.'],
  no_calendars: ['No readable calendars found. Check calendar visibility in Google.', 'Fant ingen lesbare kalendere. Sjekk hvilke kalendere som er synlige i Google.'],
  invalid_selection: ['Choose 1–20 available calendars. Reopen the list if a calendar has changed.', 'Velg 1–20 tilgjengelige kalendere. Åpne listen på nytt hvis en kalender er endret.'],
  busy: ['Google is temporarily unavailable. Try again in a few minutes.', 'Google er midlertidig utilgjengelig. Prøv igjen om noen minutter.'],
  event_limit: ['Too many upcoming events. Choose fewer calendars or reduce the events in Google.', 'For mange kommende avtaler. Velg færre kalendere eller reduser antall avtaler i Google.'],
  sync_failed: ['Could not sync Google Calendar. Check your connection and try again.', 'Kunne ikke synkronisere Google Calendar. Sjekk tilkoblingen og prøv igjen.'],
} as const

export function calendarErrorCode(value: unknown): keyof typeof messages {
  return typeof value === 'string' && Object.hasOwn(messages, value) ? value as keyof typeof messages : 'sync_failed'
}

export function calendarFailure(error: unknown): keyof typeof messages {
  const message = error instanceof Error ? error.message : ''
  if (/too many upcoming events|result too large|cache exceeds/i.test(message)) return 'event_limit'
  if (/offline access|invalid_grant|requires reconnection|API failed: 40[13]/i.test(message)) return 'reconnect'
  if (/API failed: (429|5\d\d)/.test(message)) return 'busy'
  return calendarErrorCode(message)
}

export function calendarMessage(code: unknown, norwegian: boolean) {
  return messages[calendarErrorCode(code)][norwegian ? 1 : 0]
}
