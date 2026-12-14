// Explicit, reviewed production approvals only. Shadow fit reports never populate this list.
// Empty by design until independent accuracy and target-spot/lead-time evidence exists.
export type InputMetric = 'height'|'period'|'wave_direction'|'wind_speed'|'wind_direction'
export type ApprovedInput = {
  approved: true; evidenceId: string; approvalVersion: string; modelVersion: string;
  sourceCohort: string; targetSpotId: string; targetCohort: string;
  targetLat: number; targetLon: number; metric: InputMetric; correction: number;
  trainingDays: number; validationDays: number; baselineMae: number; candidateMae: number;
  validFrom: string; expiresAt: string; maxLeadHours: number
}
export const APPROVED_MELDINGA_INPUTS: readonly ApprovedInput[] = []
type Series = {
  mt: string[]; wt: string[]; sH: number[]; sP: number[]; sD: number[];
  windS: number[]; windD: number[]; marine_source:string; weather_source:string;
  wind_unavailable:boolean; forecastPoint:{requestLat:number;requestLon:number}
}
function validNumber(n:number){return typeof n==='number'&&Number.isFinite(n)}
function angle(n:number){return validNumber(n)&&n>=0&&n<=360}
function sector(n:number){return String(Math.floor((n+22.5)/45)%8)}
function periodBand(n:number){return n<7?'short':n<11?'medium':'long'}
function utc(s:string){return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)?s:s+'Z')}
const limits:Record<InputMetric,readonly [number,number]> = {
  height:[0.85,1.15],period:[0.9,1.1],wave_direction:[-10,10],wind_speed:[-1,1],wind_direction:[-10,10]
}
export function activeInputApprovals(approvals:readonly ApprovedInput[],modelVersion:string,now:Date){
  const t=now.getTime()
  if(!Number.isFinite(t))return []
  return approvals.filter(a=>{
    const bounds=limits[a.metric]
    return a.approved===true && !!a.evidenceId?.trim() && !!a.approvalVersion?.trim() &&
      a.modelVersion===modelVersion && a.sourceCohort.startsWith('bore:') &&
      !!a.targetSpotId && a.targetCohort.startsWith(a.targetSpotId+':') &&
      validNumber(a.targetLat)&&validNumber(a.targetLon)&&!!bounds&&validNumber(a.correction)&&
      a.correction>=bounds[0]&&a.correction<=bounds[1]&&
      Number.isInteger(a.trainingDays)&&a.trainingDays>=7&&Number.isInteger(a.validationDays)&&a.validationDays>=3&&
      validNumber(a.baselineMae)&&a.baselineMae>0&&validNumber(a.candidateMae)&&a.candidateMae>=0&&a.candidateMae<=a.baselineMae*0.95&&
      Date.parse(a.validFrom)<=t&&Date.parse(a.expiresAt)>t&&
      validNumber(a.maxLeadHours)&&a.maxLeadHours>=0&&a.maxLeadHours<=120
  })
}
// Apply to request-local arrays only, before all existing hourly/ranking calculations.
// Aggregate primary wave fields are deliberately not eligible for partition factors.
// Protect every spot with personal experience records conservatively, not just exact matches.
export function applyApprovedMeldingaInputs<T extends Series>(series:T,args:{
  connected:boolean;spotId:string|null;hasPersonalExperiences:boolean;
  modelVersion:string;now:Date;approvals:readonly ApprovedInput[]
}):T {
  if(!args.connected||!args.spotId||args.hasPersonalExperiences||
     series.marine_source!=='live'||series.weather_source!=='live'||series.wind_unavailable)return series
  const approvals=activeInputApprovals(args.approvals,args.modelVersion,args.now).filter(a=>
    a.targetSpotId===args.spotId&&a.targetLat===series.forecastPoint.requestLat&&a.targetLon===series.forecastPoint.requestLon)
  if(!approvals.length)return series
  const nowHour=Math.floor(args.now.getTime()/3600000)*3600000
  function factor(metric:InputMetric,cohort:string,time:string){
    const lead=(utc(time)-nowHour)/3600000
    if(!Number.isFinite(lead)||lead<0)return undefined
    const matched=approvals.filter(a=>a.metric===metric&&a.targetCohort===cohort&&lead<=a.maxLeadHours&&utc(time)<Date.parse(a.expiresAt))
    return matched.length===1?matched[0].correction:undefined
  }
  let changed=false
  const sH=[...series.sH],sP=[...series.sP],sD=[...series.sD],windS=[...series.windS],windD=[...series.windD]
  for(let i=0;i<series.mt.length;i++){
    const h=series.sH[i],p=series.sP[i],d=series.sD[i]
    if(!validNumber(h)||h<0.35||!validNumber(p)||p<4||!angle(d))continue
    const cohort=args.spotId+':secondary_swell_wave:'+sector(d)+':'+periodBand(p)
    const hf=factor('height',cohort,series.mt[i]),pf=factor('period',cohort,series.mt[i]),df=factor('wave_direction',cohort,series.mt[i])
    if(hf!==undefined&&hf!==1){sH[i]=h*hf;changed=true}
    if(pf!==undefined&&pf!==1){sP[i]=p*pf;changed=true}
    if(df!==undefined&&df!==0){sD[i]=(d+df+360)%360;changed=true}
  }
  for(let i=0;i<series.wt.length;i++){
    const s=series.windS[i],d=series.windD[i]
    if(!validNumber(s)||s<0||!angle(d))continue
    const cohort=args.spotId+':wind:'+sector(d)+':'+(s<5?'light':s<10?'moderate':'strong')
    const sf=factor('wind_speed',cohort,series.wt[i]),df=factor('wind_direction',cohort,series.wt[i])
    if(sf!==undefined&&sf!==0){windS[i]=Math.max(0,s+sf);changed=true}
    if(s>=2&&df!==undefined&&df!==0){windD[i]=(d+df+360)%360;changed=true}
  }
  return changed?{...series,sH,sP,sD,windS,windD}:series
}
