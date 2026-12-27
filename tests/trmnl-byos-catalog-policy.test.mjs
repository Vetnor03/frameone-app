import test from 'node:test'
import assert from 'node:assert/strict'
import { auditCatalog, classifyRecipe } from '../scripts/trmnl-byos/catalog-policy.mjs'

const fixture = {
  name: 'Example',
  license: 'MIT',
  trmnlp: { repo: 'https://github.com/example/recipe', zip_url: 'http://localhost/private' },
  byos: { byos_laravel: { compatibility: true } },
  screenshot_url: 'https://example.org/publisher-preview',
}
test('declared compatible permissive recipe is only a discovery candidate', () => {
  const result = classifyRecipe('example-recipe', fixture)
  assert.deepEqual(result, { status: 'candidate', key: 'example-recipe', name: 'Example',
    repository: 'https://github.com/example/recipe', declaredLicense: 'MIT',
    hasDeclaredScreenshot: true, publishable: false })
  assert.ok(!JSON.stringify(result).includes('localhost'))
  assert.ok(!JSON.stringify(result).includes('publisher-preview'))
})
test('unknown, ambiguous and excluded licenses fail closed', () => {
  for (const license of [undefined, 'Unknown', 'NOASSERTION', 'AGPL-3.0', 'MIT OR GPL-3.0', 'mit']) {
    assert.equal(classifyRecipe('recipe', { ...fixture, license }).status, 'blocked')
  }
})
test('compatibility requires explicit true', () => {
  for (const compatibility of [false, undefined, 'true', 1]) {
    assert.equal(classifyRecipe('recipe', { ...fixture, byos: { byos_laravel: { compatibility } } }).status, 'blocked')
  }
})
test('only canonical GitHub repository references are accepted; no archive URLs are used', () => {
  for (const repo of ['http://github.com/example/recipe','https://github.com.evil.com/example/recipe',
    'https://github.com/example/recipe?token=secret','https://github.com/example/../recipe',
    'https://github.com/example/recipe.git','https://user@github.com/example/recipe','https://github.com/example/recipe/tree/main']) {
    assert.equal(classifyRecipe('recipe', { ...fixture, trmnlp: { repo } }).status, 'blocked')
  }
})
test('audit counts candidates without publishing or leaking previews', () => {
  const result = auditCatalog({ good: fixture, unknown: { ...fixture, license: 'Unknown' }, absent: null })
  assert.equal(result.total, 3)
  assert.equal(result.compatibleDeclared, 2)
  assert.equal(result.candidates.length, 1)
  assert.equal(result.withDeclaredScreenshot, 1)
  assert.equal(result.candidates[0].publishable, false)
  assert.equal(result.blocked.invalid_metadata, 1)
})
