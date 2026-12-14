// Shadow diagnostics only. No effect on the deployed surf rating.
export type WaveComponent = { heightM: number; periodS: number; directionFromDeg: number }
export const PARTITION_NAMES = ['swell_wave','secondary_swell_wave','tertiary_swell_wave','wind_wave'] as const
export type PartitionName = typeof PARTITION_NAMES[number]
export const PARTITION_FIELDS = PARTITION_NAMES.flatMap(name => ['height','period','direction'].map(field => name+'_'+field))
export type Partition = WaveComponent & { name: PartitionName }
function record(value: unknown): Record<string,unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {}
}
function number(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
function utc(value: unknown): number {
  if (typeof value !== 'string') return NaN
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value+'Z')
}
function component(height: unknown,period: unknown,direction: unknown): WaveComponent | null {
  const h=number(height),p=number(period),d=number(direction)
  return h!==null && p!==null && d!==null && h>=0.35 && p>=4 && d>=0 && d<=360
    ? {heightM:h,periodS:p,directionFromDeg:d%360} : null
}
export function extractPartitions(payload: unknown, validTime: string): Partition[] {
  const data=record(payload), hourly=record(data.hourly)
  // Only compare the exact same forecast hour. Never substitute nearby hours.
  if (data.utc_offset_seconds !== 0 || !Array.isArray(hourly.time)) return []
  const t=utc(validTime)
  if (!Number.isFinite(t)) return []
  const index=hourly.time.findIndex(v=>utc(v)===t)
  if (index<0) return []
  const at=(key:string)=>{const a=hourly[key];return Array.isArray(a)?a[index]:null}
  return PARTITION_NAMES.flatMap(name=>{
    const p=component(at(name+'_height'),at(name+'_period'),at(name+'_direction'))
    return p ? [{name,...p}] : []
  })
}
export function signedDirectionDelta(reference: number, native: number) {
  return ((reference-native+540)%360)-180
}
// A deliberately conservative heuristic for candidate correspondence, not evidence
// of physical equivalence or a validated correction. Ambiguous matches are rejected.
export function compareWaveComponents(reference: unknown, partitions: readonly Partition[]) {
  const r=record(reference)
  const ref=component(r.heightM,r.periodS,r.directionFromDeg)
  if (!ref) return {status:'reference_unusable' as const}
  const candidates=partitions.flatMap(p=>{
    const c=component(p.heightM,p.periodS,p.directionFromDeg)
    if (!c) return []
    const directionDelta=signedDirectionDelta(ref.directionFromDeg,c.directionFromDeg)
    const periodRatio=ref.periodS/c.periodS
    const heightRatio=ref.heightM/c.heightM
    if (Math.abs(directionDelta)>25 || Math.abs(Math.log(periodRatio))>Math.log(1.5) ||
        Math.abs(Math.log(heightRatio))>Math.log(2.5)) return []
    const distance=Math.abs(directionDelta)/25+Math.abs(Math.log(periodRatio))/Math.log(1.5)
    return [{name:p.name,native:c,directionDelta,periodRatio,heightRatio,distance}]
  }).sort((a,b)=>a.distance-b.distance)
  if (!candidates.length) return {status:'no_candidate' as const}
  if (candidates.length>1 && candidates[1].distance-candidates[0].distance<0.25)
    return {status:'ambiguous' as const,candidates}
  return {status:'candidate' as const,reference:ref,match:candidates[0]}
}
