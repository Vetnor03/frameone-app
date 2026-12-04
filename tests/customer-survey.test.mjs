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
