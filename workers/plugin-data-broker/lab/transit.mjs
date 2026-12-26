// Trusted lab contracts only. No user-supplied endpoints or credentials.
const str=(key,nullable=false)=>({type:'string',path:[key],nullable,maxLength:180})
const obj=(key,fields)=>({type:'object',path:key?[key]:[],fields})
const list=(key,limit,fields)=>({type:'array',path:[key],min:1,limit,items:obj(null,fields)})
const stop={type:'digits',minLength:1,maxLength:10}
const line={
  name:str('name'),towards:str('towards'),platform:str('platform',true),
  barrierFree:{type:'boolean',path:['barrierFree'],nullable:true},
  departures:obj('departures',{departure:list('departure',4,{
    departureTime:obj('departureTime',{timePlanned:str('timePlanned'),timeReal:str('timeReal',true)})
  })})
}
export const vienna={
  recipeId:'bnussbau-trmnl-vienna-metro-departures',sourceRevision:'4ade54dc7b913e1b064550a6a35cab144dd309d0',
  policyRevision:1,ttlSeconds:300,staleSeconds:0,params:{wl_station:stop},
  sources:[{as:null,host:'www.wienerlinien.at',path:['ogd_realtime','monitor'],query:{stopId:{param:'wl_station'}},
    projection:obj(null,{data:obj('data',{monitors:list('monitors',1,{
      locationStop:obj('locationStop',{properties:obj('properties',{title:str('title')})}),
      lines:list('lines',1,line)
    })})})}]
}
export const berlin={
  recipeId:'danmunoz-trmnl-bvg-transit',sourceRevision:'c7693459dd471f684ecc532cbd87d20736f2787b',
  policyRevision:1,ttlSeconds:300,staleSeconds:0,params:{stopId:stop},
  sources:[{as:null,host:'v6.bvg.transport.rest',path:['stops',{param:'stopId'},'departures'],
    query:{duration:'60',results:'25',remarks:'false',pretty:'false'},
    projection:obj(null,{departures:list('departures',25,{
      line:obj('line',{productName:str('productName'),name:str('name')}),
      stop:obj('stop',{name:str('name')}),plannedWhen:str('plannedWhen'),direction:str('direction',true),
      platform:str('platform',true),delay:{type:'number',path:['delay'],nullable:true},
      cancelled:{type:'boolean',path:['cancelled'],nullable:true}
    })})}]
}

// Match the source's choice of real time over scheduled time. Keep the
// assertion independent of the host's time zone and the Liquid date filter.
export function viennaExpected(data){
  const monitor=data.data.monitors[0], first=monitor.lines[0]
  const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Vienna'})
  return [monitor.locationStop.properties.title,first.towards,first.name,
    ...first.departures.departure.map(({departureTime:t})=>clock.format(new Date(t.timeReal??t.timePlanned)))]
}
