import { Liquid, Tag } from 'liquidjs'
import { validPartialName, NO_TEMPLATE_FS, assertRenderedMarkup, assertStaticMarkup, RenderRejection } from './policy.mjs'
import { normalizeBooleanGroups } from './boolean-groups.mjs'

export const CSP = "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src data:; script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

// One registry per document. Reuse the pinned LiquidJS render argument
// parser, never its file loader. Only explicit arguments enter the child.
function installLocalTemplates(engine) {
  const definitions = new Map()
  const active = new Set()
  let defining = false, calls = 0
  const deny = code => { throw new RenderRejection(code) }
  class Definition extends Tag {
    constructor(token, rest, liquid, parser) {
      super(token, rest, liquid)
      const name = token.args.trim()
      if (defining || definitions.size >= 32 || !validPartialName(name) || definitions.has(name)) deny('partial_definition')
      defining = true
      const body = []
      while (rest.length) {
        const next = rest.shift()
        if (next.name === 'endtemplate' && !next.args.trim()) {
          definitions.set(name, body)
          defining = false
          return
        }
        body.push(parser.parseToken(next, rest))
      }
      deny('partial_definition')
    }
    render() {}
  }
  class LocalRender extends engine.tags.render {
    constructor(token, rest, liquid, parser) {
      super(token, rest, liquid, parser)
      const literal = /^(['"])([a-zA-Z_][\w-]{0,63})\1\s*(?:,|$)/.exec(token.args.trim())
      if (!literal || this.file !== literal[1]+literal[2]+literal[1] || this.with || this.for ||
          !Object.keys(this.hash.hash).every(validPartialName)) deny('template_file_access')
      this.localName = literal[2]
    }
    *render(ctx, emitter) {
      const name = this.localName
      if (!definitions.has(name)) deny('template_file_access')
      if (active.has(name) || active.size >= 8 || ++calls > 256) deny('partial_limit')
      active.add(name)
      try {
        const child = ctx.spawn()
        Object.assign(child.bottom(), yield this.hash.render(ctx))
        yield engine.renderer.renderTemplates(definitions.get(name), child, emitter)
      } finally { active.delete(name) }
    }
  }
  engine.registerTag('template', Definition)
  engine.registerTag('render', LocalRender)
}

export async function renderDocument(job) {
  const engine = new Liquid({
    strictFilters: true, strictVariables: false, ownPropertyOnly: true,
    dynamicPartials: false, relativeReference: false, fs: NO_TEMPLATE_FS,
    renderLimit: 2000, parseLimit: 1000000, memoryLimit: 1000000,
  })
  installLocalTemplates(engine)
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
    if(error?.originalError instanceof RenderRejection) throw error.originalError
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
