// Lab-only mapping derived from the pinned MIT candidate's documented
// public API contract. Independent source/asset/data review + rendering still
// required. No template, origin code, provider secrets or arbitrary URLs.
export const noaaLab={
  recipeId:'jbarreiros-trmnl-noaa-tides',
  sourceRevision:'d3f2a3ee69ceda7743ac2a6e039512aee57e5c75',
  policyRevision:1,
  ttlSeconds:3600,
  staleSeconds:21600,
  params:{
    station_id:{type:'digits',minLength:7,maxLength:7},
    datum:{type:'enum',values:['MLLW','MLW','MSL','MHW','MHHW'],default:'MLLW'},
    units:{type:'enum',values:['english','metric'],default:'english'},
  },
  sources:[
    {
      as:'IDX_0',host:'api.tidesandcurrents.noaa.gov',path:['api','prod','datagetter'],
      query:{begin_date:{dateOffsetDays:-1},range:'192',interval:'hilo',station:{param:'station_id'},product:'predictions',
        datum:{param:'datum'},time_zone:'gmt',units:{param:'units'},format:'json',application:'RE-MIND-Plugin-Lab'},
      projection:{type:'object',fields:{predictions:{type:'array',path:['predictions'],limit:80,min:1,items:{type:'object',fields:{
        t:{type:'string',path:['t'],maxLength:32},v:{type:'string',path:['v'],maxLength:16},type:{type:'string',path:['type'],maxLength:2},
      }}}}},
    },
    {
      as:'IDX_1',host:'api.tidesandcurrents.noaa.gov',path:['mdapi','prod','webapi','stations',{param:'station_id',suffix:'.json'}],
      query:{},
      projection:{type:'object',fields:{stations:{type:'array',path:['stations'],limit:1,min:1,items:{type:'object',fields:{
        id:{type:'string',path:['id'],maxLength:12},name:{type:'string',path:['name'],maxLength:160},state:{type:'string',path:['state'],maxLength:32},
      }}}}},
    },
  ],
}
