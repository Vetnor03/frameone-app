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
 assert.doesNotMatch(api,/Resend|randomInt|issue_code/)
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
 assert.match(ui,/items\.map\(v=><Fragment key=\{v\}><label[^\n]*<\/label>\{key==='uses'&&v==='Annet'&&a\.uses\.includes\('Annet'\)&&otherField\('usesOther'\)\}<\/Fragment>/)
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
 const validateAnswers=raw=>exports.validateAnswers(raw,5990)
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',purchaseIntent:'Usikker'}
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
 const validateAnswers=raw=>exports.validateAnswers(raw,5990)
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',purchaseIntent:'Usikker'}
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

 test('pricing v2 has three unanchored fields followed by a single server-assigned price',async()=>{
 const ui=read('app/survey/CustomerSurvey.tsx'),api=read('app/api/customer-survey/route.ts')
 assert.match(ui,/step===6&&q\('Hva synes du RE:MIND er verdt/)
 assert.match(ui,/step===7&&q\('Kunne du tenke deg å kjøpe RE:MIND/)
 assert.doesNotMatch(ui,/purchase5990|followupPrice|5 999 kr/)
 assert.match(api,/customer-survey-price-v2:'\+email/)
 assert.match(api,/validateAnswers\(body.answers,assignedPrice\)/)
 assert.match(ui,/setAssignedPrice\(data.assignedPrice\)/)
 assert.match(ui,/step===7&&priceRevealed/)
 const ts=(await import('typescript')).default
 const {runInNewContext}=await import('node:vm')
 const {outputText}=ts.transpileModule(read('app/lib/customerSurvey.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
 const exports={}
 runInNewContext(outputText,{exports,require:()=>({INTEGRATION_CATALOGUE:[]})})
 const {initialAnswers,validateAnswers,surveyPrices}=exports
 assert.equal(Array.from(surveyPrices).join(','),'4990,5990,6990')
 const base={...initialAnswers,room:'Kjøkken',mount:'På veggen',customization:'Ja',purchaseIntent:'Usikker',goodValuePrice:'2000',stretchPrice:'3000',tooExpensivePrice:'4000'}
 for(const price of surveyPrices){const result=validateAnswers({...base,assignedPrice:1},price);assert.equal(result.version,2);assert.equal(result.assignedPrice,price);assert.equal(result.goodValuePrice,2000);assert.equal(result.stretchPrice,3000);assert.equal(result.tooExpensivePrice,4000);assert.equal(result.purchaseIntent,'Usikker')}
 assert.equal(validateAnswers({...base,goodValuePrice:''},4990).goodValuePrice,null)
 for(const invalid of ['-1','3.5','100001','abc',100])assert.equal(validateAnswers({...base,stretchPrice:invalid},4990),null)
 assert.equal(validateAnswers(base,1234),null)
 assert.equal(validateAnswers({...base,purchaseIntent:''},4990),null)
 })
