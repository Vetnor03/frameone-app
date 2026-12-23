import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const readRoute = path => readFileSync(new URL('../app/api/device/' + path + '/route.ts', import.meta.url), 'utf8')

test('pairing polls only the deployed device status RPC', () => {
  const code = readRoute('pair/status')
  assert.deepEqual([...code.matchAll(/\.rpc\(['"]([^'"]+)['"]/g)].map(match => match[1]), ['device_pair_status'])
  assert.match(code, /p_device_id: device_id/)
})

test('grocery recipe loading uses the current table and retains the built-in fallback', () => {
  const code = readRoute('groceries')
  assert.doesNotMatch(code, /\.from\(['"]recipes['"]\)/)
  assert.match(code, /\.from\('grocery_recipes'\)/)
  assert.match(code, /recipes\.length > 0 \? recipes : builtInRecipeRows\(\)/)
})
