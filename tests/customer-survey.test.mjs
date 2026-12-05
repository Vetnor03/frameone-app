import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('survey checks eligibility before starting and never emails a code',()=>{
 const ui=read('app/survey/CustomerSurvey.tsx'),api=read('app/api/customer-survey/route.ts')
 assert.match(ui,/request\('start'\)/)
 assert.match(ui,/setTicket\(data.ticket\);go\(0\)/)
 assert.match(api,/select\('completed_at'\)\.eq\('email',email\)/)
 assert.match(api,/if\(data.completed_at\)return response\(\{ok:true,alreadyCompleted:true\}\)/)
 assert.doesNotMatch(api,/randomInt|issue_code/)
})
test('survey completion is ticket-bound and conditional on no existing completion',()=>{
 const api=read('app/api/customer-survey/route.ts')
 assert.match(api,/timingSafeEqual/)
 assert.match(api,/customer-survey-session-v2:'\+email/)
 assert.match(api,/\.eq\('email',email\)\.is\('completed_at',null\)/)
 assert.match(api,/complimentary_passepartout_earned_at:now/)
})

test('survey adapts to visual viewport and keeps navigation outside overflow content',()=>{
 const ui=read('app/survey/CustomerSurvey.tsx')
 assert.match(ui,/window\.visualViewport/)
 assert.match(ui,/--survey-viewport-height/)
 assert.match(ui,/min-h-full[^"\n]*flex-col/)
 assert.match(ui,/ref=\{contentRef\}[^\n]*overflow-y-auto/)
 assert.match(ui,/<footer className="shrink-0/)
 assert.ok(ui.indexOf('<footer')>ui.indexOf('ref={contentRef}'))
 assert.match(ui,/lg:grid-cols-2/)
})

test('survey removes old choices and shows optional other fields',()=>{
 const ui=read('app/survey/CustomerSurvey.tsx'),model=read('app/lib/customerSurvey.ts')
 assert.doesNotMatch(model,/Som en del av interiøret|Alternative bordstøtter/)
 assert.match(ui,/items\.map\(v=><Fragment key=\{v\}><label[^\n]*<\/label>\{key==='uses'&&v==='Annet'&&a\.uses\.includes\('Annet'\)&&otherField\('usesOther'\)\}[^\n]*<\/Fragment>/)
 assert.match(ui,/items\.map\(v=><Fragment key=\{v\}><label[^\n]*<\/label>\{key==='room'&&v==='Annet'&&a\.room==='Annet'&&otherField\('roomOther'\)\}<\/Fragment>/)
 assert.doesNotMatch(ui,/step===[01]&&q[^\n]*otherField/)
 assert.match(ui,/const otherField=[^\n]*pl-3/)
 assert.match(ui,/Spesifiser gjerne \(valgfritt\)/)
})
test('survey persists and validates optional other text',async()=>{
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurvey.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}
 runInNewContext(outputText,{exports,require:()=>({INTEGRATION_CATALOGUE:[]})})
 const {initialAnswers}=exports
 const validateAnswers=raw=>exports.validateAnswers(raw,0)
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',goodValuePrice:'2000',stretchPrice:'3000',tooExpensivePrice:'4000',priceIntents:['Usikker']}
 assert.ok(validateAnswers(base))
 const other={...base,uses:['Annet'],room:'Annet',usesOther:'  Matplan  ',roomOther:'  Hytte  '}
 assert.equal(validateAnswers(other).usesOther,'Matplan')
 assert.equal(validateAnswers(other).roomOther,'Hytte')
 assert.ok(validateAnswers({...other,usesOther:'',roomOther:''}))
 assert.equal(validateAnswers({...base,usesOther:'ignored',roomOther:'ignored'}).usesOther,'')
 assert.equal(validateAnswers({...base,usesOther:'ignored',roomOther:'ignored'}).roomOther,'')
 assert.equal(validateAnswers({...other,usesOther:'x'.repeat(201)}),null)
 assert.equal(validateAnswers({...other,roomOther:42}),null)
 assert.equal(validateAnswers({...base,uses:['Som en del av interiøret']}),null)
 assert.equal(validateAnswers({...base,accessories:['Alternative bordstøtter']}),null)
 const older={...base}
 delete older.usesOther
 delete older.roomOther
 assert.ok(validateAnswers(older))
})

test('Connect follow-ups are optional even with selected apps',async()=>{
 const ui=read('app/survey/CustomerSurvey.tsx')
 assert.match(ui,/Hvilken er viktigst\? \(valgfritt\)/)
 assert.match(ui,/Savner du en app\? \(valgfritt\)/)
 assert.match(ui,/<option value="">Ingen valgt<\/option>/)
 assert.doesNotMatch(ui,/const canNext=[^\n]*step===3/)
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurvey.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}
 runInNewContext(outputText,{exports,require:()=>({INTEGRATION_CATALOGUE:[]})})
 const {initialAnswers}=exports
 const validateAnswers=raw=>exports.validateAnswers(raw,0)
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',goodValuePrice:'2000',stretchPrice:'3000',tooExpensivePrice:'4000',priceIntents:['Usikker']}
 for(const apps of [[],['homey'],['homey','apple-calendar']]){
  const result=validateAnswers({...base,apps})
  assert.ok(result)
  assert.equal(result.priority,'')
  assert.equal(result.missingApp,'')
 }
 assert.equal(validateAnswers({...base,apps:['homey'],priority:'homey',missingApp:'  Spond  '}).missingApp,'Spond')
 assert.equal(validateAnswers({...base,apps:['homey'],priority:'apple-calendar'}),null)
 assert.equal(validateAnswers({...base,priority:'homey'}),null)
 assert.equal(validateAnswers({...base,missingApp:'x'.repeat(201)}),null)
})

test('survey has no shop navigation but keeps previous-question button',()=>{
 const ui=read('app/survey/CustomerSurvey.tsx')
 assert.doesNotMatch(ui,/href\s*=|\/shop|Tilbake til RE:MIND/)
 assert.match(ui,/<span className="text-xl font-semibold tracking-\[\.16em\]">RE:MIND<\/span>/)
 assert.match(ui,/onClick=\{\(\)=>go\(step-1\)\}>Tilbake<\/button>/)
})

test('adaptive pricing and value research share a reproducible server-side path',async()=>{
 const ui=read('app/survey/CustomerSurvey.tsx'),api=read('app/api/customer-survey/route.ts')
 assert.match(ui,/step===6&&q\('Hva synes du RE:MIND er verdt/)
 assert.match(ui,/step===7&&q\('Kunne du tenke deg å kjøpe RE:MIND/)
 assert.match(ui,/step===8&&q\('Hva kunne gjort RE:MIND verdt/)
 assert.match(api,/customer-survey-price-v3:'\+email/)
 assert.match(api,/validateAnswers\(body.answers,pricingSeed\)/)
 assert.match(ui,/setPricingSeed\(data.pricingSeed\)/)
 assert.match(ui,/\{step!==7&&step!==8&&<button[^\n]*>Tilbake<\/button>\}/)
 assert.match(ui,/step===6\?requiredPrices\(a\)&&orderedPrices\(a\)/)
 assert.match(ui,/inputMode="numeric" pattern="\[0-9\]\*" required/)
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurvey.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}
 runInNewContext(outputText,{exports,require:()=>({INTEGRATION_CATALOGUE:[]})})
 const {initialAnswers,validateAnswers,surveyPrices,startingPrice,pricingPath,valuePrice}=exports
 assert.equal(Array.from(surveyPrices).join(','),'4990,5990,6990,7990')
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',goodValuePrice:'2000',stretchPrice:'3000',tooExpensivePrice:'4000'}
 assert.equal(startingPrice(base,5),4990)
 assert.equal(startingPrice({...base,stretchPrice:'7000'},5),6990)
 assert.equal(startingPrice(base,3),7990)
 for(let seed=0;seed<12;seed++){
  for(const intent of ['Svært sannsynlig','Ganske sannsynlig','Usikker','Lite sannsynlig','Helt uaktuelt']){
   const answers=[]
   let path=pricingPath(base,seed,answers)
   while(path.next!==null){answers.push(intent);path=pricingPath(base,seed,answers);assert.ok(answers.length<=3)}
   const result=validateAnswers({...base,priceIntents:answers,assignedPrice:1},seed)
   assert.ok(result);assert.equal(result.version,3);assert.equal(result.goodValuePrice,2000)
   assert.equal(result.pricingArm,seed<4?'random-control':'adaptive')
   assert.equal(new Set(result.priceTrials.map(t=>t.price)).size,answers.length)
   assert.ok(result.priceTrials.every(t=>surveyPrices.includes(t.price)))
   assert.equal(result.valuePrice,valuePrice(path.trials))
   assert.equal(validateAnswers({...base,priceIntents:[...answers,intent]},seed),null)
  }
 }
 const a={...base,priceIntents:['Helt uaktuelt']}
 assert.equal(validateAnswers(a,0).valuePrice,4990)
 for(const key of ['goodValuePrice','stretchPrice','tooExpensivePrice']){
  assert.equal(validateAnswers({...a,[key]:''},0),null)
  const omitted={...a};delete omitted[key];assert.equal(validateAnswers(omitted,0),null)
 }
 assert.ok(validateAnswers({...a,goodValuePrice:'0'},0))
 for(const invalid of ['-1','3.5','100001','abc',100])assert.equal(validateAnswers({...a,stretchPrice:invalid},0),null)
 assert.equal(validateAnswers({...a,goodValuePrice:'6000'},0),null)
 assert.equal(validateAnswers(a,12),null)
 assert.equal(validateAnswers({...a,priceIntents:[]},0),null)
 assert.equal(validateAnswers({...a,priceIntents:['Svært sannsynlig']},0),null)
 assert.equal(validateAnswers({...a,valueAdds:['Lengre batteritid']},0),null)
 assert.equal(validateAnswers({...a,valueAdds:['Lengre batteritid'],valueIntent:'Ganske sannsynlig'},0).valueIntent,'Ganske sannsynlig')
 assert.equal(validateAnswers({...a,valueAdds:['Annet'],valueOther:'  Bedre kontrast  ',valueIntent:'Usikker'},0).valueOther,'Bedre kontrast')
 assert.equal(validateAnswers({...a,valueAdds:['Vet ikke','Lengre batteritid']},0),null)
 assert.equal(validateAnswers({...a,valueAdds:['Vet ikke'],valueIntent:'Usikker'},0),null)
 assert.ok(validateAnswers({...a,valueAdds:['Vet ikke']},0))
 assert.equal(validateAnswers({...a,primaryUse:'Smart hjem'},0),null)
 assert.equal(validateAnswers({...a,uses:['Smart hjem'],primaryUse:'Smart hjem',frequency:'Daglig'},0).frequency,'Daglig')
 assert.equal(validateAnswers({...a,barriers:['Annet'],barrierOther:'  Frakt  '},0).barrierOther,'Frakt')
 const mixed=pricingPath(base,1,['Svært sannsynlig','Lite sannsynlig'])
 assert.equal(mixed.next,null);assert.equal(valuePrice(mixed.trials),6990)
})

test('survey receipt is only sent after a newly recorded completion',()=>{
 const api=read('app/api/customer-survey/route.ts')
 const start=api.slice(api.indexOf("if(body.action==='start')"),api.indexOf("if(body.action==='complete')"))
 assert.doesNotMatch(start,/sendCustomerSurveyConfirmation/)
 assert.match(api,/if\(error\)return response\(\{error:'Kunne ikke lagre\. Prøv igjen\.'\},503\)\s*if\(data\)\{[\s\S]*?await sendCustomerSurveyConfirmation\(data.email\)\s*await sendSurveyAdminNotification\(db,data.email,answers\)\s*return response\(\{ok:true,confirmationEmailSent\}\)/)
 assert.equal((api.match(/await sendCustomerSurveyConfirmation\(/g)||[]).length,1)
 assert.match(api,/if\(existing.data\?\.completed_at\)return response\(\{ok:true,alreadyCompleted:true\}\)/)
})
test('survey receipt confirms reward and handles provider failure',async()=>{
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurveyEmail.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}, sent=[], env={RESEND_API_KEY:'mock'}
 let mode='success'
 class Resend {
  emails={send:async payload=>{
   sent.push(payload)
   if(mode==='throw')throw Error('provider unavailable')
   return mode==='error'?{error:{message:'failed'}}:{data:{id:'mock-id'}}
  }}
 }
 runInNewContext(outputText,{exports,process:{env},console:{error:()=>{}},require:id=>id==='resend'?{Resend}:{CONTACT_EMAIL:'reply@example.test'}})
 const send=exports.sendCustomerSurveyConfirmation
 assert.equal(await send('customer@example.test'),true)
 assert.equal(sent[0].to[0],'customer@example.test')
 assert.equal(sent[0].replyTo,'reply@example.test')
 for(const content of [sent[0].text,sent[0].html]){
  assert.match(content,/et ekstra innlegg gratis ved ditt første kjøp/)
  assert.match(content,/ingen kjøpsplikt/i)
 }
 mode='error'
 assert.equal(await send('customer@example.test'),false)
 mode='throw'
 assert.equal(await send('customer@example.test'),false)
 delete env.RESEND_API_KEY
 assert.equal(await send('customer@example.test'),false)
 assert.equal(sent.length,3)
})

test('survey reports receipt status without treating email failure as a failed submission',()=>{
 const ui=read('app/survey/CustomerSurvey.tsx')
 assert.match(ui,/setConfirmationEmailSent\(typeof data.confirmationEmailSent==='boolean'\?data.confirmationEmailSent:null\)/)
 assert.match(ui,/confirmationEmailSent===false&&/)
 assert.match(ui,/svarene og fordelen din er registrert/)
})

test('admin recap separates price estimates, actual trials and independent controls',async()=>{
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurveyAdminEmail.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}, sent=[]
 class Resend {emails={send:async payload=>{sent.push(payload);return {data:{id:'test'}}}}}
 const prices=[4990,5990,6990,7990],likely=v=>['Svært sannsynlig','Ganske sannsynlig'].includes(v)
 runInNewContext(outputText,{exports,process:{env:{RESEND_API_KEY:'mock'}},console:{error:()=>{}},require:id=>id==='resend'?{Resend}:id.endsWith('/catalog')?{INTEGRATION_CATALOGUE:[]}:id.endsWith('/contactEmail')?{SURVEY_ADMIN_EMAIL:'vetlecn@live.no'}:{futureApps:[],likely,surveyPrices:prices,valueOptions:['Lengre batteritid']}})
 const latest={version:3,goodValuePrice:4000,stretchPrice:6000,tooExpensivePrice:8000,priceTrials:[{price:5990,intent:'Ganske sannsynlig'},{price:6990,intent:'Usikker'}],pricingArm:'random-control',valuePrice:6990,valueBaselineIntent:'Usikker',valueIntent:'Svært sannsynlig',valueAdds:['Lengre batteritid']}
 const second={version:3,goodValuePrice:2000,stretchPrice:4000,tooExpensivePrice:6000,priceTrials:[{price:5990,intent:'Helt uaktuelt'}],pricingArm:'adaptive'}
 const rows=[{answers:latest},{answers:second},{answers:{version:2,goodValuePrice:99000}}]
 const recap=exports.buildSurveyAdminRecap(latest,rows)
 const normalized=recap.text.replace(/\s/g,' ')
 assert.match(normalized,/Fullførte kundesvar: 3 · sammenlignbar prisversjon: 2/)
 assert.match(normalized,/Dyr, men vurderes: 5 000 kr i snitt · median 5 000 kr \(n=2\)/)
 assert.match(normalized,/5 990 kr: 1\/2 positive · uavhengig førstepris: 1\/1/)
 assert.match(normalized,/Merverdi: 1\/1/)
 assert.match(normalized,/Lengre batteritid/)
 assert.match(exports.buildSurveyAdminRecap(latest,null).text,/Kunne ikke hente fullstendig statistikk/)
 let queryCount=0
 const db={from:()=>({select:()=>({not:()=>({neq:async(key,value)=>{queryCount++;assert.equal(key,'email');assert.equal(value,exports.SURVEY_ADMIN_EMAIL);return {data:rows,error:null,count:rows.length}}})})})}
 await exports.sendSurveyAdminNotification(db,'vetlecn@live.no',latest)
 assert.equal(queryCount,0)
 assert.equal(sent.length,0)
 await exports.sendSurveyAdminNotification(db,'customer@example.test',latest)
 assert.equal(queryCount,1)
 assert.equal(sent[0].to[0],'vetlecn@live.no')
 assert.doesNotMatch(sent[0].text,/customer@example.test/)
 const broken={from:()=>{throw Error('database unavailable')}}
 await exports.sendSurveyAdminNotification(broken,'customer@example.test',latest)
 assert.equal(sent.length,1)
})
