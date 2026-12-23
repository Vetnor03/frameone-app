import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const home = readFileSync(new URL('../app/HomePageClient.tsx', import.meta.url), 'utf8')
const countdown = home.slice(home.indexOf('function CountdownModuleSettingsTab('), home.indexOf('function CountdownDraftSheet('))

test('Countdown fits the visible mobile viewport while browser controls are open', () => {
  assert.ok(home.includes("activeTab === 'countdown' ? 'h-full max-h-[100dvh]' : 'h-screen'"))
  assert.match(countdown, /h-full flex flex-col min-h-0">\s*\{showingSaved/)
})

test('New Event stays outside the scrolling list without a hidden status spacer', () => {
  assert.match(countdown, /ref=\{listRef\} className="h-full overflow-y-auto[^]*?\n          \)\}\s*<div className="mt-auto shrink-0[^]*?max-w-full h-\[56px\] shrink-0[^]*?\{t.newEvent\}/)
  assert.doesNotMatch(countdown, /Updated just now/)
})
