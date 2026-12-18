import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { GET as nativeSurfScore } from '@/app/api/surf/score/route'
import { SURF_MODEL_VERSION } from '@/app/lib/surfScoring'
import { parseMeldingaToday, MeldingaForecastDateError, MELDINGA_POLL_SECONDS } from '@/app/lib/surf/meldingaReference'
import { compareWaveComponents, extractPartitions, PARTITION_FIELDS, signedDirectionDelta } from '@/app/lib/surf/meldingaComponents'
import { fetchOpenMeteoJson } from '@/app/lib/server/openMeteo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const SPOT_ID = 'bore'
const FORECAST_URL = 'https://meldinga.no/public-api/v1/spots/bore/today.json'
const TABLE = 'surf_reference_snapshots'
function finite(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
function utc(v: unknown): string | null {
  if (typeof v !== 'string' || !v) return null
  const ms = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(v) ? v : v + 'Z')
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return NextResponse.json({error:'Cron not configured'},{status:503})
  if (request.headers.get('authorization') !== 'Bearer ' + secret) return NextResponse.json({error:'Unauthorized'},{status:401})
  // Separate opt-in; never run from normal frame or app requests.
  if (process.env.MELDINGA_SHADOW_ENABLED !== '1') return NextResponse.json({ok:true,disabled:true})
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return NextResponse.json({error:'Storage not configured'},{status:503})
  const admin = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const started = new Date()
  const slot = new Date(Math.floor(started.getTime() / (MELDINGA_POLL_SECONDS * 1000)) * MELDINGA_POLL_SECONDS * 1000).toISOString()
  let stage = 'snapshot_lookup'
  try {
    const existing = await admin.from(TABLE).select('poll_slot').eq('spot_id',SPOT_ID).eq('poll_slot',slot).maybeSingle()
    if (existing.error) throw new Error('Snapshot lookup failed')
    if (existing.data) return NextResponse.json({ok:true,duplicate:true,slot})
    stage = 'reference_fetch'
    const referenceResponse = await fetch(FORECAST_URL,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})
    if (!referenceResponse.ok) {
      console.warn('[meldinga-shadow] reference_http_failure', { slot, status: referenceResponse.status })
      return NextResponse.json({ok:false,error:'reference_http_failure',slot},{status:502})
    }
    stage = 'reference_parse'
    const snapshot = parseMeldingaToday(await referenceResponse.json(),SPOT_ID,new Date())
    let comparisonStatus = 'native_unavailable'
    let comparison: Record<string,unknown> | null = null
    try {
      // Invoke the existing route with no bearer or user context. Never store its complete response.
      const nativeUrl = new URL('/api/surf/score?spotId=bore&best=0&hours=1',request.url)
      const native = await nativeSurfScore(new Request(nativeUrl))
      if (native.ok) {
        const x = await native.json()
        const validTime = utc(x.time_utc)
        const ref = snapshot.rows.find(row => row.timeUtc === validTime)
        const rating = finite(x.rating)
        const baseScore = finite(x.breakdown?.baseScore) ?? finite(x.breakdown?.tables?.finalScoreFloat)
        const finalScore = finite(x.breakdown?.finalScore) ?? finite(x.breakdown?.experience?.blended_rating_float)
        if (x.spotId === SPOT_ID && validTime && ref && rating !== null && rating >= 1 && rating <= 6 && !x.inputs?.wind_unavailable && x.debug?.marine_source === 'live' && x.debug?.weather_source === 'live') {
          comparisonStatus = ref.size !== null && ref.condition !== null ? 'matched' : 'reference_unrated'
          comparison = {
            valid_time:validTime, native_rating:rating, native_base_score:baseScore,native_final_score:finalScore,
            native_inputs:{height_m:finite(x.inputs?.swell_height_m),period_s:finite(x.inputs?.swell_period_s),direction_deg:finite(x.inputs?.swell_direction_deg),wind_speed_ms:finite(x.inputs?.wind_speed_ms),wind_direction_deg:finite(x.inputs?.wind_direction_deg)},
            reference_size:ref.size,reference_condition:ref.condition,
            reference_row:ref.raw, model_version:SURF_MODEL_VERSION,
            native_marine_source:x.debug?.marine_source ?? null,native_weather_source:x.debug?.weather_source ?? null,
          }
          // Original production input uses the combined wave field as its primary;
          // Meldinga's primary is a ranked component. Preserve legacy values but
          // do not use their ratio for a physical swell calibration.
          comparison.diagnostic_version = 'partition-v1'
          comparison.native_selected_wave_kind = x.picked?.which === 'secondary' ? 'secondary_swell_wave' : 'combined_wave'
          comparison.native_continuous_base_score = finite(x.breakdown?.calibration?.baseScore) ?? finite(x.breakdown?.scoring_breakdown?.finalScoreFloatAfterPenalties)
          comparison.native_continuous_final_score = finite(x.breakdown?.calibration?.finalScore) ?? finite(x.breakdown?.experience?.blended_rating_float)
          const nativeWindSpeed=finite(x.inputs?.wind_speed_ms), nativeWindDir=finite(x.inputs?.wind_direction_deg)
          comparison.wind_comparison = {
            speed_delta_ms: nativeWindSpeed!==null && ref.windSpeedMs!==null ? ref.windSpeedMs-nativeWindSpeed : null,
            direction_delta_deg: nativeWindDir!==null && ref.windDirectionFromDeg!==null && nativeWindSpeed!==null && nativeWindSpeed>=2 && ref.windSpeedMs!==null && ref.windSpeedMs>=2 ? signedDirectionDelta(ref.windDirectionFromDeg,nativeWindDir) : null,
          }
          // Extra request is scoped to the collector, not the frame or app.
          // Preserve the original reference comparison if the diagnostic fails.
          comparison.wave_partition_comparison = {status:'unavailable'}
          try {
            const lat=finite(x.geo?.forecast?.requestLat), lon=finite(x.geo?.forecast?.requestLon)
            if (lat!==null && lon!==null && lat>=-90 && lat<=90 && lon>=-180 && lon<=180) {
              const parts=await fetchOpenMeteoJson({dataType:'surf',endpoint:'marine',lat,lon,timeoutMs:8000,
                hourly:PARTITION_FIELDS,timezone:'UTC',forecastDays:1,pastDays:1,allowStale:false,
                params:{cell_selection:'sea'}})
              if (parts.payload && !parts.debug.staleUsed) {
                const partitions=extractPartitions(parts.payload,validTime)
                comparison.wave_partition_comparison = {partitions, primary:compareWaveComponents(ref.primarySwell,partitions),
                  secondary:compareWaveComponents(ref.secondarySwell,partitions), status:'diagnostic_only',
                  native_fetched_at:parts.fetchedAt, request_lat:lat,request_lon:lon}
              }
            }
          } catch { /* Keep the original comparison even when diagnostics fail. */ }
        } else comparisonStatus = 'native_not_comparable'
      }
    } catch { /* Reference collection must survive an independent native-score failure. */ }
    stage = 'snapshot_write'
    const saved = await admin.from(TABLE).upsert({
      spot_id:SPOT_ID,poll_slot:slot,fetched_at:snapshot.fetchedAt,forecast_date:snapshot.date,generated_at:snapshot.generatedAt,
      reference_payload:snapshot.raw,comparison_status:comparisonStatus,comparison,model_version:SURF_MODEL_VERSION,
    },{onConflict:'spot_id,poll_slot',ignoreDuplicates:true})
    if (saved.error) throw new Error('Snapshot write failed')
    return NextResponse.json({ok:true,spot:SPOT_ID,slot,referenceRows:snapshot.rows.length,comparisonStatus})
  } catch (error) {
    // Never label an old forecast as today's or write it to the comparison table.
    // The cron will retry normally on its next slot.
    if (error instanceof MeldingaForecastDateError) {
      const details = { slot, expectedDate: error.expectedDate, receivedDate: error.receivedDate }
      console.warn('[meldinga-shadow] reference_date_mismatch', details)
      return NextResponse.json({ ok:false,error:'reference_date_mismatch',...details },{status:503})
    }
    // No exception text, secrets, upstream body or user data in error output.
    console.warn('[meldinga-shadow] collection_failed', { stage, slot })
    return NextResponse.json({ok:false,error:'reference_collection_failed',stage,slot},{status:502})
  }
}

