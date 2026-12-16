// app/api/device/frame-config/builder.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { spotIdFromLabel } from '@/app/lib/surf/spots'
import { supportsPhysicalCustomLayout } from '@/app/lib/customLayouts'
import { getFrameHolidayList } from '@/app/lib/device/frameHolidayCache.mjs'
import { resolveDynamicFrameSettings } from '@/app/lib/device/dynamicLayout.mjs'
import { activeReminderCellFeedPlan } from '@/app/lib/device/reminderCellSources.mjs'

// Keep payload tiny (ESP-friendly)
const MAX_UPCOMING_HOLIDAYS = 6

type HolidayItem = { date: string; name: string }
type UnknownRecord = Record<string, unknown>

function isoDateOnly(d: Date) {
  return d.toISOString().slice(0, 10)
}

function isIsoDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s)
}

function compareIso(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

function isFiniteNumber(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v)
}

function asBool(v: unknown, def: boolean) {
  return typeof v === 'boolean' ? v : def
}

function asInt(v: unknown, def: number) {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10)
  return Number.isFinite(n) ? n : def
}

function asNumber(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(String(v ?? ''))
  return Number.isFinite(n) ? n : null
}

function asString(v: unknown, def: string) {
  return typeof v === 'string' ? v : def
}


type StockChartRange = 'day' | 'week' | 'month' | 'year'

function normalizeStockChartRange(value: unknown): StockChartRange {
  const v = String(value ?? '').trim().toLowerCase()
  if (v === 'week' || v === 'month' || v === 'year') return v
  return 'day'
}

function normalizeAssetType(value: unknown): 'stock' | 'etf' | 'fund' | 'unknown' {
  const v = String(value ?? '').trim().toLowerCase()
  if (v === 'etf' || v === 'fund' || v === 'unknown') return v
  return 'stock'
}

function normalizeCurrency(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8)
}

type ActiveModules = {
  bases: Set<string>
  ids: Map<string, Set<number>>
}

function activeModulesFromCells(cells: unknown): ActiveModules {
  const active: ActiveModules = { bases: new Set<string>(), ids: new Map<string, Set<number>>() }

  if (!Array.isArray(cells)) return active

  for (const c of cells) {
    if (!c || typeof c !== 'object') continue
    const moduleName = asString(c.module, '').trim().toLowerCase()
    if (!moduleName) continue

    const [baseRaw, idRaw] = moduleName.split(':', 2)
    const base = baseRaw.trim()
    if (!base) continue

    active.bases.add(base)

    const id = idRaw == null || idRaw === '' ? 1 : asInt(idRaw, 0)
    if (id < 1 || id > 255) continue

    let idSet = active.ids.get(base)
    if (!idSet) {
      idSet = new Set<number>()
      active.ids.set(base, idSet)
    }
    idSet.add(id)
  }

  return active
}

function isActiveBase(active: ActiveModules, base: string) {
  return active.bases.has(base)
}

function isActiveInstance(active: ActiveModules, base: string, id: number) {
  return active.ids.get(base)?.has(id) ?? false
}

function cloneObject(v: unknown): UnknownRecord {
  return v && typeof v === 'object' && !Array.isArray(v) ? { ...(v as UnknownRecord) } : {}
}




export type FrameConfigPayload = {
  device_id: string
  settings_json: UnknownRecord
  updated_at: unknown
}

export type PairRequiredPayload = {
  device_id: string
  pair_required: true
  unpaired: true
  status: 'unpaired'
  settings_json: null
  updated_at: null
  pairing_code?: string
  expires_in?: number
  expires_in_sec?: number
}

export type SetupPendingPayload = {
  device_id: string
  setup_pending: true
  status: 'waiting_for_setup'
  settings_json: null
  updated_at: null
}

export type DeviceFrameConfigPayload = FrameConfigPayload | PairRequiredPayload | SetupPendingPayload

export function pairRequiredPayload(device_id: string, pairing?: { pairing_code?: string; expires_in?: number; expires_in_sec?: number }): PairRequiredPayload {
  return {
    device_id,
    pair_required: true,
    unpaired: true,
    status: 'unpaired',
    settings_json: null,
    updated_at: null,
    ...(pairing?.pairing_code ? { pairing_code: pairing.pairing_code } : {}),
    ...(typeof pairing?.expires_in === 'number' ? { expires_in: pairing.expires_in } : {}),
    ...(typeof pairing?.expires_in_sec === 'number' ? { expires_in_sec: pairing.expires_in_sec } : {}),
  }
}

export async function deviceHasOwnerAccessLink(supabase: SupabaseClient, device_id: string): Promise<boolean> {
  const { data: deviceRow, error: deviceError } = await supabase
    .from('devices')
    .select('*')
    .eq('device_id', device_id)
    .maybeSingle()

  if (deviceError) {
    throw new Error(deviceError.message)
  }

  const device = deviceRow && typeof deviceRow === 'object' ? (deviceRow as UnknownRecord) : null
  const ownerUserId = asString(device?.owner_user_id, '').trim()
  const ownerId = asString(device?.owner_id, '').trim()
  const userId = asString(device?.user_id, '').trim()
  if (ownerUserId || ownerId || userId) return true

  const { data: memberRows, error: memberError } = await supabase
    .from('device_members')
    .select('user_id')
    .eq('device_id', device_id)
    .limit(1)

  if (memberError) {
    throw new Error(memberError.message)
  }

  return Array.isArray(memberRows) && memberRows.length > 0
}

export async function buildFrameConfigPayload(supabase: SupabaseClient, device_id: string): Promise<DeviceFrameConfigPayload> {
    const hasOwnerAccessLink = await deviceHasOwnerAccessLink(supabase, device_id)
    if (!hasOwnerAccessLink) return pairRequiredPayload(device_id)

    const { data, error } = await supabase
      .from('device_settings')
      .select('settings_json, updated_at')
      .eq('device_id', device_id)
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data?.settings_json) {
      return { device_id, setup_pending: true, status: 'waiting_for_setup', settings_json: null, updated_at: null }
    }

    // Resolve the time-of-day layout before calculating active module sources.
    // The four stored choices never go to firmware; only the effective layout and
    // its next change deadline are sent, keeping frame-config ESP-friendly.
    const layoutNowMs = Date.now()
    let settings_json: UnknownRecord = resolveDynamicFrameSettings(data.settings_json, layoutNowMs).settings

    if (settings_json.layout === 'custom') {
      const customValidation = supportsPhysicalCustomLayout(settings_json.cells)
      if (!customValidation.valid) {
        // Defense in depth: an incomplete or malformed custom plan must never be
        // delivered to firmware, whose deliberate D2 fallback remains unchanged.
        settings_json = { ...settings_json, layout: 'default', cells: [
          { slot: 0, module: 'date' }, { slot: 1, module: 'weather:1' }, { slot: 2, module: 'surf:1' },
        ] }
      }
    }

    const sourceModules: UnknownRecord =
      settings_json.modules && typeof settings_json.modules === 'object' && !Array.isArray(settings_json.modules)
        ? (settings_json.modules as UnknownRecord)
        : {}

    // Read cells first and keep them unchanged for firmware layout parsing.
    const cells = Array.isArray(settings_json.cells) ? settings_json.cells : []
    const active = activeModulesFromCells(cells)
    const responseModules: UnknownRecord = {}

    // -------------------------------
    // Weather config: include only active weather instance ids.
    // -------------------------------
    if (isActiveBase(active, 'weather')) {
      let weatherList: UnknownRecord[] = Array.isArray(sourceModules.weather) ? sourceModules.weather : []

      if (!Array.isArray(weatherList) || weatherList.length === 0) {
        weatherList = [
          {
            id: 1,
            label: 'Oslo, NO',
            lat: 59.9139,
            lon: 10.7522,
            units: 'metric',
            refresh: 1800000,
            hiLo: true,
            cond: true,
          },
        ]
      }

      const sanitizedWeather: UnknownRecord[] = []
      const seenWeatherIds = new Set<number>()

      for (const w of weatherList) {
        if (!w || typeof w !== 'object') continue
        const id = asInt(w.id, 0)
        if (id < 1 || id > 255) continue
        if (!isActiveInstance(active, 'weather', id)) continue
        if (seenWeatherIds.has(id)) continue

        const lat = w.lat
        const lon = w.lon
        if (!isFiniteNumber(lat) || !isFiniteNumber(lon)) continue
        if (lat === 0 || lon === 0) continue

        const unitsRaw = asString(w.units, 'metric').toLowerCase()
        const units = unitsRaw === 'imperial' ? 'imperial' : 'metric'

        sanitizedWeather.push({
          id,
          label: asString(w.label, '').slice(0, 40),
          lat,
          lon,
          units,
          refresh: 1800000,
          hiLo: asBool(w.hiLo, true),
          cond: asBool(w.cond, true),
        })

        seenWeatherIds.add(id)
        if (sanitizedWeather.length >= 4) break
      }

      if (sanitizedWeather.length === 0 && isActiveInstance(active, 'weather', 1)) {
        sanitizedWeather.push({
          id: 1,
          label: 'Oslo, NO',
          lat: 59.9139,
          lon: 10.7522,
          units: 'metric',
          refresh: 1800000,
          hiLo: true,
          cond: true,
        })
      }

      responseModules.weather = sanitizedWeather
    }

    // -------------------------------
    // Surf config: include only active surf instances; no forecast arrays.
    // -------------------------------
    if (isActiveBase(active, 'surf')) {
      const surfList: UnknownRecord[] = Array.isArray(sourceModules.surf) ? sourceModules.surf : []
      const sanitizedSurf: UnknownRecord[] = []
      const seenSurfIds = new Set<number>()

      for (const s of surfList) {
        if (!s || typeof s !== 'object') continue

        const id = asInt(s.id, 0)
        if (id < 1 || id > 255) continue
        if (!isActiveInstance(active, 'surf', id)) continue
        if (seenSurfIds.has(id)) continue

        const spotId = asString(s.spotId, '').trim()
        const spot = asString(s.spot, '').trim()
        const derivedSpotId = !spotId && spot ? spotIdFromLabel(spot) : null
        // Keep room for custom spot ids (uuid is 36 chars; prefixed ids are longer).
        const finalSpotId = (spotId || derivedSpotId || '').slice(0, 80)
        const finalSpot = spot.slice(0, 47)
        const lat = asNumber(s.lat)
        const lon = asNumber(s.lon)

        if (!finalSpotId && !finalSpot && lat == null && lon == null) continue

        sanitizedSurf.push({
          id,
          spotId: finalSpotId || undefined,
          spot: finalSpot || undefined,
          lat: lat ?? undefined,
          lon: lon ?? undefined,
          refresh: 1800000,
        })

        seenSurfIds.add(id)
        if (sanitizedSurf.length >= 4) break
      }

      responseModules.surf = sanitizedSurf

      const surfSettingsRaw = cloneObject(sourceModules.surf_settings)
      const homeLat = Number(surfSettingsRaw.homeLat)
      const homeLon = Number(surfSettingsRaw.homeLon)
      const hasHome = Number.isFinite(homeLat) && Number.isFinite(homeLon) && homeLat !== 0 && homeLon !== 0

      responseModules.surf_settings = {
        fuelPenalty: asBool(surfSettingsRaw.fuelPenalty, false),
        homeLat: hasHome ? homeLat : 0,
        homeLon: hasHome ? homeLon : 0,
        homeLabel: asString(surfSettingsRaw.homeLabel, '').slice(0, 48),
      }
    }

    // -------------------------------
    // Ski config: include only active locations. Conditions stay in the
    // normalized /api/device/ski-frame adapter and never bloat frame-config.
    // -------------------------------
    if (isActiveBase(active, 'ski')) {
      const skiList: UnknownRecord[] = Array.isArray(sourceModules.ski) ? sourceModules.ski : []
      const sanitizedSki: UnknownRecord[] = []
      const seenSkiIds = new Set<number>()

      for (const item of skiList) {
        if (!item || typeof item !== 'object') continue

        const id = asInt(item.id, 0)
        if (id < 1 || id > 4) continue
        if (!isActiveInstance(active, 'ski', id)) continue
        if (seenSkiIds.has(id)) continue

        const lat = asNumber(item.lat ?? item.latitude)
        const lon = asNumber(item.lon ?? item.longitude)
        if (lat == null || lon == null || lat === 0 || lon === 0) continue

        const label = asString(item.label, asString(item.name, '')).trim().slice(0, 80)
        sanitizedSki.push({
          id,
          label: label || 'Ski',
          lat,
          lon,
          refresh: 10800000,
        })

        seenSkiIds.add(id)
        if (sanitizedSki.length >= 4) break
      }

      responseModules.ski = sanitizedSki
    }

    // -------------------------------
    // Soccer config: include only active team instances; no match lists.
    // -------------------------------
    if (isActiveBase(active, 'soccer')) {
      const soccerList: UnknownRecord[] = Array.isArray(sourceModules.soccer) ? sourceModules.soccer : []
      const sanitizedSoccer: UnknownRecord[] = []
      const seenSoccerIds = new Set<number>()

      for (const s of soccerList) {
        if (!s || typeof s !== 'object') continue

        const id = asInt(s.id, 0)
        if (id < 1 || id > 255) continue
        if (!isActiveInstance(active, 'soccer', id)) continue
        if (seenSoccerIds.has(id)) continue

        const teamId = asString(s.teamId, '').trim().slice(0, 31)
        const teamName = asString(s.teamName, '').trim().slice(0, 47)
        const competitionId = asString(s.competitionId, '').trim().slice(0, 15)
        const competitionName = asString(s.competitionName, '').trim().slice(0, 47)

        if (!teamId && !teamName) continue

        sanitizedSoccer.push({
          id,
          ...(teamId ? { teamId } : {}),
          ...(teamName ? { teamName } : {}),
          ...(competitionId ? { competitionId } : {}),
          ...(competitionName ? { competitionName } : {}),
          refresh: 1800000,
        })

        seenSoccerIds.add(id)
        if (sanitizedSoccer.length >= 4) break
      }

      responseModules.soccer = sanitizedSoccer
    }

    // -------------------------------
    // Stocks config: include only active stock instances; no quotes/charts.
    // -------------------------------
    if (isActiveBase(active, 'stocks')) {
      const stocksList: UnknownRecord[] = Array.isArray(sourceModules.stocks) ? sourceModules.stocks : []
      const sanitizedStocks: UnknownRecord[] = []
      const seenStockIds = new Set<number>()

      for (const s of stocksList) {
        if (!s || typeof s !== 'object') continue
        const id = asInt(s.id, 0)
        if (id < 1 || id > 255) continue
        if (!isActiveInstance(active, 'stocks', id)) continue
        if (seenStockIds.has(id)) continue

        const symbol = asString(s.symbol, '').trim().slice(0, 24)
        const name = asString(s.name, '').trim().slice(0, 80)
        const chartRange = normalizeStockChartRange(s.chartRange)
        const assetType = normalizeAssetType(s.assetType)
        const purchasePriceRaw = Number(s.purchasePrice)
        const purchasePrice = Number.isFinite(purchasePriceRaw) && purchasePriceRaw > 0 ? purchasePriceRaw : null
        const currency = normalizeCurrency(s.currency) || 'USD'

        sanitizedStocks.push({
          id,
          ...(symbol ? { symbol } : {}),
          ...(name ? { name } : {}),
          assetType,
          ...(purchasePrice != null ? { purchasePrice } : {}),
          currency,
          refresh: 900000,
          chartRange,
        })

        seenStockIds.add(id)
        if (sanitizedStocks.length >= 4) break
      }

      responseModules.stocks = sanitizedStocks
    }

    // -------------------------------
    // Date config: include holiday data only when date is active.
    // -------------------------------
    if (isActiveBase(active, 'date')) {
      const todayIso = isoDateOnly(new Date())
      const dateMod = cloneObject(sourceModules.date)
      const country =
        typeof dateMod.country === 'string' && dateMod.country.trim() ? dateMod.country.trim().toUpperCase() : 'NO'

      const now = new Date()
      const year = now.getUTCFullYear()
      const yearsToFetch = [year, year + 1]

      // The date provider is noncritical for a manual redraw. Run its two
      // year requests concurrently, coalesce across config/render endpoints,
      // and use persisted dates when the provider is unavailable.
      const fetched = await getFrameHolidayList({
        base: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
        country,
        years: yearsToFetch,
      })
      const original = Array.isArray(dateMod.holidays) ? dateMod.holidays : []
      const all: HolidayItem[] = (fetched ?? original).flatMap((holiday: unknown) => {
        if (!holiday || typeof holiday !== 'object') return []
        const item = holiday as Record<string, unknown>
        const date = String(item.date ?? '')
        const name = String(item.name ?? '')
        return isIsoDate(date) && name ? [{ date, name }] : []
      })
      const seen = new Set<string>()
      const upcoming = all.filter((holiday) => {
        const key = `${holiday.date}|${holiday.name}`
        if (seen.has(key)) return false
        seen.add(key)
        return holiday.date >= todayIso
      }).sort((a, b) => compareIso(a.date, b.date)).slice(0, MAX_UPCOMING_HOLIDAYS)
      responseModules.date = { ...dateMod, country, holidays: upcoming }
    }

    // Send the per-frame News selection to the firmware's direct-fetch fallback.
    if (isActiveBase(active, 'news')) {
      const news = cloneObject(sourceModules.news)
      responseModules.news = { feed: news.feed === 'latest' ? 'latest' : 'top' }
    }

    // Keep any lightweight active module configs whose shape firmware already ignores/owns.
    // Do not include groceries item/history/memory data in frame-config.
    if (isActiveBase(active, 'reminders') && sourceModules.reminders != null) {
      responseModules.reminders = cloneObject(sourceModules.reminders)
    }
    if (isActiveBase(active, 'countdown') && sourceModules.countdown != null) {
      responseModules.countdown = cloneObject(sourceModules.countdown)
    }
    if (isActiveBase(active, 'groceries') && sourceModules.groceries != null) {
      const groceries = cloneObject(sourceModules.groceries)
      delete groceries.items
      delete groceries.history
      delete groceries.memory
      delete groceries.suggestions
      responseModules.groceries = groceries
    }

    const reminderCellMask = activeReminderCellFeedPlan(data.settings_json, layoutNowMs).views
      .filter(view => cells.some(cell => Number(cell.slot) === view.slot && String(cell.module).split(':')[0] === 'reminders'))
      .reduce((mask, view) => mask | (1 << view.slot), 0)
    const responseSettingsJson = {
      ...settings_json,
      cells,
      modules: responseModules,
      reminder_cell_mask: reminderCellMask,
    }

    const payload = {
      device_id,
      settings_json: responseSettingsJson,
      updated_at: data?.updated_at ?? null,
    }

    return payload
}
