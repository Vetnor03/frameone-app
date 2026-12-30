import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'

type StatusPostBody = {
  device_id?: string
  current_version?: string | null
  battery_percent?: number | string | null
  battery_voltage?: number | string | null
  is_charging?: boolean | string | number | null
  did_render?: boolean | string | number | null
  is_usb_present?: boolean | string | number | null
  pwr_sense_raw?: number | string | null
  pwr_sense_stable?: number | string | null
  power_mode?: string | null
  wake_reason?: string | null
  ota_result?: string | null
}

function parseBatteryPercent(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null

  const rounded = Math.round(n)
  if (rounded < 0) return 0
  if (rounded > 100) return 100
  return rounded
}

function parseBatteryVoltage(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  if (n < 0) return null
  return Number(n.toFixed(3))
}

function parseBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (value === 1) return true
    if (value === 0) return false
    return null
  }

  const normalized = String(value).trim().toLowerCase()
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true
  if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false
  return null
}

function parseSmallInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  return Math.round(n)
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const device_id = url.searchParams.get('device_id')

    if (!device_id) {
      return NextResponse.json({ error: 'Missing device_id' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data, error } = await supabase
      .from('device_status')
      .select(
        'current_version, battery_percent, battery_voltage, is_charging, is_usb_present, pwr_sense_raw, pwr_sense_stable, power_mode, wake_reason, last_seen_at, last_render_at, last_refresh_at'
      )
      .eq('device_id', device_id)
      .maybeSingle()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      device_id,
      current_version: data?.current_version ?? null,
      battery_percent: data?.battery_percent ?? null,
      battery_voltage: data?.battery_voltage ?? null,
      is_charging: parseBoolean(data?.is_charging),
      is_usb_present: parseBoolean(data?.is_usb_present),
      pwr_sense_raw: data?.pwr_sense_raw ?? null,
      pwr_sense_stable: data?.pwr_sense_stable ?? null,
      power_mode: data?.power_mode ?? null,
      wake_reason: data?.wake_reason ?? null,
      last_seen_at: data?.last_seen_at ?? data?.last_refresh_at ?? null,
      last_render_at: data?.last_render_at ?? data?.last_refresh_at ?? null,
    })
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as StatusPostBody

    const device_id = String(body?.device_id ?? '').trim()
    const current_versionRaw = String(body?.current_version ?? '').trim()
    const current_version = current_versionRaw || null
    const battery_percent = parseBatteryPercent(body?.battery_percent)
    const battery_voltage = parseBatteryVoltage(body?.battery_voltage)
    const is_charging = parseBoolean(body?.is_charging)
    const did_render = parseBoolean(body?.did_render)

    const is_usb_present = parseBoolean(body?.is_usb_present)
    const pwr_sense_raw = parseSmallInt(body?.pwr_sense_raw)
    const pwr_sense_stable = parseSmallInt(body?.pwr_sense_stable)
    const power_mode = String(body?.power_mode ?? '').trim() || null
    const wake_reason = String(body?.wake_reason ?? '').trim() || null

    if (!device_id) {
      return NextResponse.json({ error: 'Missing device_id' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const nowIso = new Date().toISOString()

    const payload: Record<string, string | number | boolean | null> = {
      device_id,
      current_version,
      battery_percent,
      battery_voltage,
      is_charging,
      is_usb_present,
      pwr_sense_raw,
      pwr_sense_stable,
      power_mode,
      wake_reason,
      last_seen_at: nowIso,
    }

    if (did_render === true) {
      payload.last_render_at = nowIso
      // Keep this for backwards compatibility with older consumers still reading last_refresh_at.
      payload.last_refresh_at = nowIso
    }

    const { error } = await supabase
      .from('device_status')
      .upsert(payload, { onConflict: 'device_id' })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Piggyback diagnostic data on an existing heartbeat: no additional
    // radio wake, firmware change, SQL schema, or client request is needed.
    // This distinguishes a panel transaction from a mere scheduled wake.
    console.info('[device/status] heartbeat', {
      device_id,
      firmware: current_version,
      power_mode,
      wake_reason,
      did_render: did_render === true,
      battery_percent,
    })

    // Diagnostic only: allowlisted outcome from a new-firmware attempt.
    // A pending reboot is not an installed-version acknowledgement. The next
    // normal heartbeat reporting the new firmware is still authoritative.
    const otaResult = typeof body.ota_result === 'string' ? body.ota_result : ''
    if (['up_to_date', 'manifest_failed', 'invalid_manifest', 'download_failed',
      'insufficient_space', 'write_failed', 'install_failed',
      'installed_pending_reboot', 'not_run'].includes(otaResult)) {
      console.info('[device/firmware] outcome', {
        device_id: /^frm_[A-Fa-f0-9]{12}$/.test(device_id) ? device_id : null,
        firmware: current_version && /^v?\d{1,9}\.\d{1,9}\.\d{1,9}$/i.test(current_version) ? current_version : null,
        ota_result: otaResult,
      })
    }

    return NextResponse.json({
      ok: true,
      device_id,
      current_version,
      battery_percent,
      battery_voltage,
      is_charging,
      is_usb_present,
      pwr_sense_raw,
      pwr_sense_stable,
      power_mode,
      wake_reason,
      did_render: did_render === true,
      last_seen_at: nowIso,
      last_render_at: did_render === true ? nowIso : null,
    })
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? 'Unknown error' },
      { status: 500 }
    )
  }
}
