import { wasteCollectionDisplayTitle, type WasteDisplayLanguage } from '../integrations/waste/display.ts'
import { localEventGroupKeyFromRaw, groupSkipId } from '../integrations/local-events/grouping.ts'
import { isTeamsMeetingVisibleAt } from '../integrations/teams/visibility.ts'

export type ReminderRepeatKey =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'weekdays'
  | '2weeks'
  | '4weeks'
  | 'monthly'
  | 'halfyear'
  | 'yearly'
  | '2years'
  | 'custom'

export type DeviceReminderSource = 'spond' | 'teams' | 'google-calendar' | 'waste' | 'remind' | 'local-events' | 'bonnetid' | 'todoist' | 'microsoft-todo' | 'google-tasks' | 'calendar-link' | 'familywall'

export type DeviceReminderItem = {
  reminder_id: string
  title: string
  occurrence_date: string
  // A manual reminder with an end clock but no start clock has its weekly
  // deadline on the resolved end date. The legacy agenda retains its start date.
  week_occurrence_date?: string
  display_date: string
  days_until: number
  is_overdue: boolean
  repeat: ReminderRepeatKey
  due_time: string | null
  display_time: string | null
  /** Explicit all-day calendar/event marker; untimed manual tasks are not all-day events. */
  is_all_day?: boolean
  source?: DeviceReminderSource
  is_user_created?: boolean
  external_id?: string
  raw?: Record<string, unknown>
  provider?: string
}

// Compact visual-only capability for new firmware. Explicit source kinds
// are authoritative even if a task has a clock time or an event is all-day.
// Do not derive a type from a title, the due time, or an ambiguous source.
export type DeviceReminderKind = 1 | 2 // task, calendar event

export function deviceReminderKindFields(
  item: Pick<DeviceReminderItem, 'source'>,
  requested: boolean,
): { kind?: DeviceReminderKind } {
  if (!requested) return {}
  switch (item.source) {
    case 'google-tasks':
    case 'microsoft-todo':
    case 'todoist':
      return { kind: 1 }
    case 'google-calendar':
    case 'calendar-link':
    case 'familywall': // this feed accepts only FamilyWall calendar events
    case 'teams':
    case 'spond':
    case 'local-events':
      return { kind: 2 }
    default:
      return {}
  }
}

export type IntegrationItemRow = {
  id: string
  user_id: string
  provider: string
  external_id: string
  title: string | null
  body: string | null
  starts_at: string | null
  due_at: string | null
  priority: number | null
  raw?: Record<string, unknown> | null
}

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function getDatePartsInTimeZone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const parts = formatter.formatToParts(date)
  const year = Number(parts.find((p) => p.type === 'year')?.value)
  const month = Number(parts.find((p) => p.type === 'month')?.value)
  const day = Number(parts.find((p) => p.type === 'day')?.value)

  return { year, month, day }
}

function getClockPartsInTimeZone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })

  const parts = formatter.formatToParts(date)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value)

  return { hour, minute }
}

function parseYmdToLocalDate(ymd: string) {
  const [y, m, d] = String(ymd || '').split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null
  return new Date(y, m - 1, d)
}

function addDaysLocal(d: Date, days: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

function formatDisplayDate(occurrenceYmd: string, todayYmd: string) {
  if (occurrenceYmd === todayYmd) return 'Today'

  const today = parseYmdToLocalDate(todayYmd)
  const occurrence = parseYmdToLocalDate(occurrenceYmd)
  if (!today || !occurrence) return occurrenceYmd

  const tomorrow = addDaysLocal(today, 1)
  const tomorrowYmd = `${tomorrow.getFullYear()}-${pad2(tomorrow.getMonth() + 1)}-${pad2(tomorrow.getDate())}`
  if (tomorrowYmd === occurrenceYmd) return 'Tomorrow'

  return `${pad2(occurrence.getDate())}.${pad2(occurrence.getMonth() + 1)}.${occurrence.getFullYear()}`
}

function diffDaysFromYmd(fromYmd: string, toYmd: string) {
  const from = parseYmdToLocalDate(fromYmd)
  const to = parseYmdToLocalDate(toYmd)
  if (!from || !to) return 0

  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate())

  return Math.round((toUtc - fromUtc) / 86400000)
}

export function isoToYmdInTimeZone(value: string, timeZone: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = getDatePartsInTimeZone(date, timeZone)
  if (!Number.isFinite(parts.year) || !Number.isFinite(parts.month) || !Number.isFinite(parts.day)) return null
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`
}

export function isoToHmInTimeZone(value: string, timeZone: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = getClockPartsInTimeZone(date, timeZone)
  if (!Number.isFinite(parts.hour) || !Number.isFinite(parts.minute)) return null
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`
}

export function isSpondEventExternalId(externalId: string | null | undefined) {
  return String(externalId || '').trim().startsWith('event:')
}

export function buildSpondReminderItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  includeOverdue: boolean,
  now = new Date()
): DeviceReminderItem[] {
  return rows.flatMap((row) => {
    const title = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    if (!title || !externalId || !isSpondEventExternalId(externalId)) return []

    const timestamp = row.starts_at || row.due_at
    // Spond events are upcoming commitments, just like Teams meetings.
    // Checking only the calendar date leaves an 18:00 event visible after
    // the 18:00 scheduled wake. Preserve the opt-in overdue diagnostics.
    if (timestamp && !includeOverdue && new Date(timestamp).getTime() <= now.getTime()) return []
    const occurrenceDate = timestamp ? isoToYmdInTimeZone(timestamp, timeZone) : todayYmd
    if (!occurrenceDate) return []
    if (occurrenceDate > horizonEndYmd) return []

    const daysUntil = diffDaysFromYmd(todayYmd, occurrenceDate)
    if (!includeOverdue && daysUntil < 0) return []

    const displayTime = timestamp ? isoToHmInTimeZone(timestamp, timeZone) : null

    return [{
      reminder_id: `spond:${externalId}`,
      title,
      occurrence_date: occurrenceDate,
      display_date: timestamp ? formatDisplayDate(occurrenceDate, todayYmd) : 'Spond',
      days_until: daysUntil,
      is_overdue: daysUntil < 0,
      repeat: 'none' as ReminderRepeatKey,
      due_time: displayTime,
      display_time: displayTime,
      source: 'spond' as const,
      external_id: externalId,
    }]
  })
}

export function buildTeamsMeetingItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  now = new Date()
): DeviceReminderItem[] {
  return rows.flatMap((row) => {
    const title = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    const startsAt = row.starts_at
    if (!title || !externalId || !startsAt) return []
    if (!isTeamsMeetingVisibleAt(startsAt, now)) return []

    const occurrenceDate = isoToYmdInTimeZone(startsAt, timeZone)
    if (!occurrenceDate) return []
    if (occurrenceDate > horizonEndYmd) return []

    const displayTime = isoToHmInTimeZone(startsAt, timeZone)
    const daysUntil = diffDaysFromYmd(todayYmd, occurrenceDate)
    return [{
      reminder_id: `teams:${externalId}`,
      title,
      occurrence_date: occurrenceDate,
      display_date: formatDisplayDate(occurrenceDate, todayYmd),
      days_until: daysUntil,
      is_overdue: false,
      repeat: 'none' as ReminderRepeatKey,
      due_time: displayTime,
      display_time: displayTime,
      source: 'teams' as const,
      external_id: externalId,
    }]
  })
}

export function buildGoogleCalendarItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  now = new Date()
): DeviceReminderItem[] {
  return rows.flatMap((row) => {
    const title = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    const allDay = row.raw?.all_day === true
    const occurrenceDate = allDay && typeof row.raw?.date === 'string'
      ? row.raw.date
      : row.starts_at ? isoToYmdInTimeZone(row.starts_at, timeZone) : ''
    if (!title || !externalId || !occurrenceDate || occurrenceDate < todayYmd || occurrenceDate > horizonEndYmd) return []
    if (!allDay && (!row.starts_at || !isTeamsMeetingVisibleAt(row.starts_at, now))) return []
    const displayTime = allDay ? null : isoToHmInTimeZone(row.starts_at as string, timeZone)
    const daysUntil = diffDaysFromYmd(todayYmd, occurrenceDate)
    return [{
      reminder_id: 'google-calendar:' + externalId,
      title,
      occurrence_date: occurrenceDate,
      display_date: formatDisplayDate(occurrenceDate, todayYmd),
      days_until: daysUntil,
      is_overdue: false,
      repeat: 'none' as ReminderRepeatKey,
      due_time: displayTime,
      display_time: displayTime,
      source: 'google-calendar' as const,
      is_all_day: allDay,
      external_id: externalId,
    }]
  })
}


/** Reuse calendar date/expiry semantics; subscription content is never AI-optimized. */
export function buildCalendarLinkItems(
  rows: IntegrationItemRow[], todayYmd: string, horizonEndYmd: string,
  timeZone: string, now = new Date()
): DeviceReminderItem[] {
  return buildGoogleCalendarItems(rows, todayYmd, horizonEndYmd, timeZone, now).map(item => ({
    ...item, source: 'calendar-link' as const,
    reminder_id: 'calendar-link:' + (item.external_id || ''),
  }))
}

export function buildFamilyWallCalendarItems(
  rows: IntegrationItemRow[], todayYmd: string, horizonEndYmd: string,
  timeZone: string, now = new Date()
): DeviceReminderItem[] {
  return buildGoogleCalendarItems(rows.filter(row => row.raw?.source === 'familywall' && row.raw?.type === 'event'), todayYmd, horizonEndYmd, timeZone, now).map(item => ({
    ...item, source: 'familywall' as const,
    reminder_id: 'familywall:' + (item.external_id || ''),
  }))
}

/** A Todoist task remains a task after its clock time; only completion removes it. */
function buildImportedTaskReminderItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  includeOverdue: boolean,
  source: 'todoist' | 'microsoft-todo' | 'google-tasks'
): DeviceReminderItem[] {
  return rows.flatMap(row => {
    if (row.raw?.source !== source || row.raw?.type !== 'task') return []
    const title = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    if (!title || !externalId) return []
    const allDay = row.raw.all_day === true
    const rawDate = typeof row.raw.date === 'string' ? row.raw.date : ''
    const floatingTime = typeof row.raw.floating_time === 'string' && /^\d{2}:\d{2}$/.test(row.raw.floating_time)
      ? row.raw.floating_time : null
    const floatingDate = floatingTime && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null
    const occurrenceDate = (allDay && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) || floatingDate
      ? rawDate : row.starts_at ? isoToYmdInTimeZone(row.starts_at, timeZone) : null
    if (!occurrenceDate || occurrenceDate > horizonEndYmd || (!includeOverdue && occurrenceDate < todayYmd)) return []
    const displayTime = allDay ? null : floatingTime || (row.starts_at ? isoToHmInTimeZone(row.starts_at, timeZone) : null)
    const daysUntil = diffDaysFromYmd(todayYmd, occurrenceDate)
    return [{
      reminder_id: source + ':' + externalId,
      title,
      occurrence_date: occurrenceDate,
      display_date: formatDisplayDate(occurrenceDate, todayYmd),
      days_until: daysUntil,
      is_overdue: daysUntil < 0,
      repeat: 'none' as ReminderRepeatKey,
      due_time: displayTime,
      display_time: displayTime,
      source,
      is_all_day: allDay,
      external_id: externalId,
    }]
  })
}

export function buildTodoistReminderItems(
  rows: IntegrationItemRow[], todayYmd: string, horizonEndYmd: string,
  timeZone: string, includeOverdue: boolean
): DeviceReminderItem[] {
  return buildImportedTaskReminderItems(rows, todayYmd, horizonEndYmd, timeZone, includeOverdue, 'todoist')
}

export function buildMicrosoftTodoReminderItems(
  rows: IntegrationItemRow[], todayYmd: string, horizonEndYmd: string,
  timeZone: string, includeOverdue: boolean
): DeviceReminderItem[] {
  return buildImportedTaskReminderItems(rows, todayYmd, horizonEndYmd, timeZone, includeOverdue, 'microsoft-todo')
}

export function buildGoogleTasksReminderItems(
  rows: IntegrationItemRow[], todayYmd: string, horizonEndYmd: string,
  timeZone: string, includeOverdue: boolean
): DeviceReminderItem[] {
  return buildImportedTaskReminderItems(rows, todayYmd, horizonEndYmd, timeZone, includeOverdue, 'google-tasks')
}

export function buildIrnReminderItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  now = new Date()
): DeviceReminderItem[] {
  return rows.flatMap(row => {
    const title = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    const raw = row.raw || {}
    const kind = raw.type
    if (!title || !externalId || raw.source !== 'bonnetid' ||
        (kind !== 'prayer_time' && kind !== 'holiday' && kind !== 'event')) return []

    // Official provider calendar items are shared with prayer times under IRN.
    // This supports a future endpoint, but does not invent holiday dates.
    const allDay = kind === 'holiday' || raw.all_day === true || raw.allDay === true
    const rawDate = typeof raw.date === 'string' ? raw.date : ''
    const startsAt = String(row.starts_at || '')
    const timestamp = Date.parse(startsAt)
    if (!allDay && (!Number.isFinite(timestamp) || timestamp <= now.getTime())) return []

    const date = allDay
      ? (/^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : Number.isFinite(timestamp) ? isoToYmdInTimeZone(startsAt, timeZone) : '')
      : isoToYmdInTimeZone(startsAt, timeZone)
    const time = allDay ? null : isoToHmInTimeZone(startsAt, timeZone)
    if (!date || (!allDay && !time) || date > horizonEndYmd || date < todayYmd) return []

    return [{
      reminder_id: 'bonnetid:' + externalId,
      title,
      occurrence_date: date,
      display_date: formatDisplayDate(date, todayYmd),
      days_until: diffDaysFromYmd(todayYmd, date),
      is_overdue: false,
      repeat: 'none' as ReminderRepeatKey,
      due_time: time,
      display_time: time,
      source: 'bonnetid' as const,
      is_all_day: allDay,
      external_id: externalId,
    }]
  })
}

/** @deprecated The IRN source also supports holidays and events. */
export const buildBonnetidPrayerItems = buildIrnReminderItems

export function buildWasteCollectionItems(
  rows: IntegrationItemRow[],
  todayYmd: string,
  horizonEndYmd: string,
  timeZone: string,
  includeOverdue: boolean,
  language: WasteDisplayLanguage = 'no'
): DeviceReminderItem[] {
  const seen = new Set<string>()
  return rows.flatMap((row) => {
    const storedTitle = String(row.title || '').trim()
    const externalId = String(row.external_id || '').trim()
    if (!storedTitle || !externalId) return []

    const raw = row.raw && typeof row.raw === 'object' ? row.raw : {}
    if (raw.source !== 'waste' || raw.type !== 'waste_collection') return []
    const title = wasteCollectionDisplayTitle(raw.normalized_type || raw.waste_fraction, language, raw.original_provider_label) || storedTitle

    const dateFromRaw = typeof raw.date === 'string' ? raw.date.slice(0, 10) : ''
    const occurrenceDate = /^\d{4}-\d{2}-\d{2}$/.test(dateFromRaw)
      ? dateFromRaw
      : row.starts_at ? isoToYmdInTimeZone(row.starts_at, timeZone) : null
    if (!occurrenceDate) return []
    if (occurrenceDate > horizonEndYmd) return []

    const daysUntil = diffDaysFromYmd(todayYmd, occurrenceDate)
    if (!includeOverdue && daysUntil < 0) return []

    const duplicateKey = `${occurrenceDate}__${String(raw.normalized_type || raw.waste_fraction || title).toLowerCase()}`
    if (seen.has(duplicateKey)) return []
    seen.add(duplicateKey)

    return [{
      reminder_id: `waste:${externalId}`,
      title,
      occurrence_date: occurrenceDate,
      display_date: formatDisplayDate(occurrenceDate, todayYmd),
      days_until: daysUntil,
      is_overdue: daysUntil < 0,
      repeat: 'none' as ReminderRepeatKey,
      due_time: null,
      display_time: null,
      source: 'waste' as const,
      external_id: externalId,
    }]
  })
}


export const LOCAL_EVENTS_FRAME_TIME_ZONE = 'Europe/Oslo'
export const LOCAL_EVENTS_FRAME_PROVIDER = 'edge-of-norway'

export type LocalEventSkipRow = {
  device_id: string
  provider: string
  external_event_id: string
  skipped: boolean | null
}

function normalizedTitle(value: string) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('nb-NO')
}

function localEventDateFromRow(row: IntegrationItemRow) {
  const raw = row.raw && typeof row.raw === 'object' ? row.raw : {}
  const rawDate = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.date) ? raw.date.slice(0, 10) : ''
  if (rawDate) return rawDate
  const timestamp = row.starts_at || row.due_at
  return timestamp ? isoToYmdInTimeZone(timestamp, LOCAL_EVENTS_FRAME_TIME_ZONE) : null
}

function localEventIsAllDay(row: IntegrationItemRow) {
  const raw = row.raw && typeof row.raw === 'object' ? row.raw : {}
  // Imported public Events use raw.allDay and retain a midnight starts_at for
  // stable database ordering. Recognize both provider and legacy formats.
  return raw.allDay === true || raw.all_day === true
}

export function buildLocalEventFrameItem(
  rows: IntegrationItemRow[],
  skipRows: LocalEventSkipRow[],
  todayYmd: string,
  now = new Date(),
  bookedGroupKeys: readonly string[] = []
): DeviceReminderItem[] {
  const skipped = new Set(
    skipRows
      .filter((row) => row.provider === LOCAL_EVENTS_FRAME_PROVIDER && row.skipped !== false)
      .map((row) => String(row.external_event_id || '').trim())
      .filter(Boolean)
  )

  const booked = new Set(bookedGroupKeys)
  const candidates = rows
    .filter((row) => row.provider === LOCAL_EVENTS_FRAME_PROVIDER)
    .filter((row) => {
      const title = String(row.title || '').trim()
      const externalId = String(row.external_id || '').trim()
      const groupKey = localEventGroupKeyFromRaw(row)
      return !!title && !!externalId && !skipped.has(externalId) && !skipped.has(groupSkipId(groupKey)) && !booked.has(groupKey)
    })

  const timed = (candidates
    .map((row) => {
      const startsAt = String(row.starts_at || '').trim()
      if (!startsAt || localEventIsAllDay(row)) return null
      const start = new Date(startsAt)
      const startMs = start.getTime()
      if (!Number.isFinite(startMs) || now.getTime() >= startMs) return null
      const occurrenceDate = isoToYmdInTimeZone(startsAt, LOCAL_EVENTS_FRAME_TIME_ZONE)
      const displayTime = isoToHmInTimeZone(startsAt, LOCAL_EVENTS_FRAME_TIME_ZONE)
      if (!occurrenceDate || !displayTime) return null
      return { row, kind: 'timed' as const, startMs, occurrenceDate, displayTime, titleKey: normalizedTitle(String(row.title || '')) }
    })
    .filter(Boolean) as Array<{ row: IntegrationItemRow; kind: 'timed'; startMs: number; occurrenceDate: string; displayTime: string; titleKey: string }>)

  const allDay = (candidates
    .map((row) => {
      if (!localEventIsAllDay(row)) return null
      const occurrenceDate = localEventDateFromRow(row)
      if (!occurrenceDate || occurrenceDate < todayYmd) return null
      return { row, kind: 'all-day' as const, startMs: Number.POSITIVE_INFINITY, occurrenceDate, displayTime: null, titleKey: normalizedTitle(String(row.title || '')) }
    })
    .filter(Boolean) as Array<{ row: IntegrationItemRow; kind: 'all-day'; startMs: number; occurrenceDate: string; displayTime: null; titleKey: string }>)

  const selections = [...timed, ...allDay]
    .sort((a, b) => {
      if (a.occurrenceDate !== b.occurrenceDate) return a.occurrenceDate.localeCompare(b.occurrenceDate)
      const at = a.displayTime || '99:99'
      const bt = b.displayTime || '99:99'
      if (at !== bt) return at.localeCompare(bt)
      if (a.kind !== b.kind) return a.kind === 'timed' ? -1 : 1
      return a.titleKey.localeCompare(b.titleKey, 'nb-NO') || String(a.row.external_id).localeCompare(String(b.row.external_id))
    })

  // Only the earliest upcoming performance represents the group on the frame.
  const shownGroups = new Set<string>()
  return selections.filter((selection) => {
    const key = localEventGroupKeyFromRaw(selection.row)
    if (!key || shownGroups.has(key)) return false
    shownGroups.add(key)
    return true
  }).map((selection) => {
    const title = String(selection.row.title || '').trim()
    const allDaySelection = selection.kind === 'all-day'
    return {
    reminder_id: `local-events:${selection.row.external_id}`,
    title,
    occurrence_date: selection.occurrenceDate,
    display_date: allDaySelection ? `${formatDisplayDate(selection.occurrenceDate, todayYmd)} • All day` : formatDisplayDate(selection.occurrenceDate, todayYmd),
    days_until: diffDaysFromYmd(todayYmd, selection.occurrenceDate),
    is_overdue: false,
    repeat: 'none',
    due_time: selection.displayTime,
    display_time: selection.displayTime,
    source: 'local-events',
    provider: LOCAL_EVENTS_FRAME_PROVIDER,
    external_id: String(selection.row.external_id),
    raw: { ...(selection.row.raw || {}), all_day: allDaySelection },
    }
  })
}

function normalizedSortTime(value: string | null | undefined) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return `${pad2(hour)}:${pad2(minute)}`
}

function isUserCreatedReminder(item: DeviceReminderItem) {
  return item.source === 'remind' && item.is_user_created !== false
}

export function reminderSortTimestamp(item: Pick<DeviceReminderItem, 'occurrence_date' | 'display_time' | 'due_time'>) {
  return `${item.occurrence_date} ${normalizedSortTime(item.display_time || item.due_time) || '99:99'}`
}

/**
 * Give tomorrow the primary frame space after 18:00 local time only when
 * today's entire feed is one explicitly all-day event (not an untimed
 * personal reminder) and at least one reminder is scheduled tomorrow.
 * The original items remain in their source calendars and in the app.
 */
export function preferTomorrowAfterSingleAllDayEvent(
  items: readonly DeviceReminderItem[],
  todayYmd: string,
  tomorrowYmd: string,
  localTimeHm: string
): DeviceReminderItem[] {
  if (!/^\d{2}:\d{2}$/.test(localTimeHm) || localTimeHm < '18:00') return [...items]

  const todayItems = items.filter(item => item.occurrence_date === todayYmd)
  if (todayItems.length !== 1 || todayItems[0].is_all_day !== true) return [...items]

  if (!items.some(item => item.occurrence_date === tomorrowYmd)) return [...items]

  return items.filter(item => item.occurrence_date !== todayYmd)
}

export function selectReminderDisplayGroups(items: DeviceReminderItem[], maxItems: number, multiDay = false) {
  if (!Number.isFinite(maxItems) || maxItems <= 0) return []

  const cap = Math.floor(maxItems)
  const orderedItems = sortReminderItems(items)

  if (multiDay) return orderedItems.filter(item => item.occurrence_date || item.display_date).slice(0, cap)

  // Dates always win before sources. This prevents a future personal reminder
  // from displacing an earlier day containing only integration items.
  const selectedGroupKeys: string[] = []
  for (const item of orderedItems) {
    const groupKey = item.occurrence_date || item.display_date
    if (!groupKey) continue
    if (!selectedGroupKeys.includes(groupKey)) selectedGroupKeys.push(groupKey)
    if (selectedGroupKeys.length >= 2) break
  }

  return orderedItems
    .filter((item) => selectedGroupKeys.includes(item.occurrence_date || item.display_date))
    .slice(0, cap)
}

export type ReminderVisibilityProfile = 'compact' | 'standard' | 'spacious'

function visibleReminderCapacity(item: DeviceReminderItem, profiles: readonly ReminderVisibilityProfile[]) {
  const isTodayOrTomorrow = item.days_until === 0 || item.days_until === 1
  if (!isTodayOrTomorrow) return 3
  return profiles.includes('compact') ? 3 : 4
}

/**
 * The firmware keeps API order inside each date bucket and then renders only a
 * prefix of that bucket. Retain the canonical chronological order in every
 * geometry while leaving overflow behind it for an accurate +N count.
 */
export function prioritizeReminderVisiblePrefix(
  items: readonly DeviceReminderItem[],
  profiles: readonly ReminderVisibilityProfile[] = ['standard']
) {
  const orderedItems = sortReminderItems(items)
  const groups = new Map<string, DeviceReminderItem[]>()

  for (const item of orderedItems) {
    const key = item.occurrence_date || item.display_date
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }

  const output: DeviceReminderItem[] = []
  for (const group of groups.values()) {
    if (group.length === 0) continue

    const capacity = visibleReminderCapacity(group[0], profiles)
    output.push(...group.slice(0, capacity), ...group.slice(capacity))
  }

  return output
}

export function compareReminderItems(a: DeviceReminderItem, b: DeviceReminderItem) {
  // occurrence_date and the displayed local time are the canonical occurrence
  // coordinates for every source. In particular, do not compare days_until
  // first: a stale/incorrect relative-day value must not override the date.
  if (a.occurrence_date < b.occurrence_date) return -1
  if (a.occurrence_date > b.occurrence_date) return 1

  // Local clock time wins for every source, including personal reminders.
  // Source priority only breaks exact time ties (or pairs of untimed items).
  const at = normalizedSortTime(a.display_time || a.due_time)
  const bt = normalizedSortTime(b.display_time || b.due_time)
  // Preserve the existing timed-before-all-day behavior while ensuring an
  // untimed item can never split or reorder the chronological timed sequence.
  if (at && bt && at !== bt) return at.localeCompare(bt)
  if (at !== bt) return at ? -1 : 1

  const sourceRank = (item: DeviceReminderItem) => {
    if (isUserCreatedReminder(item)) return 0
    if (item.source === 'teams') return 1
    if (item.source === 'spond') return 2
    if (item.source === 'waste') return 3
    if (item.source === 'local-events') return 4
    return 5
  }
  const as = sourceRank(a)
  const bs = sourceRank(b)
  if (as !== bs) return as - bs

  const titleOrder = a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
  if (titleOrder) return titleOrder

  // IDs make exact timestamp/title ties deterministic across database fetches,
  // integrations, JavaScript engines, physical layouts, and Mirror View.
  const aid = `${a.reminder_id}\u0000${a.external_id || ''}`
  const bid = `${b.reminder_id}\u0000${b.external_id || ''}`
  return aid.localeCompare(bid)
}

/** Canonical list builder used before any display capacity/layout selection. */
export function sortReminderItems(items: readonly DeviceReminderItem[]) {
  return [...items].sort(compareReminderItems)
}

// A week is seven consecutive local calendar dates starting today. A busy
// day cannot consume the budget of another day. Totals are calculated before
// capping so the frame's per-day overflow indicator includes undisplayed rows.
export const REMINDER_WEEK_ITEMS_PER_DAY = 4
export function buildReminderWeekPlan(items: readonly DeviceReminderItem[], todayYmd: string) {
  const start = new Date(todayYmd + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayYmd) || !Number.isFinite(start.getTime()) ||
      start.toISOString().slice(0, 10) !== todayYmd) throw new Error('Invalid local week start')
  const seen = new Set<string>()
  const ordered = sortReminderItems(items.map(item => item.week_occurrence_date
    ? { ...item, occurrence_date: item.week_occurrence_date }
    : item)).filter(item => {
    // A recurring reminder can share its ID across multiple days. Deduplicate
    // a single occurrence, not the entire repeating series.
    const id = item.external_id || item.reminder_id
    const key = JSON.stringify([item.source || 'remind', id, item.occurrence_date])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const encoder = new TextEncoder()
  function displayTitle(value: string) {
    // Bound the wire/cache footprint; never translate or rewrite a title.
    // Split on code points, not UTF-8 bytes; signal a shortened title.
    const original = String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()
    if (encoder.encode(original).length <= 92) return original
    let prefix = '', bytes = 0
    for (const char of original) {
      const size = encoder.encode(char).length
      if (bytes + size > 89) break
      prefix += char
      bytes += size
    }
    return prefix.trimEnd() + '...'
  }
  return {
    days: Array.from({ length: 7 }, (_, offset) => {
      // UTC arithmetic over local YYYY-MM-DD strings avoids DST day-length
      // assumptions. These are calendar labels, not UTC event timestamps.
      const date = new Date(start.getTime() + offset * 86400000).toISOString().slice(0, 10)
      const entries = ordered.filter(item => item.occurrence_date === date)
      return {
        date,
        total: entries.length,
        items: entries.slice(0, REMINDER_WEEK_ITEMS_PER_DAY).map(item => ({
          title: displayTitle(item.title),
          time: normalizedSortTime(item.display_time || item.due_time) || '',
          ...deviceReminderKindFields(item, true),
        })),
      }
    }),
  }
}
