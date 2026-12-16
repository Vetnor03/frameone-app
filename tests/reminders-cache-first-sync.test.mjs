import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const home = readFileSync(new URL('../app/HomePageClient.tsx', import.meta.url), 'utf8')
const start = home.indexOf('function RemindersModuleSettingsTab(')
const end = home.indexOf('function triggerCalendarAnimation', start)
const loader = home.slice(start, end)

test('Reminders publishes the saved database feed before starting any upstream sync', () => {
  assert.ok(start >= 0 && end > start)
  const read = loader.indexOf(".from('integration_items')")
  const publish = loader.indexOf('setReminders(nextReminders)')
  const snapshot = loader.indexOf('writeTabSnapshot(')
  const sync = loader.indexOf('Promise.allSettled(providersToSync.map')
  assert.ok(read >= 0 && publish > read && snapshot > publish && sync > snapshot)
  // Picker source discovery runs in its own effect; it cannot block this loader.
  const loadStart = loader.indexOf('async function loadReminders(')
  assert.ok(loadStart >= 0 && read > loadStart)
  assert.doesNotMatch(loader.slice(loadStart, snapshot), /await fetch\(/)
  assert.doesNotMatch(loader.slice(loadStart, snapshot), /\/api\/device\/reminder-sources/)
  assert.match(loader, /if \(isActive && !skipProviderSync\)/)
  for (const source of ['teams', 'google-calendar', 'familywall', 'calendar-link', 'todoist', 'microsoft-todo', 'google-tasks', 'bonnetid']) {
    assert.ok(loader.includes("{ source: '" + source + "', endpoint:"))
  }
})

test('background sync is coalesced and refreshes without loading or recursive provider requests', () => {
  assert.match(loader, /if \(!sync \|\| sync.key !== key\)/)
  assert.match(loader, /session.user.id !== sessionUserId/)
  assert.match(loader, /void sync.promise.then\(refreshed =>/)
  assert.match(loader, /refreshed && generation === requestGenerationRef.current/)
  assert.match(loader, /void loadReminders\(\{ silent: true \}, true\)/)
  assert.match(loader, /return \(\) => \{ requestGenerationRef.current \+= 1; providerSyncRef.current = null \}/)
})
