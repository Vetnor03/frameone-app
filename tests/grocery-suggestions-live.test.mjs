import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = path => readFileSync(new URL('../app/' + path, import.meta.url), 'utf8')
async function loadReader() {
  if (process.features.typescript) return import('../app/lib/device/grocerySuggestions.ts')
  const { default: ts } = await import('typescript')
  const js = ts.transpileModule(source('lib/device/grocerySuggestions.ts'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
}
const { readGrocerySuggestions } = await loadReader()

function client(...results) {
  const calls = []
  const db = { calls }
  for (const op of ['from', 'select', 'in', 'order', 'limit', 'eq']) {
    db[op] = (...args) => {
      calls.push([op, ...args])
      return ['limit', 'eq'].includes(op) ? results.shift() : db
    }
  }
  return db
}

test('computed view uses live columns and excludes other devices, foreign and unknown recipes', async () => {
  const data = [1,2,3,4,5].map(recipe_id => ({ recipe_id, device_id: recipe_id === 5 ? 'other' : 'a' }))
  const db = client({ data }, { data: [
    { id: 1, device_id: null }, { id: 2, device_id: 'a' }, { id: 3, device_id: 'other' }, { id: 5, device_id: null },
  ] })
  assert.deepEqual(await readGrocerySuggestions(db, ['a'], 8), data.slice(0, 2))
  assert.deepEqual(db.calls[2], ['in', 'device_id', ['a']])
  assert.match(db.calls[1][1], /name:recipe_name,missing:missing_core_ingredients,score:match_score/)
  assert.deepEqual(db.calls[3], ['order', 'match_score', { ascending: false }])
  assert.equal(JSON.stringify(db.calls).includes('updated_at'), false)
})

test('empty view and missing scope do not query legacy columns', async () => {
  const db = client({ data: [] })
  assert.deepEqual(await readGrocerySuggestions(db, [], 8), [])
  assert.equal(db.calls.length, 0)
  assert.deepEqual(await readGrocerySuggestions(db, ['a'], 8), [])
  assert.equal(db.calls.filter(([op]) => op === 'from').length, 1)
})

test('legacy suggestion table retains expiry fields and device filter', async () => {
  const data = [{ name: 'Soup', expires_at: '2027-01-01' }]
  const db = client({ error: { code: '42703' } }, { data })
  assert.deepEqual(await readGrocerySuggestions(db, ['a'], 8), data)
  assert.match(db.calls.filter(([op]) => op === 'select')[1][1], /expires_at/)
  assert.deepEqual(db.calls.filter(([op]) => op === 'in')[1], ['in', 'device_id', ['a']])
})

test('rotation leaves normal UI active while both snapshot and device routes use the shared reader', () => {
  const home = source('HomePageClient.tsx')
  assert.ok(home.includes('const PHONE_MIRROR_ENABLED = false'))
  assert.ok(home.includes("if (!PHONE_MIRROR_ENABLED || typeof window === 'undefined') return"))
  assert.ok(home.includes('/api/device/mirror-snapshot'))
  for (const route of ['groceries/route.ts', 'mirror-snapshot/base.ts']) {
    assert.ok(source('api/device/' + route).includes('await readGrocerySuggestions(supabase, storageDeviceIds,'))
  }
})
