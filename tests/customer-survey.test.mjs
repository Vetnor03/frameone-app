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
