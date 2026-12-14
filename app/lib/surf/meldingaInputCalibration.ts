// Reference-agreement diagnostics only. Never approved for production use here.
import { osloDate } from './meldingaReference'
import { signedDirectionDelta, PARTITION_NAMES } from './meldingaComponents'
type Row = Record<string,unknown>
type Sample = {day:string;hour:string;cohort:string;native:number;reference:number}
type Metric = 'height'|'period'|'wave_direction'|'wind_speed'|'wind_direction'
type MetricSample = Sample & {metric:Metric}
const policy = {
  height:{kind:'ratio',min:Math.log(0.85),max:Math.log(1.15)},
  period:{kind:'ratio',min:Math.log(0.9),max:Math.log(1.1)},
  wave_direction:{kind:'angle',min:-10,max:10},
  wind_speed:{kind:'delta',min:-1,max:1},
  wind_direction:{kind:'angle',min:-10,max:10},
} as const
function obj(v:unknown):Row {return v!==null && typeof v==='object' && !Array.isArray(v) ? v as Row : {}}
function num(v:unknown):number|null {return typeof v==='number' && Number.isFinite(v)?v:null}
function angle(v:unknown):number|null {const n=num(v);return n!==null&&n>=0&&n<=360?n%360:null}
function median(a:number[]):number {const s=[...a].sort((x,y)=>x-y);const mid=Math.floor(s.length/2);return s.length%2?s[mid]:(s[mid-1]+s[mid])/2}
function mean(a:number[]):number {return a.reduce((sum,n)=>sum+n,0)/a.length}
function groups<T>(rows:readonly T[],key:(r:T)=>string){const m=new Map<string,T[]>();for(const r of rows){const k=key(r);const v=m.get(k)??[];v.push(r);m.set(k,v)}return m}
function sector(deg:number){return String(Math.floor((deg+22.5)/45)%8)}
function periodBand(p:number){return p<7?'short':p<11?'medium':'long'}
function delta(metric:Metric,r:Sample){const k=policy[metric].kind;return k==='ratio'?Math.log(r.reference/r.native):k==='angle'?signedDirectionDelta(r.reference,r.native):r.reference-r.native}
function error(metric:Metric,r:Sample,c:number){const k=policy[metric].kind;return k==='angle'?Math.abs(signedDirectionDelta(r.reference,(r.native+c+360)%360)):Math.abs(delta(metric,r)-c)}
function dayMae(metric:Metric,days:Map<string,Sample[]>,c:number){return mean([...days.values()].map(rows=>mean(rows.map(r=>error(metric,r,c)))))}
export function collectInputSamples(snapshots:readonly unknown[], modelVersion:string, now:Date):MetricSample[]{
  if (!Number.isFinite(now.getTime())) return []
  // Use first successful diagnostic snapshot per exact valid hour; polling cannot
  // increase its statistical weight. Exclude incomplete current local day.
  const unique=new Map<string,{row:Row;comparison:Row;time:number;day:string}>()
  const today=osloDate(now)
  for(const input of snapshots){
    const row=obj(input),c=obj(row.comparison),hour=typeof c.valid_time==='string'?c.valid_time:''
    const time=Date.parse(String(row.fetched_at??'')),valid=Date.parse(hour)
    if(row.spot_id!=='bore'||row.model_version!==modelVersion||c.model_version!==modelVersion||
       c.diagnostic_version!=='partition-v1'||!['matched','reference_unrated'].includes(String(row.comparison_status))||
       c.native_marine_source!=='live'||c.native_weather_source!=='live'||
       !Number.isFinite(time)||!Number.isFinite(valid)||time>now.getTime()||Math.abs(time-valid)>3600000||
       typeof row.forecast_date!=='string'||row.forecast_date>=today||osloDate(new Date(valid))!==row.forecast_date)continue
    const key=new Date(valid).toISOString()
    const previous=unique.get(key)
    if(!previous||time<previous.time)unique.set(key,{row,comparison:c,time,day:row.forecast_date})
  }
  const out:MetricSample[]=[]
  for(const [hour,{comparison:c,day}] of unique){
    const inputs=obj(c.native_inputs),ref=obj(c.reference_row)
    const ns=num(inputs.wind_speed_ms),rs=num(ref.windSpeedMs),nd=angle(inputs.wind_direction_deg),rd=angle(ref.windDirectionFromDeg)
    const push=(metric:Metric,cohort:string,native:number,reference:number)=>out.push({day,hour,metric,cohort,native,reference})
    if(ns!==null&&rs!==null&&ns>=0&&rs>=0&&ns<=50&&rs<=50&&nd!==null){
      const cohort='bore:wind:'+sector(nd)+':'+(ns<5?'light':ns<10?'moderate':'strong')
      push('wind_speed',cohort,ns,rs)
      if(nd!==null&&rd!==null&&ns>=2&&rs>=2)push('wind_direction',cohort,nd,rd)
    }
    const d=obj(c.wave_partition_comparison)
    if(d.status!=='diagnostic_only')continue
    const p=obj(d.primary),s=obj(d.secondary),pm=obj(p.match),sm=obj(s.match)
    // Only primary reference match, and never if both reference partitions
    // independently picked the same native component.
    if(p.status!=='candidate'||(s.status==='candidate'&&pm.name===sm.name)||
       !PARTITION_NAMES.some(n=>n===pm.name))continue
    const n=obj(pm.native),r=obj(p.reference)
    const nh=num(n.heightM),rh=num(r.heightM),np=num(n.periodS),rp=num(r.periodS),na=angle(n.directionFromDeg),ra=angle(r.directionFromDeg)
    if(nh===null||rh===null||np===null||rp===null||na===null||ra===null||
       nh<0.35||rh<0.35||np<4||rp<4||nh>20||rh>20||np>30||rp>30||
       Math.abs(signedDirectionDelta(ra,na))>25||Math.abs(Math.log(rp/np))>Math.log(1.5)||Math.abs(Math.log(rh/nh))>Math.log(2.5))continue
    const cohort='bore:'+String(pm.name)+':'+sector(na)+':'+periodBand(np)
    push('height',cohort,nh,rh);push('period',cohort,np,rp);push('wave_direction',cohort,na,ra)
  }
  return out
}
export function fitInputCandidates(snapshots:readonly unknown[],modelVersion:string,now:Date){
  const samples=collectInputSamples(snapshots,modelVersion,now)
  const result=[...groups(samples,r=>r.metric+'|'+r.cohort).values()].map(rows=>{
    const {metric,cohort}=rows[0]
    // Whole, distinct days are the unit of evidence, not quarter-hour polls.
    // Require two distinct hours per eligible day; hold out the latest 3 days.
    const days=[...groups(rows,r=>r.day)].filter(([,r])=>new Set(r.map(x=>x.hour)).size>=2).sort(([a],[b])=>a.localeCompare(b))
    const training=new Map<string,Sample[]>(days.slice(0,-3))
    const validation=new Map<string,Sample[]>(days.slice(-3))
    const base={metric,cohort,trainingDays:training.size,validationDays:validation.size,uniqueHours:rows.length,approved:false as const}
    if(training.size<7||validation.size<3)return {...base,status:'insufficient_data' as const}
    const p=policy[metric]
    const fit=Math.max(p.min,Math.min(p.max,median([...training.values()].map(r=>median(r.map(x=>delta(metric,x)))))*training.size/(training.size+7)))
    const baselineMae=dayMae(metric,validation,0),candidateMae=dayMae(metric,validation,fit)
    // Improvement in reference agreement only; this is NOT measured surf accuracy.
    return {...base,status:baselineMae>0&&candidateMae<=baselineMae*0.95?'reference_agreement_improved' as const:'rejected' as const,
      correction:p.kind==='ratio'?Math.exp(fit):fit,unit:p.kind==='ratio'?'multiplier':p.kind==='angle'?'degrees':'m/s',
      errorUnit:p.kind==='ratio'?'absolute_log_ratio':p.kind==='angle'?'degrees':'m/s',
      baselineMae,candidateMae}
  })
  return {modelVersion,sourceSpot:'bore',generatedAt:now.toISOString(),uniqueHours:new Set(samples.map(r=>r.hour)).size,
    eligibleSamples:samples.length,approved:false as const,candidates:result}
}
