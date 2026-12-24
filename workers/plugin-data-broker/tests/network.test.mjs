import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {Readable} from 'node:stream'
import {isPublicIPv4,resolvePublicAddress,fetchPublicJson} from '../lib/network.mjs'
const publicDNS=async()=>[{address:'93.184.216.34',family:4}]
const url=new URL('https://api.example.org/path?q=test')
function fake({status=200,headers={'content-type':'application/json'},body=['{"ok":true}'],check=()=>{}}={}){
  return (target,options,callback)=>{
    check(target,options)
    const req=new EventEmitter()
    req.end=()=>{
      const res=Readable.from(body.map(v=>Buffer.from(v)))
      res.statusCode=status;res.headers=headers
      queueMicrotask(()=>callback(res))
    }
    return req
  }
}
test('private, metadata, loopback, reserved and IPv6 addresses fail closed',async()=>{
  for(const address of ['0.0.0.0','10.1.2.3','100.64.0.1','127.0.0.1','169.254.169.254','172.16.0.1','192.168.0.1','192.0.2.1','198.18.0.1','198.51.100.2','203.0.113.3','224.0.0.1','240.0.0.1','::1','::ffff:127.0.0.1'])assert.equal(isPublicIPv4(address),false,address)
  assert.equal(isPublicIPv4('93.184.216.34'),true)
  await assert.rejects(resolvePublicAddress('api.example.org',{resolve:async()=>[{address:'93.184.216.34',family:4},{address:'10.0.0.1',family:4}]}),/private_destination/)
  await assert.rejects(resolvePublicAddress('api.example.org',{resolve:async()=>[{address:'::1',family:6}]}),/private_destination/)
  const controller=new AbortController()
  const pending=resolvePublicAddress('api.example.org',{resolve:()=>new Promise(()=>{}),signal:controller.signal})
  controller.abort()
  await assert.rejects(pending,/provider_timeout/)
})
test('DNS pin avoids rebinding while preserving TLS hostname, no credentials or proxies',async()=>{
  let resolved=0
  const result=await fetchPublicJson(url,{resolve:async()=>{resolved++;return publicDNS()},request:fake({check:(target,opts)=>{
    assert.equal(target.href,url.href);assert.equal(opts.servername,'api.example.org')
    assert.equal(opts.rejectUnauthorized,true);assert.equal(opts.agent,false);assert.equal(opts.method,'GET')
    assert.equal(opts.headers.Authorization,undefined)
    opts.lookup('api.example.org',{},(err,address,family)=>{assert.equal(err,null);assert.equal(address,'93.184.216.34');assert.equal(family,4)})
    opts.lookup('api.example.org',{all:true},(err,rows)=>{assert.equal(err,null);assert.deepEqual(rows,[{address:'93.184.216.34',family:4}])})
  }})})
  assert.equal(resolved,1);assert.deepEqual(result,{ok:true})
})
test('redirects are not followed, invalid JSON, compressed payloads and all size bounds fail closed',async()=>{
  for(const [options,code] of [
    [{status:302,headers:{location:'http://169.254.169.254/latest'}},'provider_http'],
    [{headers:{'content-type':'text/html'}},'provider_content_type'],
    [{headers:{'content-type':'application/json','content-encoding':'gzip'}},'provider_content_type'],
    [{headers:{'content-type':'application/json','content-length':'9999999'}},'provider_response_limit'],
    [{body:['x'.repeat(600000)]},'provider_response_limit'],
    [{body:['not json']},'provider_json'],
  ])await assert.rejects(fetchPublicJson(url,{resolve:publicDNS,request:fake(options)}),e=>e.code===code&&!e.transient)
  await assert.rejects(fetchPublicJson(url,{resolve:publicDNS,request:fake({status:429})}),e=>e.code==='provider_http'&&e.transient)
  await assert.rejects(fetchPublicJson(new URL('http://api.example.org'),{resolve:publicDNS,request:fake()}),/invalid_destination/)
  await assert.rejects(fetchPublicJson(new URL('https://user:pass@api.example.org'),{resolve:publicDNS,request:fake()}),/invalid_destination/)
})
