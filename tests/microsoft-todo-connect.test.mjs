import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../app/lib/integrations/microsoft-todo/server.ts', import.meta.url), 'utf8')
const js = stripTypeScriptTypes(source.replace(/^import .*$/gm, '').replace(/^export /gm, ''))

function fixture({ profileFails = false, syncFails = false } = {}) {
  const saved = [], stages = [], warnings = []
  const connect = runInNewContext(js + '\nconnectMicrosoftTodoForUser', {
    console: { warn: (...args) => warnings.push(args) },
    fetchMicrosoftProfile: async () => {
      if (profileFails) throw new Error('private provider message')
      return { id: 'account', displayName: 'Example' }
    },
    fetchMicrosoftTodoListsAndTasks: async () => {
      if (syncFails) throw new Error('Graph unavailable')
      return []
    },
    integrationSyncDelta: () => ({ changed: [], obsoleteIds: [] }),
    encryptJson: () => 'encrypted',
    getSupabaseAdmin: () => ({
      from(table) {
        if (table === 'integration_items') return {
          select() { return this }, eq() { return this }, limit() { return { data: [] } }
        }
        assert.equal(table, 'user_integrations')
        return { upsert(row) { saved.push(row); return {} } }
      }
    })
  })
  return { run: scope => connect('user', { scope }, 'Europe/Oslo', s => stages.push(s)), saved, stages, warnings }
}

test('accepts Graph-qualified or short delegated task grants', async () => {
  for (const scope of ['Tasks.Read', 'User.Read https://graph.microsoft.com/Tasks.Read', 'Tasks.ReadWrite']) {
    const f = fixture()
    await f.run(scope)
    assert.equal(f.saved[0].external_account_id, 'account')
    assert.deepEqual(f.stages, ['permission', 'initial_sync', 'save_connection'])
  }
})

test('rejects unrelated resources and partial matches before syncing', async () => {
  for (const scope of ['User.Read', 'https://example.org/Tasks.Read', 'Tasks.Read.All']) {
    const f = fixture()
    await assert.rejects(f.run(scope), /Tasks.Read permission/)
    assert.deepEqual(f.stages, ['permission'])
    assert.equal(f.saved.length, 0)
  }
})

test('optional profile failure cannot block a successful task sync or leak details', async () => {
  const f = fixture({ profileFails: true })
  await f.run('Tasks.Read')
  assert.equal(f.saved[0].external_account_label, 'Microsoft To Do')
  assert.equal(f.saved[0].external_account_id, null)
  assert.deepEqual(f.warnings, [['[microsoft-todo:callback]', 'profile_unavailable']])
})

test('failed Graph sync cannot mark the account connected', async () => {
  const f = fixture({ syncFails: true })
  await assert.rejects(f.run('Tasks.Read'), /Graph unavailable/)
  assert.equal(f.stages.at(-1), 'initial_sync')
  assert.equal(f.saved.length, 0)
})
