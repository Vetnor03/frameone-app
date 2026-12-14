// Experimental, server-side-only policy. Not imported by the live scorer.
// A caller MUST derive connected from an authenticated, current frame/account setting.
export type MeldingaCondition = 'red' | 'orange' | 'green'
export type MeldingaSize = 0 | 0.5 | 1 | 2 | 3
export type ReferencePair = { size: MeldingaSize; condition: MeldingaCondition }
export type CalibrationSample = {
  spotId: string
  day: string // Europe/Oslo date of forecast validity; hold out entire days
  cohort: string // locally normalized exposure/conditions, never absolute compass alone
  baseline: number // continuous RE:MIND score before personal experience
  target: number // independently established 1–6 target, never raw bar count
}
export type ResidualCandidate = {
  cohort: string
  sourceSpotId: string
  correction: number
  trainingDays: number
  validationDays: number
  baselineMae: number
  candidateMae: number
  valid: boolean
}
export const MAX_DIRECT_CORRECTION = 0.5
export const MAX_TRANSFER_CORRECTION = 0.35
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 6
const mean = (values: number[]) => values.reduce((a,b)=>a+b,0) / values.length
function median(values: number[]) {
  const s = [...values].sort((a,b)=>a-b)
  return s.length % 2 ? s[(s.length-1)/2] : (s[s.length/2-1]+s[s.length/2])/2
}
function dailyResiduals(rows: CalibrationSample[]) {
  const days = new Map<string, number[]>()
  for (const r of rows) {
    const values = days.get(r.day) ?? []
    values.push(r.target-r.baseline)
    days.set(r.day,values)
  }
  return [...days.values()].map(median)
}
function dailyMae(rows: CalibrationSample[], correction: number) {
  const days = new Map<string, number[]>()
  for (const r of rows) {
    const values = days.get(r.day) ?? []
    values.push(Math.abs(r.target-clamp(r.baseline+correction,1,6)))
    days.set(r.day,values)
  }
  return mean([...days.values()].map(mean))
}
// Fit on source-spot days, evaluate on strictly later source-spot days.
// Repeated hourly observations never count as independent days.
export function fitMeldingaResidual(args: {
  samples: readonly CalibrationSample[]
  sourceSpotId: string
  cohort: string
  validationStartDay: string
}): ResidualCandidate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.validationStartDay)) return null
  const rows = args.samples.filter(r=>r.spotId===args.sourceSpotId && r.cohort===args.cohort &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.day) && isRating(r.baseline) && isRating(r.target))
  const training = rows.filter(r=>r.day<args.validationStartDay)
  const validation = rows.filter(r=>r.day>=args.validationStartDay)
  const residuals = dailyResiduals(training)
  const validationDays = new Set(validation.map(r=>r.day)).size
  if (residuals.length<7 || validationDays<3) return null
  // Shrink toward zero and cap before evaluating the proposed adjustment.
  const correction = clamp(median(residuals) * residuals.length/(residuals.length+7),
    -MAX_TRANSFER_CORRECTION,MAX_TRANSFER_CORRECTION)
  const baselineMae = dailyMae(validation,0)
  const candidateMae = dailyMae(validation,correction)
  return {cohort:args.cohort,sourceSpotId:args.sourceSpotId,correction,
    trainingDays:residuals.length,validationDays,baselineMae,candidateMae,
    valid: Math.abs(correction)>0 && candidateMae < baselineMae}
}
export type ApprovedReferenceMapping = {
  // Mapping must be independently validated, versioned and explicitly approved.
  version: string
  approved: boolean
  ratings: Partial<Record<`${MeldingaCondition}:${MeldingaSize}`, number>>
}
export type ApprovedTransfer = {
  candidate: ResidualCandidate
  // Explicit target-spot eligibility following exposure and held-out evidence review.
  approvedSpotIds: readonly string[]
  modelVersion: string
  expiresAt: string
}
export function meldingaEnhancedRating(args: {
  connected: boolean
  baseline: number
  personalMatch: boolean
  spotId: string
  cohort: string
  modelVersion: string
  now: Date
  direct?: { pair: ReferencePair; current: boolean; mapping: ApprovedReferenceMapping }
  transfer?: ApprovedTransfer
}) {
  const unchanged = {rating:args.baseline,adjustment:0,source:'baseline' as const}
  if (args.connected!==true || args.personalMatch || !isRating(args.baseline)) return unchanged
  let adjustment = 0
  let source: 'meldinga_direct' | 'meldinga_transfer'
  if (args.direct?.current && args.direct.mapping.approved && args.direct.mapping.version) {
    const target = args.direct.mapping.ratings[`${args.direct.pair.condition}:${args.direct.pair.size}`]
    if (!isRating(target)) return unchanged
    adjustment = clamp((target-args.baseline)*0.25,-MAX_DIRECT_CORRECTION,MAX_DIRECT_CORRECTION)
    source = 'meldinga_direct'
  } else if (args.direct) return unchanged
  else if (args.transfer && args.transfer.modelVersion===args.modelVersion &&
    Number.isFinite(args.now.getTime()) && Date.parse(args.transfer.expiresAt)>args.now.getTime() &&
    args.transfer.approvedSpotIds.includes(args.spotId) &&
    args.transfer.candidate.cohort===args.cohort &&
    args.transfer.candidate.valid && args.transfer.candidate.trainingDays>=7 &&
    args.transfer.candidate.validationDays>=3 &&
    Number.isFinite(args.transfer.candidate.correction) &&
    args.transfer.candidate.candidateMae<args.transfer.candidate.baselineMae) {
    adjustment = clamp(args.transfer.candidate.correction,-MAX_TRANSFER_CORRECTION,MAX_TRANSFER_CORRECTION)
    source = 'meldinga_transfer'
  } else return unchanged
  const rating = clamp(args.baseline+adjustment,1,6)
  return rating===args.baseline ? unchanged : {rating,adjustment:rating-args.baseline,source}
}
