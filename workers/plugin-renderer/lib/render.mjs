import { validateJob, RenderRejection } from './policy.mjs'
import { renderDocument, CSP } from './document.mjs'
import { rasterizeNative } from './raster.mjs'

const ORIGIN = 'http://renderer.invalid'
const DOCUMENT = ORIGIN + '/preview'

// No real HTTP server or outside URLs: all allowed browser requests are
// fulfilled from local buffers. An OS-level deny-network boundary is still
// mandatory for actual untrusted content.
export async function renderJob(browser, assets, input) {
  let context
  try {
    const job = validateJob(input)
    const html = await renderDocument(job)
    const { shape, recipeId, sourceRevision } = job
    const { width, height, variant } = shape
    context = await browser.createBrowserContext()
    const page = await context.newPage()
    await page.setViewport({ width, height, deviceScaleFactor: 1 })
    await page.setJavaScriptEnabled(false)
    await page.setBypassServiceWorker(true)
    await page.setRequestInterception(true)
    let denied = 0
    let docServed = false
    page.on('request', req => {
      if (req.isInterceptResolutionHandled()) return
      const task = (async () => {
        const url = req.url()
        if (url === DOCUMENT && req.isNavigationRequest() && !docServed) {
          docServed = true
          await req.respond({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'Content-Security-Policy': CSP }, body: html })
          return
        }
        if (!req.isNavigationRequest() && url.startsWith(ORIGIN + '/')) {
          const asset = assets.get(url.slice(ORIGIN.length))
          if (asset) { await req.respond({ status: 200, ...asset }); return }
        }
        if (!req.isNavigationRequest() && url === ORIGIN + '/favicon.ico') { await req.respond({ status: 204, body: '' }); return }
        if (!req.isNavigationRequest() && (url.startsWith('data:image/') || url.startsWith('data:font/'))) { await req.continue(); return }
        denied++
        await req.abort()
      })()
      // Closing a timed-out browser context can race a pending interception.
      void task.catch(() => {})
    })
    page.on('console', message => {
      // CSP violations can be blocked before interception. Never return URLs
      // or publisher-controlled console text to a caller.
      if (/content security policy/i.test(message.text()) && /refus|violat/i.test(message.text())) denied++
    })
    await page.goto(DOCUMENT, { waitUntil: 'networkidle0', timeout: 12000 })
    if (!docServed || page.url() !== DOCUMENT) throw new RenderRejection('navigation_blocked')
    const diagnostics = await page.evaluate(inspectView, job.expected)
    if (diagnostics.invalid) throw new RenderRejection('invalid_document')
    if (denied) throw new RenderRejection('external_resource')
    const png = Buffer.from(await page.screenshot({ type: 'png', captureBeyondViewport: false }))
    const native = await rasterizeNative(png, shape, job.theme)
    const status = diagnostics.invalidNumber || diagnostics.clipped || !diagnostics.expectedOk ? 'review' : 'lab_pass'
    return {
      recipeId, sourceRevision, variant, width, height, theme: job.theme, status,
      // A lab pass is not a license, compatibility guarantee or approval to publish.
      publishable: false,
      diagnostics: { invalidNumber: diagnostics.invalidNumber, clippedTextNodes: diagnostics.clipped, expectedTextMatched: diagnostics.expectedOk, blackPercent: native.blackPercent },
      previewPng: native.preview.toString('base64'), rmi1: Buffer.from(native.packet).toString('base64'),
    }
  } catch (error) {
    return { status: 'blocked', reason: error instanceof RenderRejection ? error.code : 'render_failed', publishable: false }
  } finally { if (context) await context.close().catch(() => {}) }
}

// Runs inside Chromium. Keep this function self-contained.
export function inspectView(expected) {
  const view = document.querySelector('.remind-screen > .view')
  if (!view) return { invalid: true, clipped: 0, expectedOk: false }
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT)
  let clipped = 0, nodes = 0
  while (walker.nextNode()) {
    if (++nodes > 5000) return { invalid: true, clipped: 0, expectedOk: false }
    const node = walker.currentNode
    if (!node.textContent.trim() || !node.parentElement || ['STYLE', 'SCRIPT'].includes(node.parentElement.tagName)) continue
    const css = getComputedStyle(node.parentElement)
    if (css.display === 'none' || css.visibility === 'hidden' || css.opacity === '0') continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      if (rect.width < 0.01 || rect.height < 0.01) continue
      let left = 0, top = 0, right = innerWidth, bottom = innerHeight
      for (let parent = node.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect()
        if (['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowX)) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.right) }
        if (['hidden', 'clip', 'scroll', 'auto'].includes(style.overflowY)) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom) }
      }
      if (rect.left < left - 3 || rect.top < top - 3 || rect.right > right + 3 || rect.bottom > bottom + 3) { clipped++; break }
    }
  }
  const visible = view.innerText
  // A correct title and valid geometry can still accompany invalid arithmetic.
  const invalidNumber = /(?:^|[^a-zA-Z0-9_])(?:NaN|Infinity)(?![a-zA-Z0-9_])/.test(visible)
  return { invalid: false, clipped, invalidNumber, expectedOk: expected.every(text => visible.includes(text)) }

}
