import { fetchActiveSurflineRatings, parseSurflineRatingSeries } from '@/app/lib/surf/surflineExperimental'
import { compareFinalSurfScore } from '@/app/lib/surf/finalForecastComparison'
import { calibratedFinalSurfRating1to6, normalizeSurfRating1to6, surfRatingIsExperienceBased, surfRatingVisual } from '@/app/lib/surf/ratings'

type RecordValue = Record<string, unknown>
const rec = (v: unknown): RecordValue => v && typeof v === 'object' && !Array.isArray(v) ? v as RecordValue : {}
const num = (v: unknown): number | undefined => typeof v === 'number' && Number.isFinite(v) ? v : undefined

function timestampMs(value: unknown) {
  if (typeof value !== 'string') return NaN
  // The native marine series uses ISO UTC strings without a suffix.
  const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? value + 'Z' : value
  return Date.parse(utc)
}

function comparePart(part: RecordValue, spotId: string, ratings: Map<number, number>, fetchedAt: number) {
  const ts = timestampMs(part.time_utc)
  const externalScore = ratings.get(ts)
  if (externalScore === undefined) return part
  const normalized = normalizeSurfRating1to6(part)
  const breakdown = rec(part.breakdown)
  const experience = rec(breakdown.experience)
  const debug = rec(part.debug)
  // Do not use a deterministic float in place of an experience-adjusted one.
  const personal = surfRatingIsExperienceBased(part) || debug.rating_source === 'experience_blend'
  const nativeFloat = personal ? num(experience.blended_rating_float) : (
    num(rec(breakdown.scoring_breakdown).finalScoreFloatAfterPenalties) ??
    num(breakdown.finalScoreFloatAfterPenalties) ??
    num(breakdown.finalScoreFloat) ??
    num(rec(debug.scoring_breakdown).finalScoreFloatAfterPenalties)
  )
  if (nativeFloat === undefined || normalized.rating === undefined ||
      calibratedFinalSurfRating1to6(nativeFloat) !== normalized.rating) return part
  // Conservative caps and unavailable source data remain authoritative.
  if (debug.conservativeFallbackCapApplied === true || debug.conservative_fallback_cap_applied === true) return part
  const result = compareFinalSurfScore({
    personalScore: nativeFloat, spotId, forecastTimestamp: ts, now: Date.now(), personalMatch: personal,
    external: [{ provider: 'surfline', matchedSpotId: spotId, forecastTimestamp: ts, fetchedAt, normalizedScore: externalScore }],
  })
  if (!result.sources.length) return part
  const final = calibratedFinalSurfRating1to6(result.finalScore)
  if (final === undefined) return part
  return {
    ...part,
    rating: final,
    ...(Object.prototype.hasOwnProperty.call(part, 'score') ? { score: final } : {}),
    finalRating: final,
    ...(part.picked ? { picked: { ...rec(part.picked), finalRating: final } } : {}),
    ...(personal ? { ratingFromExperience: true, experienceDiceValue: final } : {}),
    debug: {
      ...debug,
      externalForecastComparison: { ...result, providerScore: externalScore },
      ...(Object.prototype.hasOwnProperty.call(debug, 'final_score') ? {
        final_score: final, final_label: surfRatingVisual(final).label,
        final_bars: surfRatingVisual(final).bars, final_color: surfRatingVisual(final).color,
      } : {}),
    },
  }
}

/** Run once after Today’s Best winner and all native scores have been computed.
 * No external provider can choose the spot, modify learning, or delay a failed
 * forecast indefinitely. Unmatched hours and incompatible score shapes are untouched.
 */
export async function compareResolvedSurfPayload(payload: RecordValue) {
  const spotId = typeof payload.spotId === 'string' ? payload.spotId : ''
  const spot = typeof payload.spot === 'string' ? payload.spot : ''
  const geo = rec(payload.geo)
  try {
    const external = await fetchActiveSurflineRatings({ spotId, spot, geo: { lat: num(geo.lat), lon: num(geo.lon) } })
    if (!external || external.matchedSpotId !== spotId) return payload
    const ratings = parseSurflineRatingSeries(external.rating)
    if (!ratings.size) return payload
    const compare = (part: unknown) => comparePart(rec(part), spotId, ratings, external.fetchedAt)
    const result = compare(payload)
    return {
      ...result,
      ...(Array.isArray(payload.dayparts) ? { dayparts: payload.dayparts.map(compare) } : {}),
      ...(Array.isArray(payload.daily) ? { daily: payload.daily.map(compare) } : {}),
      ...(Array.isArray(payload.appForecast) ? {
        appForecast: payload.appForecast.map(day => {
          const item = rec(day)
          return Array.isArray(item.buckets) ? { ...item, buckets: item.buckets.map(compare) } : day
        }),
      } : {}),
    }
  } catch {
    return payload
  }
}
