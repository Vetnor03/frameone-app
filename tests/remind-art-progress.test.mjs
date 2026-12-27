import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../app/api/remind-art/progress/route.ts', import.meta.url), 'utf8')
const js = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext })
const { GET } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))

test('Spleis progress distinguishes zero from unavailable and validates both amounts', async t => {
  const html = 'RE:MIND Art <b>12&nbsp;500 kr</b> 12\u00a0500 kroner innsamlet 8 givere , 243 dager igjen 8 % av 150 000 kr'
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(html))
  const amount = async () => (await (await GET()).json()).total
  assert.equal(await amount(), 12500)
  assert.equal(request.mock.calls[0].arguments[0], 'https://www.spleis.no/project/535238')
  request.mock.mockImplementation(async () => new Response('RE:MIND Art 0 kr 0 kroner innsamlet 0 givere'))
  assert.equal(await amount(), 0)
  request.mock.mockImplementation(async () => new Response('RE:MIND Art 160000 kr 160 000 kroner innsamlet 1 giver'))
  assert.equal(await amount(), 160000)
  for (const invalid of [html.replace('12&nbsp;500', '500'), html.replace('RE:MIND Art', 'Other'), 'RE:MIND Art 150 000 kr', '<script>'+html+'</script>']) {
    request.mock.mockImplementation(async () => new Response(invalid))
    assert.equal(await amount(), null)
  }
  request.mock.mockImplementation(async () => { throw new Error('timeout') })
  assert.equal(await amount(), null)
})
