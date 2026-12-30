// app/api/device/reminders/route.ts

import { after, NextResponse } from 'next/server'
import { integrationActiveForPilot } from '@/app/lib/integrations/catalog'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { syncSpondIfStaleForUsers } from '@/app/lib/integrations/spond/server'
import { syncTeamsIfStaleForUser } from '@/app/lib/integrations/teams/server'
import { syncGoogleCalendarFromStoredConnection } from '@/app/lib/integrations/google-calendar/server'
import { familyWallAllowed, syncFamilyWall } from '@/app/lib/integrations/familywall/server'
import { syncCalendarLinksFromStoredConnection } from '@/app/lib/integrations/calendar-link/server'
import { syncTodoistFromStoredConnection } from '@/app/lib/integrations/todoist/server'
import { syncMicrosoftTodoFromStoredConnection } from '@/app/lib/integrations/microsoft-todo/server'
import { googleTasksAllowedForUser, syncGoogleTasksFromStoredConnection } from '@/app/lib/integrations/google-tasks/server'
import { syncBonnetidIfStale } from '@/app/lib/integrations/bonnetid/server'
import { buildLocalEventFrameItem, buildSpondReminderItems, buildTeamsMeetingItems, buildGoogleCalendarItems, buildCalendarLinkItems, buildFamilyWallCalendarItems, buildTodoistReminderItems, buildMicrosoftTodoReminderItems, buildGoogleTasksReminderItems, buildWasteCollectionItems, buildIrnReminderItems, preferTomorrowAfterSingleAllDayEvent, prioritizeReminderVisiblePrefix, selectReminderDisplayGroups, sortReminderItems, buildReminderWeekPlan, deviceReminderKindFields, type DeviceReminderKind, type DeviceReminderItem, type IntegrationItemRow, type LocalEventSkipRow } from '@/app/lib/device/remindersFeed'
import { optimizeFrameContent, PHYSICAL_AI_TIMEOUT_MS, supabaseTitleCache, type DisplayCapacityProfile } from '@/app/lib/frameContentOptimizer'
import { norwegianStarterReminderDate } from '@/app/lib/onboardingDefaults'
import { reminderClockBoundaryReached } from '@/app/lib/device/reminderClockBoundary'
import { buildReminderComingUp } from '@/app/lib/reminderComingUp.mjs'
import { activeReminderCellFeedPlan, filterReminderCellItems, legacyReminderSourceEnabled, type ReminderCellSource } from '@/app/lib/device/reminderCellSources.mjs'
import { loadConnectedReminderSourceUsers } from '@/app/lib/device/reminderSourceDiscovery'
import { authenticatePhysicalDevice } from '@/app/lib/device/updateStateAuth'
import { fastForwardFixedReminderOccurrence, firstReminderOccurrenceDate, nextReminderOccurrenceDate as nextReminderOccurrenceDateShared, normalizeRepeatWeekdays } from '@/app/lib/reminders/recurrence'

export const runtime = 'nodejs'

type ReminderRepeatKey =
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

type ReminderRow = {
  id: string
  device_id: string
  title: string | null
  due_date: string | null
  due_time: string | null
  end_date: string | null
  end_time: string | null
  repeat_type: ReminderRepeatKey | null
  custom_repeat_days: number | null
  repeat_weekdays: number[] | null
  is_done: boolean | null
  starter_key?: string | null
  source_event_group_key?: string | null
}

type PhysicalDeviceReminderItem = {
  title: string
  occurrence_date: string
  display_date: string
  days_until: number
  is_overdue: boolean
  display_time: string | null
  kind?: DeviceReminderKind
  profile_titles?: Partial<Record<DisplayCapacityProfile, string>>
}

const DEFAULT_TZ = 'Europe/Oslo'
const DEFAULT_LIMIT = 10
const MAX_LIMIT = 10

const DEFAULT_HORIZON_DAYS = 120
const MAX_HORIZON_DAYS = 366

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function isReminderRepeatKey(v: unknown): v is ReminderRepeatKey {
  return (
    v === 'none' ||
    v === 'daily' ||
    v === 'weekly' ||
    v === 'weekdays' ||
    v === '2weeks' ||
    v === '4weeks' ||
    v === 'monthly' ||
    v === 'halfyear' ||
    v === 'yearly' ||
    v === '2years' ||
    v === 'custom'
  )
}

function parseYmdToLocalDate(ymd: string) {
  const [y, m, d] = String(ymd || '').split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null
  return new Date(y, m - 1, d)
}

function toLocalYmd(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function addDaysLocal(d: Date, days: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

function nextReminderOccurrenceDate(
  base: Date,
  repeat: ReminderRepeatKey,
  customRepeatDays?: number | null,
  repeatWeekdays?: number[] | null
): Date | null {
  return nextReminderOccurrenceDateShared(base, repeat, customRepeatDays, repeatWeekdays)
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

function getTodayYmdInTimeZone(timeZone: string, now = new Date()) {
  const { year, month, day } = getDatePartsInTimeZone(now, timeZone)
  return `${year}-${pad2(month)}-${pad2(day)}`
}

function getNowHmInTimeZone(timeZone: string, now = new Date()) {
  const { hour, minute } = getClockPartsInTimeZone(now, timeZone)
  return `${pad2(hour)}:${pad2(minute)}`
}

function normalizeReminderTime(raw: string | null | undefined) {
  const value = String(raw ?? '').trim()
  if (!value) return null

  const m = value.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/)
  if (!m) return null

  const hh = Number(m[1])
  const mm = Number(m[2])

  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null

  return `${pad2(hh)}:${pad2(mm)}`
}

function formatDisplayDate(occurrenceYmd: string, todayYmd: string) {
  if (occurrenceYmd === todayYmd) return 'Today'

  const today = parseYmdToLocalDate(todayYmd)
  const occurrence = parseYmdToLocalDate(occurrenceYmd)
  if (!today || !occurrence) return occurrenceYmd

  const tomorrow = addDaysLocal(today, 1)
  if (toLocalYmd(tomorrow) === occurrenceYmd) return 'Tomorrow'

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


async function sharedDeviceIdsForFrame(supabase: SupabaseClient, deviceId: string) {
  // owner_user_id is the canonical ownership column on devices. The old
  // owner_id/user_id probes were legacy fallbacks that now generate guaranteed
  // PostgREST errors before every physical Reminders fetch.
  const { data: device, error: deviceError } = await supabase
    .from('devices')
    .select('owner_user_id')
    .eq('device_id', deviceId)
    .maybeSingle()

  if (!deviceError) {
    const ownerUserId = String((device as { owner_user_id?: unknown } | null)?.owner_user_id || '').trim()
    if (ownerUserId) {
      const { data: ownedDevices, error: ownedError } = await supabase
        .from('devices')
        .select('device_id')
        .eq('owner_user_id', ownerUserId)

      if (!ownedError) {
        const ownedDeviceIds = (Array.isArray(ownedDevices) ? ownedDevices : [])
          .map((owned: { device_id?: unknown }) => String(owned.device_id || '').trim())
          .filter(Boolean)
        return Array.from(new Set([deviceId, ...ownedDeviceIds]))
      }
    }
  }

  // Membership remains the compatibility fallback for shared/member frames or
  // legacy rows without canonical device ownership.
  const { data: members, error: membersError } = await supabase
    .from('device_members')
    .select('user_id')
    .eq('device_id', deviceId)

  if (membersError) throw membersError

  const userIds = Array.from(new Set((Array.isArray(members) ? members : [])
    .map((row: { user_id?: unknown }) => String(row.user_id || '').trim())
    .filter(Boolean)))

  if (userIds.length === 0) return [deviceId]

  const { data: shared, error: sharedError } = await supabase
    .from('device_members')
    .select('device_id')
    .in('user_id', userIds)

  if (sharedError) throw sharedError

  return Array.from(new Set([deviceId, ...(Array.isArray(shared) ? shared : [])
    .map((row: { device_id?: unknown }) => String(row.device_id || '').trim())
    .filter(Boolean)]))
}

function normalizeLimit(raw: string | null) {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LIMIT
  return Math.min(MAX_LIMIT, Math.floor(n))
}

function normalizeIncludeOverdue(raw: string | null) {
  if (raw == null) return false
  const v = raw.trim().toLowerCase()
  if (v === '1' || v === 'true' || v === 'yes') return true
  return false
}

function normalizeSkipSync(raw: string | null) {
  // Physical frames are cache-only by default. Upstream refresh is opt-in for app/admin callers.
  if (raw == null) return true
  const v = raw.trim().toLowerCase()
  if (v === '0' || v === 'false' || v === 'no') return false
  return true
}

function normalizeTimeZone(raw: string | null) {
  const tz = String(raw || '').trim()
  if (!tz) return DEFAULT_TZ

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date())
    return tz
  } catch {
    return DEFAULT_TZ
  }
}

function normalizeHorizonDays(raw: string | null) {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_HORIZON_DAYS
  return Math.min(MAX_HORIZON_DAYS, Math.floor(n))
}

function logOptionalReminderProviderFailure(provider: string, error: unknown) {
  console.warn(`[device/reminders] Optional reminder provider ${provider} failed`, error)
}

function toPhysicalDeviceReminderItem(item: DeviceReminderItem, includeKinds: boolean): PhysicalDeviceReminderItem {
  return {
    title: item.title,
    occurrence_date: item.occurrence_date,
    display_date: item.display_date,
    days_until: item.days_until,
    is_overdue: item.is_overdue,
    display_time: normalizeReminderTime(item.display_time),
    ...deviceReminderKindFields(item, includeKinds),
  }
}

function hasExplicitReminderEnd(row: ReminderRow) {
  return Boolean(String(row.end_date ?? '').trim() || normalizeReminderTime(row.end_time))
}

function getOccurrenceEndBoundary(row: ReminderRow, occurrenceYmd: string) {
  const dueDate = String(row.due_date ?? '').trim()
  const endDate = String(row.end_date ?? '').trim()
  const endTime = normalizeReminderTime(row.end_time)

  if (!endDate && !endTime) return null

  let endYmd = occurrenceYmd
  if (endDate) {
    const occurrence = parseYmdToLocalDate(occurrenceYmd)
    const durationDays = diffDaysFromYmd(dueDate, endDate)
    if (!occurrence || durationDays < 0) return null
    endYmd = toLocalYmd(addDaysLocal(occurrence, durationDays))
  }

  return { endYmd, endTime }
}

function isOccurrencePastExplicitEnd(
  row: ReminderRow,
  occurrenceYmd: string,
  todayYmd: string,
  nowHm: string
) {
  const boundary = getOccurrenceEndBoundary(row, occurrenceYmd)
  if (!boundary) return false
  if (boundary.endYmd < todayYmd) return true
  if (boundary.endYmd > todayYmd) return false
  if (!boundary.endTime) return false
  return reminderClockBoundaryReached(boundary.endTime, nowHm)
}

function isOccurrenceExpiredForFrame(
  row: ReminderRow,
  occurrenceYmd: string,
  todayYmd: string,
  nowHm: string
) {
  const startTime = normalizeReminderTime(row.due_time)
  if (startTime) {
    if (occurrenceYmd < todayYmd) return true
    if (occurrenceYmd > todayYmd) return false
    return reminderClockBoundaryReached(startTime, nowHm)
  }

  const endTime = normalizeReminderTime(row.end_time)
  if (endTime) {
    const boundary = getOccurrenceEndBoundary(row, occurrenceYmd)
    const endYmd = boundary?.endYmd || occurrenceYmd
    if (endYmd < todayYmd) return true
    if (endYmd > todayYmd) return false
    return reminderClockBoundaryReached(endTime, nowHm)
  }

  // With no clock time at all, the reminder lives for its occurrence date only.
  return occurrenceYmd < todayYmd
}

function recurringOccurrencesExpiringNow(
  row: ReminderRow,
  todayYmd: string,
  nowHm: string
) {
  if (!hasExplicitReminderEnd(row) || row.starter_key) return []

  const repeat: ReminderRepeatKey = isReminderRepeatKey(row.repeat_type) ? row.repeat_type : 'none'
  if (repeat === 'none') return []

  const dueDate = String(row.due_date ?? '').trim()
  const base = parseYmdToLocalDate(dueDate)
  if (!base) return []

  const today = parseYmdToLocalDate(todayYmd)
  if (!today) return []
  const yesterdayYmd = toLocalYmd(addDaysLocal(today, -1))
  const customRepeatDays = Number(row.custom_repeat_days)
  const repeatWeekdays = normalizeRepeatWeekdays(row.repeat_weekdays)
  const expired: string[] = []
  const first = firstReminderOccurrenceDate(base, repeat, repeatWeekdays)
  if (!first) return []
  // Old daily/weekly schedules must not exhaust the guard before reaching
  // an occurrence that ends today or yesterday. Preserve multi-day duration.
  const durationDays = row.end_date ? Math.max(0, diffDaysFromYmd(dueDate, row.end_date)) : 0
  const earliest = addDaysLocal(today, -durationDays - 1)
  let current = fastForwardFixedReminderOccurrence(first, repeat, earliest, customRepeatDays, repeatWeekdays)
  let guard = 0

  while (guard < 1000) {
    const occurrenceYmd = toLocalYmd(current)
    if (occurrenceYmd > todayYmd) break

    const boundary = getOccurrenceEndBoundary(row, occurrenceYmd)
    if (boundary && isOccurrencePastExplicitEnd(row, occurrenceYmd, todayYmd, nowHm)) {
      const expiredAtRelevantBoundary = boundary.endTime
        ? boundary.endYmd === todayYmd
        : boundary.endYmd === yesterdayYmd
      if (expiredAtRelevantBoundary) expired.push(occurrenceYmd)
    }

    const next = nextReminderOccurrenceDate(
      current,
      repeat,
      Number.isFinite(customRepeatDays) && customRepeatDays > 0 ? customRepeatDays : null,
      repeatWeekdays
    )
    if (!next) break

    const nextYmd = toLocalYmd(next)
    if (nextYmd <= occurrenceYmd) break
    current = next
    guard += 1
  }

  return expired
}

function buildOccurrencesForRow(
  row: ReminderRow,
  todayYmd: string,
  nowHm: string,
  horizonEndYmd: string,
  _includeOverdue: boolean
): DeviceReminderItem[] {
  void _includeOverdue
  const title = String(row.title ?? '').trim()
  const dueDate = String(row.due_date ?? '').trim()
  const dueTime = normalizeReminderTime(row.due_time)
  const endTime = normalizeReminderTime(row.end_time)
  const effectiveTime = dueTime || endTime
  const repeat: ReminderRepeatKey = isReminderRepeatKey(row.repeat_type) ? row.repeat_type : 'none'
  const customRepeatDays = Number(row.custom_repeat_days)
  const repeatWeekdays = normalizeRepeatWeekdays(row.repeat_weekdays)

  if (!title || !dueDate) return []

  const base = parseYmdToLocalDate(dueDate)
  if (!base) return []

  const items: DeviceReminderItem[] = []

  const addOccurrence = (occurrenceYmd: string) => {
    if (isOccurrenceExpiredForFrame(row, occurrenceYmd, todayYmd, nowHm)) return

    const days_until = diffDaysFromYmd(todayYmd, occurrenceYmd)
    // The end-only reminder's displayed clock is a deadline, not a start.
    // Put it under the actual deadline's weekday in the week plan, even if
    // the original start date is before today. Do not change legacy dates.
    const weekOccurrenceDate = !dueTime && endTime
      ? getOccurrenceEndBoundary(row, occurrenceYmd)?.endYmd : undefined

    items.push({
      reminder_id: String(row.id),
      title,
      occurrence_date: occurrenceYmd,
      ...(weekOccurrenceDate && weekOccurrenceDate !== occurrenceYmd ? { week_occurrence_date: weekOccurrenceDate } : {}),
      display_date: formatDisplayDate(occurrenceYmd, todayYmd),
      days_until,
      is_overdue: days_until < 0,
      repeat,
      due_time: effectiveTime,
      display_time: effectiveTime,
      is_user_created: !row.starter_key,
    })
  }

  if (row.starter_key) {
    const startYear = Number(todayYmd.slice(0, 4))
    const endYear = Number(horizonEndYmd.slice(0, 4))
    let derived = false
    for (let year = startYear; year <= endYear; year += 1) {
      const occurrence = norwegianStarterReminderDate(row.starter_key, year)
      if (!occurrence) continue
      derived = true
      if (occurrence <= horizonEndYmd) addOccurrence(occurrence)
    }
    if (derived) return items
  }

  if (repeat === 'none') {
    if (row.is_done) return []
    if (dueDate > horizonEndYmd) return []
    addOccurrence(dueDate)
    return items
  }

  const first = firstReminderOccurrenceDate(base, repeat, repeatWeekdays)
  if (!first) return items
  // A reminder with only an end clock can still be active after its first
  // calendar day. Do not skip any such occurrence when fast-forwarding.
  const today = parseYmdToLocalDate(todayYmd)
  const durationDays = !dueTime && endTime && row.end_date
    ? Math.max(0, diffDaysFromYmd(dueDate, row.end_date)) : 0
  const earliest = today ? addDaysLocal(today, -durationDays) : first
  let current = fastForwardFixedReminderOccurrence(first, repeat, earliest, customRepeatDays, repeatWeekdays)
  let guard = 0

  while (guard < 1000) {
    const currentYmd = toLocalYmd(current)

    if (currentYmd > horizonEndYmd) break

    addOccurrence(currentYmd)

    const next = nextReminderOccurrenceDate(
      current,
      repeat,
      Number.isFinite(customRepeatDays) && customRepeatDays > 0 ? customRepeatDays : null,
      repeatWeekdays
    )

    if (!next) break

    const nextYmd = toLocalYmd(next)
    if (nextYmd <= currentYmd) break

    current = next
    guard += 1
  }

  return items
}

export async function GET(req: Request) {
  const requestStartedAt = Date.now()
  try {
    const url = new URL(req.url)
    const device_id = url.searchParams.get('device_id')
    const limit = normalizeLimit(url.searchParams.get('limit'))
    const includeOverdue = normalizeIncludeOverdue(url.searchParams.get('include_overdue'))
    const timeZone = normalizeTimeZone(url.searchParams.get('tz'))
    const horizonDays = normalizeHorizonDays(url.searchParams.get('horizon_days'))
    const skipSync = normalizeSkipSync(url.searchParams.get('skip_sync'))
    const weekMode = url.searchParams.get('week_plan')
    const weekRequested = weekMode === '1' || weekMode === '2'
    const cellMode = url.searchParams.get('cell_sources')
    const splitFeedRequested = cellMode === '1' || cellMode === '2'

    if (!device_id) {
      return NextResponse.json({ error: 'Missing device_id' }, { status: 400 })
    }

    // Split feeds may opt into extra connected sources. Require the same
    // device authorization as render-state and Mirror View before expanding access.
    if (splitFeedRequested || weekRequested) {
      const auth = await authenticatePhysicalDevice(req, device_id)
      if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const sharedScopeStartedAt = Date.now()
    const sharedDeviceIds = await sharedDeviceIdsForFrame(supabase, device_id)
    const sharedScopeMs = Date.now() - sharedScopeStartedAt

    // These reads share only sharedDeviceIds, so overlap their network latency.
    const coreReadsStartedAt = Date.now()
    const [remindersResult, completionsResult, membersResult, deviceSettingsResult] = await Promise.all([supabase
      .from('reminders')
      .select('id, device_id, title, due_date, due_time, end_date, end_time, repeat_type, custom_repeat_days, repeat_weekdays, is_done, starter_key, source_event_group_key')
      .in('device_id', sharedDeviceIds)
      .order('due_date', { ascending: true })
      .order('due_time', { ascending: true, nullsFirst: false })
      .order('title', { ascending: true }), supabase
      .from('reminder_completions')
      .select('reminder_id, occurrence_date')
      .in('device_id', sharedDeviceIds), supabase
      .from('device_members')
      .select('user_id')
      .eq('device_id', device_id), supabase
      .from('device_settings')
      .select('settings_json')
      .eq('device_id', device_id)
      .maybeSingle()])
    const coreReadsMs = Date.now() - coreReadsStartedAt
    const { data, error } = remindersResult
    const { data: completionsData, error: completionsError } = completionsResult
    const { data: membersData, error: membersError } = membersResult
    const { data: deviceSettingsData, error: deviceSettingsError } = deviceSettingsResult
    if (deviceSettingsError) logOptionalReminderProviderFailure('device_settings', deviceSettingsError)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (completionsError) {
      return NextResponse.json({ error: completionsError.message }, { status: 500 })
    }

    const now = new Date()
    const todayYmd = getTodayYmdInTimeZone(timeZone, now)
    const nowHm = getNowHmInTimeZone(timeZone, now)

    const today = parseYmdToLocalDate(todayYmd)
    if (!today) {
      return NextResponse.json({ error: 'Failed to compute local today date' }, { status: 500 })
    }

    const horizonEndYmd = toLocalYmd(addDaysLocal(today, horizonDays))
    const rows = Array.isArray(data) ? (data as ReminderRow[]) : []

    const completedKeySet = new Set(
      (Array.isArray(completionsData) ? completionsData : []).map(
        (x: { reminder_id?: unknown; occurrence_date?: unknown }) => `${String(x.reminder_id)}__${String(x.occurrence_date)}`
      )
    )

    // End fields describe an occurrence, not recurrence termination. Persist one-off
    // expiry on the reminder itself, and recurring expiry in reminder_completions.
    const expiredOneOffIds = rows
      .filter((row) => !row.is_done && !row.starter_key && (isReminderRepeatKey(row.repeat_type) ? row.repeat_type : 'none') === 'none')
      .filter((row) => hasExplicitReminderEnd(row))
      .filter((row) => {
        const dueDate = String(row.due_date ?? '').trim()
        return Boolean(dueDate && isOccurrencePastExplicitEnd(row, dueDate, todayYmd, nowHm))
      })
      .map((row) => String(row.id))

    const recurringCompletionRows = rows
      .flatMap((row) => recurringOccurrencesExpiringNow(row, todayYmd, nowHm).map((occurrenceDate) => ({
        reminder_id: String(row.id),
        device_id: String(row.device_id),
        occurrence_date: occurrenceDate,
        completed_by_user_id: null,
      })))
      .filter((completion) => !completedKeySet.has(`${completion.reminder_id}__${completion.occurrence_date}`))

    await Promise.all([
      expiredOneOffIds.length > 0
        ? supabase.from('reminders').update({ is_done: true, updated_at: now.toISOString() }).in('id', expiredOneOffIds)
          .then(({ error: autoCompleteError }) => {
            if (autoCompleteError) {
              logOptionalReminderProviderFailure('auto-complete-one-off', autoCompleteError)
              return
            }
            const expiredIdSet = new Set(expiredOneOffIds)
            rows.forEach((row) => {
              if (expiredIdSet.has(String(row.id))) row.is_done = true
            })
          })
        : Promise.resolve(),
      recurringCompletionRows.length > 0
        ? supabase.from('reminder_completions').upsert(recurringCompletionRows, {
          onConflict: 'reminder_id,occurrence_date',
          ignoreDuplicates: true,
        }).then(({ error: autoCompleteError }) => {
          if (autoCompleteError) {
            logOptionalReminderProviderFailure('auto-complete-recurring', autoCompleteError)
            return
          }
          recurringCompletionRows.forEach((completion) => {
            completedKeySet.add(`${completion.reminder_id}__${completion.occurrence_date}`)
          })
        })
        : Promise.resolve(),
    ])

    const manualItems: DeviceReminderItem[] = rows
      .flatMap((row) => buildOccurrencesForRow(row, todayYmd, nowHm, horizonEndYmd, includeOverdue))
      .filter((item) => !completedKeySet.has(`${item.reminder_id}__${item.occurrence_date}`))
      .map((item) => ({ ...item, source: 'remind' as const }))

    if (membersError) {
      logOptionalReminderProviderFailure('device_members', membersError)
    }

    const memberUserIds = Array.from(new Set(
      (!membersError && Array.isArray(membersData) ? membersData : [])
        .map((row: { user_id?: unknown }) => String(row.user_id || '').trim())
        .filter(Boolean)
    ))

    let spondItems: DeviceReminderItem[] = []
    let teamsItems: DeviceReminderItem[] = []
    let googleCalendarItems: DeviceReminderItem[] = []
    let calendarLinkItems: DeviceReminderItem[] = []
    let familyWallItems: DeviceReminderItem[] = []
    let todoistItems: DeviceReminderItem[] = []
    let microsoftTodoItems: DeviceReminderItem[] = []
    let googleTasksItems: DeviceReminderItem[] = []
    let wasteItems: DeviceReminderItem[] = []
    let bonnetidItems: DeviceReminderItem[] = []
    let localEventItems: DeviceReminderItem[] = []
    const settingsJson = (deviceSettingsData?.settings_json || null) as {
      modules?: {
        integration_selection_explicit?: boolean
        integrations?: Record<string, { enabled?: boolean }>
      }
      language?: string
    } | null
    const configuredModules = settingsJson?.modules
    const frameLanguage = settingsJson?.language === 'no' ? 'no' : 'en'
    const selectedIntegrations = configuredModules?.integrations || {}
    const legacyProviderEnabled = (provider: string) => provider === 'remind' || (!deviceSettingsError && legacyReminderSourceEnabled(configuredModules, provider))
    const splitPlan = splitFeedRequested ? activeReminderCellFeedPlan(deviceSettingsData?.settings_json, now.getTime()) : { views: [], allSources: false }
    const cellSelections = splitPlan.views
    const useConnectedFeed = cellSelections.length > 0
    const requestedSources = new Set(cellSelections.flatMap(view => view.sources ?? []))
    let connectedSources = new Map<ReminderCellSource, string[]>()
    if (splitFeedRequested && (deviceSettingsError || membersError)) {
      return NextResponse.json({ error: 'Could not resolve reminder cell sources' }, { status: 503 })
    }
    if (useConnectedFeed && memberUserIds.length) {
      try {
        connectedSources = await loadConnectedReminderSourceUsers(supabase, memberUserIds, device_id)
      } catch (error) {
        logOptionalReminderProviderFailure('cell-source-discovery', error)
        return NextResponse.json({ error: 'Could not discover connected reminder sources' }, { status: 503 })
      }
    }
    // All-source split cells share one verified account/frame feed. If every
    // cell has explicit filters, load only the union of those selections.
    // Single-cell and non-opt-in firmware retain their existing defaults.
    const providerUsers = (provider: ReminderCellSource) => useConnectedFeed
      ? (splitPlan.allSources || requestedSources.has(provider) ? connectedSources.get(provider) || [] : [])
      : legacyProviderEnabled(provider) ? memberUserIds : []
    const providerEnabled = (provider: ReminderCellSource) => providerUsers(provider).length > 0
    if (memberUserIds.length > 0) {
      if (!skipSync) {
        // Physical refreshes must never wait for third-party integrations.
        // Refresh stale upstream caches after the response so this request can
        // render immediately from the data already stored in Supabase.
        after(async () => {
          const syncResults = await Promise.allSettled([
            providerEnabled('spond') ? syncSpondIfStaleForUsers(providerUsers('spond')) : Promise.resolve(),
            Promise.allSettled((providerUsers('teams')).map((userId) => syncTeamsIfStaleForUser(userId, { horizonDays }))),
            Promise.allSettled((providerUsers('google-calendar')).map((userId) => syncGoogleCalendarFromStoredConnection(userId))),
            Promise.allSettled((providerUsers('familywall').filter(familyWallAllowed)).map(userId => syncFamilyWall(userId))),
            Promise.allSettled((providerUsers('calendar-link')).map((userId) => syncCalendarLinksFromStoredConnection(userId))),
            Promise.allSettled((providerUsers('todoist')).map((userId) => syncTodoistFromStoredConnection(userId))),
            Promise.allSettled((providerUsers('microsoft-todo')).map((userId) => syncMicrosoftTodoFromStoredConnection(userId))),
            Promise.allSettled((providerUsers('google-tasks').filter(googleTasksAllowedForUser)).map((userId) => syncGoogleTasksFromStoredConnection(userId))),
            Promise.allSettled((providerUsers('bonnetid')).map(userId => syncBonnetidIfStale(userId))),
          ])
          syncResults.forEach((result) => {
            if (result.status === 'rejected') logOptionalReminderProviderFailure('integration-sync', result.reason)
          })
        })
      }

      await Promise.all([(async () => { try {
        if (!providerEnabled('spond')) return

        const { data: integrationItemsData, error: integrationItemsError } = await supabase
          .from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'spond')
          .in('user_id', providerUsers('spond'))
          .order('priority', { ascending: true })
          .order('starts_at', { ascending: true, nullsFirst: false })

        if (integrationItemsError) throw integrationItemsError

        spondItems = buildSpondReminderItems(
          Array.isArray(integrationItemsData) ? (integrationItemsData as IntegrationItemRow[]) : [],
          todayYmd,
          horizonEndYmd,
          timeZone,
          includeOverdue,
          now
        )
      } catch (error) {
        logOptionalReminderProviderFailure('spond', error)
      } })(), (async () => { try {
        if (!providerEnabled('teams')) return

        const { data: teamsIntegrationItemsData, error: teamsIntegrationItemsError } = await supabase
          .from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'teams')
          .in('user_id', providerUsers('teams'))
          .order('starts_at', { ascending: true, nullsFirst: false })

        if (teamsIntegrationItemsError) throw teamsIntegrationItemsError

        teamsItems = buildTeamsMeetingItems(
          Array.isArray(teamsIntegrationItemsData) ? (teamsIntegrationItemsData as IntegrationItemRow[]) : [],
          todayYmd,
          horizonEndYmd,
          timeZone,
          now
        )
      } catch (error) {
        logOptionalReminderProviderFailure('teams', error)
      } })(), (async () => { try {
        if (!providerEnabled('google-calendar')) return
        const { data, error } = await supabase.from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'google-calendar').in('user_id', providerUsers('google-calendar'))
          .order('starts_at', { ascending: true, nullsFirst: false })
        if (error) throw error
        googleCalendarItems = buildGoogleCalendarItems(
          Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, now
        )
      } catch (error) {
        logOptionalReminderProviderFailure('google-calendar', error)
      } })(), (async () => { try {
        if (!providerEnabled('calendar-link')) return
        const { data, error } = await supabase.from('integration_items')
          .select('id,user_id,provider,external_id,title,body,starts_at,due_at,priority,raw')
          .eq('provider','calendar-link').in('user_id',providerUsers('calendar-link'))
          .order('starts_at',{ascending:true,nullsFirst:false})
        if (error) throw error
        calendarLinkItems = buildCalendarLinkItems(
          Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, now
        )
      } catch (error) {
        logOptionalReminderProviderFailure('calendar-link', error)
      } })(), (async () => { try {
        if (!providerEnabled('familywall')) return
        const users = providerUsers('familywall').filter(familyWallAllowed)
        if (!users.length) return
        const { data: connections, error: connectionError } = await supabase.from('user_integrations').select('user_id').eq('provider', 'familywall').eq('status', 'connected').in('user_id', users)
        if (connectionError) throw connectionError
        const connected = (connections || []).map(row => row.user_id)
        if (!connected.length) return
        const { data, error } = await supabase.from('integration_items').select('id,user_id,provider,external_id,title,body,starts_at,due_at,priority,raw').eq('provider','familywall').in('user_id',connected).order('starts_at',{ascending:true,nullsFirst:false})
        if (error) throw error
        familyWallItems = buildFamilyWallCalendarItems(Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, now)
      } catch (error) {
        logOptionalReminderProviderFailure('familywall', error)
      } })(), (async () => { try {
        // Home-screen task widgets are opt-in per frame, including legacy frames.
        if (!providerEnabled('todoist')) return
        const { data, error } = await supabase.from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'todoist').in('user_id', providerUsers('todoist'))
          .order('starts_at', { ascending: true, nullsFirst: false })
        if (error) throw error
        todoistItems = buildTodoistReminderItems(
          Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, includeOverdue
        )
      } catch (error) {
        logOptionalReminderProviderFailure('todoist', error)
      } })(), (async () => { try {
        // Tasks from all Microsoft To Do lists appear in the existing Reminders module.
        if (!providerEnabled('microsoft-todo')) return
        const { data, error } = await supabase.from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'microsoft-todo').in('user_id', providerUsers('microsoft-todo'))
          .order('starts_at', { ascending: true, nullsFirst: false })
        if (error) throw error
        microsoftTodoItems = buildMicrosoftTodoReminderItems(
          Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, includeOverdue
        )
      } catch (error) {
        logOptionalReminderProviderFailure('microsoft-todo', error)
      } })(), (async () => { try {
        if (!providerEnabled('google-tasks')) return
        const allowedUsers = providerUsers('google-tasks').filter(googleTasksAllowedForUser)
        if (!allowedUsers.length) return
        const {data,error} = await supabase.from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider','google-tasks').in('user_id',allowedUsers)
          .order('starts_at',{ascending:true,nullsFirst:false})
        if(error) throw error
        googleTasksItems = buildGoogleTasksReminderItems(
          Array.isArray(data) ? data as IntegrationItemRow[] : [], todayYmd, horizonEndYmd, timeZone, includeOverdue
        )
      } catch (error) {
        logOptionalReminderProviderFailure('google-tasks', error)
      } })(), (async () => { try {
        if (!integrationActiveForPilot('waste') || !providerEnabled('waste')) return

        const { data: wasteIntegrationItemsData, error: wasteIntegrationItemsError } = await supabase
          .from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'waste')
          .in('user_id', providerUsers('waste'))
          .order('starts_at', { ascending: true, nullsFirst: false })

        if (wasteIntegrationItemsError) throw wasteIntegrationItemsError

        wasteItems = buildWasteCollectionItems(
          Array.isArray(wasteIntegrationItemsData) ? (wasteIntegrationItemsData as IntegrationItemRow[]) : [],
          todayYmd,
          horizonEndYmd,
          timeZone,
          includeOverdue,
          frameLanguage
        )
      } catch (error) {
        logOptionalReminderProviderFailure('waste', error)
      } })(), (async () => { try {
        if (!integrationActiveForPilot('bonnetid') || !providerEnabled('bonnetid')) return
        const { data, error } = await supabase.from('integration_items')
          .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
          .eq('provider', 'bonnetid').in('user_id', providerUsers('bonnetid'))
          .order('starts_at', { ascending: true, nullsFirst: false })
        if (error) throw error
        const bonnetidRows = Array.isArray(data) ? data as IntegrationItemRow[] : []
        bonnetidItems = buildIrnReminderItems(bonnetidRows, todayYmd, horizonEndYmd, timeZone, now)
      } catch (error) {
        logOptionalReminderProviderFailure('bonnetid', error)
      } })(), (async () => { try {
        if (!providerEnabled('local-events')) return

        const localEventsStartedAt = Date.now()
        const [eventsResult, skipsResult] = await Promise.all([
          supabase
            .from('integration_items')
            .select('id, user_id, provider, external_id, title, body, starts_at, due_at, priority, raw')
            .eq('provider', 'edge-of-norway')
            .eq('device_id', device_id)
            .order('starts_at', { ascending: true, nullsFirst: false }),
          supabase
            .from('local_event_frame_skips')
            .select('device_id, provider, external_event_id, skipped')
            .eq('device_id', device_id)
            .eq('provider', 'edge-of-norway'),
        ])

        if (eventsResult.error) throw eventsResult.error
        if (skipsResult.error) throw skipsResult.error

        const configuredLocalEvents = selectedIntegrations['local-events'] as {
          enabled?: boolean
          areaPreference?: { primaryPlaceId?: unknown }
        } | undefined
        const selectedLocalEventArea = String(configuredLocalEvents?.areaPreference?.primaryPlaceId || '').trim()
        const localEventRows = (Array.isArray(eventsResult.data) ? (eventsResult.data as IntegrationItemRow[]) : [])
          .filter((row) => {
            if (!selectedLocalEventArea) return true
            const raw = row.raw && typeof row.raw === 'object' && !Array.isArray(row.raw)
              ? row.raw as Record<string, unknown>
              : {}
            if (Array.isArray(raw.areaKeys)) {
              return raw.areaKeys.map((value) => String(value)).includes(selectedLocalEventArea)
            }
            return String(raw.areaKey || raw.primaryPlaceId || '').trim() === selectedLocalEventArea
          })

        const localEventSkipRows = Array.isArray(skipsResult.data)
          ? (skipsResult.data as LocalEventSkipRow[])
          : []

        const bookedEventGroups = rows
          .filter(row => row.device_id === device_id && !row.is_done && row.source_event_group_key)
          .map(row => String(row.source_event_group_key))
        localEventItems = buildLocalEventFrameItem(localEventRows, localEventSkipRows, todayYmd, now, bookedEventGroups)
        console.info('[device/reminders] local-events timing', {
          device_id,
          rows: localEventRows.length,
          skips: localEventSkipRows.length,
          total_ms: Date.now() - localEventsStartedAt,
        })
      } catch (error) {
        logOptionalReminderProviderFailure('local-events', error)
      } })()])
    }

    const integrationItems = sortReminderItems([
      ...spondItems,
      ...teamsItems,
      ...googleCalendarItems,
      ...calendarLinkItems,
      ...familyWallItems,
      ...todoistItems,
      ...microsoftTodoItems,
      ...googleTasksItems,
      ...wasteItems,
      ...bonnetidItems,
      ...localEventItems,
    ])

    const seenKeys = new Set<string>()
    const combinedItems = sortReminderItems([...manualItems, ...integrationItems])
    const allItems = combinedItems.filter((item) => {
        const key = item.external_id ? `${item.source || 'remind'}:${item.external_id}` : item.reminder_id
        if (seenKeys.has(key)) return false
        seenKeys.add(key)
        return true
      })
    // A full-screen week has its own bounded feed, before the agenda's
    // ten-item cap or evening suppression. Single-cell source preferences
    // are identical to the existing single Reminders module.
    const weekPlan = weekRequested ? buildReminderWeekPlan(combinedItems, todayYmd) : undefined
    // Physical week-only requests skip the legacy profile/AI optimization.
    if (weekMode === '2') return NextResponse.json({ week_plan: weekPlan }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
    // Present tomorrow instead of a lone all-day calendar entry after 18:00
    // in the frame's configured local time zone. No stored event is changed.
    const displayItems = preferTomorrowAfterSingleAllDayEvent(
      allItems,
      todayYmd,
      toLocalYmd(addDaysLocal(today, 1)),
      nowHm
    )
    const requestedProfiles = String(url.searchParams.get('display_profiles') || url.searchParams.get('display_profile') || 'standard')
      .split(',').map(value => value.trim()).filter((value): value is DisplayCapacityProfile => value === 'compact' || value === 'standard' || value === 'spacious')
    const displayProfiles = [...new Set<DisplayCapacityProfile>(requestedProfiles.length ? requestedProfiles : ['standard'])]
    // Older frames only support two date groups. New frames measure the
    // chronological feed locally, within the same per-cell item budget.
    const multiDay = url.searchParams.get('multi_day') === '1'
    const includeKinds = url.searchParams.get('item_kinds') === '1'
    const selectedItems = prioritizeReminderVisiblePrefix(
      selectReminderDisplayGroups(displayItems, limit, multiDay),
      displayProfiles
    )
    // Opt-in for the new firmware and mirror. Older firmware retains its
    // compact legacy response and never pays the extra payload/processing cost.
    // Filter the shared uncapped feed separately for each active cell before
    // applying day selection, the 18:00 rule, or the per-cell display cap.
    const cellViews = splitFeedRequested
      ? cellSelections.map(({ slot, sources }) => {
          const cellDisplayItems = preferTomorrowAfterSingleAllDayEvent(
            filterReminderCellItems(allItems, sources), todayYmd, toLocalYmd(addDaysLocal(today, 1)), nowHm
          )
          const items = prioritizeReminderVisiblePrefix(
            selectReminderDisplayGroups(cellDisplayItems, limit, multiDay), displayProfiles
          )
          return {
            slot, items,
            coming_up: buildReminderComingUp(cellDisplayItems, frameLanguage, { localHour: Number(nowHm.slice(0, 2)) }),
          }
        })
      : []
    // Deduplicate overlapping cell selections before AI optimization. The same
    // reminder can appear in several cells without repeated provider or AI calls.
    const optimizationPool = [...new Set([...selectedItems, ...cellViews.flatMap(view => view.items)])]
    const optimizationIndices = new Map(optimizationPool.map((item, index) => [item, index]))
    // Preserve canonical prayer and solar-event names; never paraphrase them
    // via AI. Keep indices of other sources unchanged.
    const optimizerItems = optimizationPool.map((item, index) => ({
        id: String(index),
        title: item.title,
        source: item.source,
        displayDate: item.display_date,
        displayTime: item.display_time,
      })).filter((item) => item.source !== 'bonnetid')
    const persistentCache = supabaseTitleCache(supabase)
    const optimizedByProfile = new Map(await Promise.all(displayProfiles.map(async displayProfile => {
      const titles = await optimizeFrameContent(optimizerItems, {
        displayProfile, persistentCache, fastBudgetMs: PHYSICAL_AI_TIMEOUT_MS, aiTimeoutMs: 5000,
        defer: work => after(async () => { await work }),
      })
      return [displayProfile, new Map(titles.map(item => [Number(item.id), item.title]))] as const
    })))
    const primaryTitles = optimizedByProfile.get(displayProfiles[0])!
    const physicalPool = optimizationPool.map((item, index) => toPhysicalDeviceReminderItem({
      ...item,
      title: primaryTitles.get(index) || item.title,
    }, includeKinds)).map((item, index) => displayProfiles.length > 1 ? {
      ...item,
      profile_titles: Object.fromEntries(displayProfiles.map(profile => [profile, optimizedByProfile.get(profile)?.get(index) || item.title])),
    } : item)
    const physicalItems = selectedItems.map(item => physicalPool[optimizationIndices.get(item)!])
    const cellItemPool = [...new Set(cellViews.flatMap(view => view.items))]
    const cellIndices = new Map(cellItemPool.map((item, index) => [item, index]))
    const cellResponse = cellViews.length ? {
      cell_item_pool: cellItemPool.map(item => physicalPool[optimizationIndices.get(item)!]),
      cell_views: cellViews.map(view => ({
        slot: view.slot,
        item_indices: view.items.map(item => cellIndices.get(item)!),
        coming_up: view.coming_up,
      })),
    } : {}
    // Use the full filtered reminder feed, not the 10-item display cap, so
    // a sparse today can still surface a useful future event.
    const comingUp = buildReminderComingUp(displayItems, frameLanguage, { localHour: Number(nowHm.slice(0, 2)) })
    const response = { items: physicalItems, coming_up: comingUp, ...cellResponse }
    const compactJsonByteSize = Buffer.byteLength(JSON.stringify(weekPlan ? { ...response, week_plan: weekPlan } : response), 'utf8')

    console.info('[device/reminders] compact response', {
      device_id,
      selected_item_count: physicalItems.length,
      compact_json_byte_size: compactJsonByteSize,
      includes_local_events: selectedItems.some((item) => item.source === 'local-events'),
      ai_optimized: Boolean(process.env.OPENAI_API_KEY) && String(process.env.FRAME_AI_OPTIMIZATION_ENABLED || '').toLowerCase() !== 'false',
      total_ms: Date.now() - requestStartedAt,
      upstream_sync: skipSync ? 'skipped' : 'deferred',
      shared_scope_ms: sharedScopeMs,
      core_reads_ms: coreReadsMs,
    })

    // Firmware uses one bounded JSON record at a time rather than allocating
    // a large ArduinoJson document for the entire multi-cell feed. JSON escaping
    // guarantees literal line breaks and tabs cannot occur inside a record.
    if (cellMode === '2') {
      const records = [
        `-1\t${JSON.stringify({ items: physicalItems, coming_up: comingUp })}`,
        ...cellViews.map(view => `${view.slot}\t${JSON.stringify({
          items: view.items.map(item => physicalPool[optimizationIndices.get(item)!]),
          coming_up: view.coming_up,
        })}`),
      ]
      const batch = records.join('\n') + '\n'
      return new NextResponse(batch, { headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': String(Buffer.byteLength(batch, 'utf8')),
        'Cache-Control': 'private, no-store',
      } })
    }
    if (weekPlan) return NextResponse.json({ ...response, week_plan: weekPlan })
    return NextResponse.json(response)
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to load reminders' }, { status: 500 })
  }
}
