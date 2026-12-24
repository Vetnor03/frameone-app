// Public IPv4 HTTPS only. DNS is checked and pinned to that connection;
// redirects, credentials, proxies, nonstandard ports and compression are
// forbidden. Deployment must independently enforce approved-host egress.
import https from 'node:https'
import { lookup } from 'node:dns/promises'
import { BlockList, isIPv4 } from 'node:net'
import { BrokerRejection, reject } from './policy.mjs'
const denied=new BlockList()
for(const [network,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],
  ['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],
  ['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]])denied.addSubnet(network,bits,'ipv4')
export const isPublicIPv4=address=>typeof address==='string'&&isIPv4(address)&&!denied.check(address,'ipv4')
const MAX_RESPONSE_BYTES=512*1024
const TOTAL_TIMEOUT_MS=8000
function remaining(signal){if(signal.aborted)reject('provider_timeout',true)}
function withAbort(promise,signal){
  return new Promise((resolve,rejectPromise)=>{
    if(signal.aborted){rejectPromise(new BrokerRejection('provider_timeout',true));return}
    const abort=()=>rejectPromise(new BrokerRejection('provider_timeout',true))
    signal.addEventListener('abort',abort,{once:true})
    promise.then(resolve,rejectPromise).finally(()=>signal.removeEventListener('abort',abort))
  })
}
export async function resolvePublicAddress(host,{resolve=lookup,signal=AbortSignal.timeout(TOTAL_TIMEOUT_MS)}={}){
  remaining(signal)
  let rows
  try{rows=await withAbort(Promise.resolve(resolve(host,{family:4,all:true,verbatim:true})),signal)}
  catch(error){if(error instanceof BrokerRejection)throw error;reject('provider_dns',true)}
  if(!Array.isArray(rows)||rows.length<1||rows.length>16)reject('provider_dns',true)
  if(rows.some(row=>row?.family!==4||!isPublicIPv4(row.address)))reject('private_destination')
  return rows[0].address
}
export async function fetchPublicJson(url,{resolve=lookup,request=https.request}={}){
  if(!(url instanceof URL)||url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.href.length>2048)reject('invalid_destination')
  const signal=AbortSignal.timeout(TOTAL_TIMEOUT_MS)
  const address=await resolvePublicAddress(url.hostname,{resolve,signal})
  remaining(signal)
  return new Promise((resolveBody,rejectBody)=>{
    // The OS-level resolver is never used again by TLS. SNI and certificate
    // verification still use the reviewed original hostname, not the IP.
    const req=request(url,{
      method:'GET',agent:false,family:4,servername:url.hostname,signal,rejectUnauthorized:true,
      lookup:(_host,options,callback)=>options?.all?callback(null,[{address,family:4}]):callback(null,address,4),
      headers:{Accept:'application/json','Accept-Encoding':'identity','User-Agent':'RE-MIND-Plugin-Lab/0.1'},
    },res=>{
      const fail=(code,transient=false)=>{rejectBody(new BrokerRejection(code,transient));res.destroy()}
      if(res.statusCode!==200){fail('provider_http',res.statusCode===429||(res.statusCode>=500&&res.statusCode<=599));return}
      const ctype=res.headers['content-type'],enc=res.headers['content-encoding']
      if(typeof ctype!=='string'||!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(ctype)||(enc!==undefined&&enc!=='identity')){fail('provider_content_type');return}
      const length=res.headers['content-length']
      if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_RESPONSE_BYTES)){fail('provider_response_limit');return}
      const chunks=[];let size=0
      res.on('data',chunk=>{size+=chunk.length;if(size>MAX_RESPONSE_BYTES){fail('provider_response_limit');return}chunks.push(chunk)})
      res.on('error',()=>rejectBody(new BrokerRejection('provider_network',true)))
      res.on('aborted',()=>rejectBody(new BrokerRejection('provider_network',true)))
      res.on('end',()=>{
        try{resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')))}
        catch{rejectBody(new BrokerRejection('provider_json'))}
      })
    })
    req.on('error',()=>rejectBody(new BrokerRejection(signal.aborted?'provider_timeout':'provider_network',true)))
    req.end()
  })
}
