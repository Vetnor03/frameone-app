import { Liquid } from 'liquidjs'
import { NO_TEMPLATE_FS, assertRenderedMarkup, assertStaticMarkup, RenderRejection } from './policy.mjs'
import { normalizeBooleanGroups } from './boolean-groups.mjs'

export const CSP = "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src data:; script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

export async function renderDocument(job) {
  const engine = new Liquid({
    strictFilters: true, strictVariables: false, ownPropertyOnly: true,
    dynamicPartials: false, relativeReference: false, fs: NO_TEMPLATE_FS,
    renderLimit: 2000, parseLimit: 1000000, memoryLimit: 1000000,
  })
  const { shape, settings, data, instanceName, testDate } = job
  const { variant, width, height } = shape
  // Only the static compatibility context is exposed. No provider credentials,
  // cookies, process environment, real identifiers, or service connections.
  const context = {
    ...settings, ...data,
    ...(testDate ? { testing_date: testDate } : {}),
    size: variant,
    trmnl: {
      user: { utc_offset: 0, locale: 'en', time_zone: 'Europe/Oslo' },
      plugin_settings: { custom_fields_values: settings, instance_name: instanceName || job.recipeId },
      device: { friendly_id: 'TEST', percent_charged: 100 },
    },
  }
  const normalized=normalizeBooleanGroups(job.combined)
  assertStaticMarkup(normalized)
  let html
  try { html=await engine.parseAndRender(normalized, context) }
  catch(error){
    if(error?.name==='TokenizationError'||error?.name==='ParseError')throw new RenderRejection('liquid_syntax')
    if(/(?:unknown|undefined) filter/i.test(String(error?.originalError?.message??error?.message??'')))throw new RenderRejection('liquid_filter')
    throw error
  }
  assertRenderedMarkup(html)
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/framework.css"><style>
html,body{margin:0;padding:0;width:${width}px;height:${height}px;overflow:hidden;background:white}
.trmnl .remind-screen{--screen-w:${width}px;--screen-h:${height}px;--pixel-ratio:1;--${variant}-w:calc(${width}px - var(--gap) * 2);--${variant}-h:calc(${height}px - var(--gap) * 2);box-sizing:border-box;width:${width}px;height:${height}px;transform:none;margin:0}
.trmnl .remind-screen>.view{flex-shrink:0}
</style></head><body class="trmnl"><div class="screen screen--og screen--sm screen--1bit screen--landscape remind-screen"><div class="view view--${variant}">${html}</div></div></body></html>`
}
