/**
 * Optional last-stage forecast comparison, AFTER all existing RE:MIND
 * scoring, spot penalties and personal experience / AI calibration.
 * Inputs must already use the same calibrated 1–6 continuous scale.
 * Never feed external ratings back into the personal learning model.
 */
export type ExternalSurfComparison = {
  provider: 'surfline' | 'meldinga'
  matchedSpotId: string
  forecastTimestamp: number // UTC milliseconds
  fetchedAt: number // UTC milliseconds
  normalizedScore: number
}

export function compareFinalSurfScore(input: {
  personalScore: number
  spotId: string
  forecastTimestamp: number
  now: number
  personalMatch: boolean
  external: readonly ExternalSurfComparison[]
}) {
  const original = input.personalScore
  const unchanged = { originalScore: original, finalScore: original, adjustment: 0, sources: [] as ExternalSurfComparison['provider'][] }
  const validScore = (v: number) => Number.isFinite(v) && v >= 1 && v <= 6
  if (!validScore(original) || !input.spotId || !Number.isFinite(input.forecastTimestamp) || !Number.isFinite(input.now)) return unchanged
  const sources = new Map<ExternalSurfComparison['provider'], ExternalSurfComparison>()
  for (const item of input.external) {
    if (item.provider !== 'surfline' && item.provider !== 'meldinga') continue
    if (item.matchedSpotId !== input.spotId || !validScore(item.normalizedScore)) continue
    if (!Number.isFinite(item.forecastTimestamp) || item.forecastTimestamp !== input.forecastTimestamp) continue
    if (!Number.isFinite(item.fetchedAt) || item.fetchedAt > input.now || input.now - item.fetchedAt > 60 * 60 * 1000) continue
    const existing = sources.get(item.provider)
    if (!existing || item.fetchedAt > existing.fetchedAt) sources.set(item.provider, item)
  }
  const values = Array.from(sources.values())
  if (!values.length) return unchanged
  // Provisional internal experiment: one shared external weight, not a
  // separate weight per provider, since models may share input data.
  const externalMean = values.reduce((sum, item) => sum + item.normalizedScore, 0) / values.length
  const weight = input.personalMatch ? 0.05 : 0.10
  const cap = input.personalMatch ? 0.10 : 0.25
  const adjustment = Math.max(-cap, Math.min(cap, (externalMean - original) * weight))
  const finalScore = Math.max(1, Math.min(6, original + adjustment))
  return { originalScore: original, finalScore, adjustment: finalScore - original, sources: Array.from(sources.keys()) }
}
