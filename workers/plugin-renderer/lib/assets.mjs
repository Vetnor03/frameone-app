import { readFile, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { RenderRejection } from './policy.mjs'

const manifest = JSON.parse(await readFile(new URL('../framework-assets.json', import.meta.url), 'utf8'))

// Only load immutable, verified framework files from a trusted operator mount.
// No recipe-provided paths, downloads or publisher images.
export async function loadFrameworkAssets(directory) {
  const assets = new Map()
  for (const [relative, expected] of Object.entries(manifest.files)) {
    const file = path.resolve(directory, relative)
    const info = await stat(file)
    if (!info.isFile() || info.size !== expected.bytes) throw new RenderRejection('framework_digest')
    const body = await readFile(file)
    if (body.length !== expected.bytes || createHash('sha256').update(body).digest('hex') !== expected.sha256) throw new RenderRejection('framework_digest')
    const css = relative.endsWith('.css')
    assets.set(css ? '/framework.css' : '/' + relative, {
      body, contentType: css ? 'text/css' : 'font/' + relative.split('.').at(-1),
    })
  }
  return assets
}
