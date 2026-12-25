'use client'

import { useEffect, useRef, useState } from 'react'
import { TrmnlInstallTest } from './TrmnlEngineeringLab'
import type { CatalogItem, CatalogKind, CatalogPage } from '@/app/lib/integrations/trmnl/catalog.mjs'

const ENDPOINT = '/api/integrations/trmnl/catalog'
type Source = 'all' | CatalogKind
type Filters = { q: string; category: string; source: Source }
type Stream = { items: CatalogItem[]; nextCursor: string | null; error: string | null; loaded: boolean }
const EMPTY_STREAM: Stream = { items: [], nextCursor: null, error: null, loaded: false }
const SOURCES: { value: Source; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'plugin', label: 'Plugins' }, { value: 'recipe', label: 'Community' },
]
const fieldClass = 'rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] px-3 py-3 text-sm text-[color:var(--fg)]'
const buttonClass = 'rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] px-4 py-2.5 text-sm font-medium disabled:opacity-50'

function categoryLabel(value: string) {
  return value.replace(/[-_]/g, ' ').replace(/^./, first => first.toUpperCase())
}

function errorMessage(code: string) {
  if (code === 'not_configured') return 'The engineering TRMNL account has not been connected yet.'
  if (code === 'provider_auth') return 'The test account needs a valid TRMNL key with read access.'
  if (code === 'rate_limited') return 'TRMNL is limiting requests. Please try again later.'
  if (code === 'not_found') return 'This engineering catalog is not available to your account.'
  return 'The TRMNL catalog could not be loaded. Please try again.'
}

async function loadPage(kind: CatalogKind, q: string, category: string, cursor: string | null, signal: AbortSignal): Promise<CatalogPage> {
  const params = new URLSearchParams({ kind })
  if (q) params.set('q', q)
  if (category) params.set('category', category)
  if (cursor) params.set('cursor', cursor)
  const response = await fetch(ENDPOINT + '?' + params.toString(), { cache: 'no-store', signal })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'provider_unavailable')
  return body
}

function Preview({ item, large = false }: { item: CatalogItem; large?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const screenshot = item.screenshotUrl && failedUrl !== item.screenshotUrl ? item.screenshotUrl : null
  const icon = item.iconUrl && failedUrl !== item.iconUrl ? item.iconUrl : null
  return (
    <div className={'relative flex aspect-[5/3] items-center justify-center overflow-hidden rounded-xl border border-black/8 bg-[#f0f0ec] text-[#464743] ' + (large ? 'w-full' : '')}>
      {screenshot ? (
        // eslint-disable-next-line @next/next/no-img-element -- Authorized TRMNL preview, possibly a short-lived signed URL. Do not proxy, optimize or crop it.
        <img src={screenshot} alt={item.name + ' — publisher screenshot'} referrerPolicy="no-referrer" loading={large ? 'eager' : 'lazy'} onError={() => setFailedUrl(screenshot)} className="h-full w-full object-contain" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
          {icon ? (
            // eslint-disable-next-line @next/next/no-img-element -- This is a provider plugin icon, never a screenshot.
            <img src={icon} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setFailedUrl(icon)} className="h-12 w-12 object-contain" />
          ) : (
            <div aria-hidden="true" className="flex h-12 w-16 items-center justify-center rounded-md border-2 border-[#a4a6a0] text-xs">•••</div>
          )}
          <span className="text-xs text-[#646560]">Screen preview unavailable</span>
        </div>
      )}
    </div>
  )
}

function ItemCard({ item, onClick }: { item: CatalogItem; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 flex-col rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] p-3 text-left transition-colors hover:border-[color:var(--accent)] focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]">
      <Preview item={item} />
      <div className="mt-3 flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-words text-base font-semibold leading-tight">{item.name}</h3>
        <span aria-hidden="true" className="shrink-0 text-[color:var(--fg-60)]">›</span>
      </div>
      <p className="mt-1 text-xs text-[color:var(--fg-60)]">
        {item.kind === 'recipe' ? (item.author ? '@' + item.author : 'Community recipe') : 'TRMNL plugin'}
      </p>
      {item.description && <p className="mt-2 line-clamp-2 break-words text-sm leading-relaxed text-[color:var(--fg-60)]">{item.description}</p>}
      <div className="mt-auto pt-3 text-xs text-[color:var(--fg-60)]">{item.categories.slice(0, 2).map(categoryLabel).join(' · ')}</div>
    </button>
  )
}

function ItemDetail({ item, onBack, engineeringEnabled }: { item: CatalogItem; onBack: () => void; engineeringEnabled: boolean }) {
  const backRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { backRef.current?.focus() }, [])
  return (
    <section className="space-y-5">
      <button ref={backRef} type="button" className={buttonClass} onClick={onBack}>‹ Back to catalog</button>
      <div className="grid gap-5 sm:grid-cols-[1.2fr_1fr] sm:items-start">
        <div>
          <Preview item={item} large />
          <p className="mt-2 text-xs text-[color:var(--fg-60)]">Publisher preview, when available. Not a preview of your configured RE:MIND cell.</p>
        </div>
        <div className="space-y-3">
          <h2 className="break-words text-2xl font-semibold">{item.name}</h2>
          <p className="text-sm text-[color:var(--fg-60)]">{item.kind === 'recipe' ? (item.author ? 'Community · @' + item.author : 'Community recipe') : 'TRMNL plugin'}</p>
          {item.needsAuthorization && <p className="text-sm text-[color:var(--fg-60)]">Requires authorization with the plugin provider.</p>}
          {item.description && <p className="whitespace-pre-line break-words text-sm leading-relaxed">{item.description}</p>}
          {item.categories.length > 0 && <p className="text-sm text-[color:var(--fg-60)]">{item.categories.map(categoryLabel).join(' · ')}</p>}
          <div className="rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] p-4">
            <h3 className="text-sm font-semibold">RE:MIND compatibility</h3>
            <p className="mt-1 text-sm text-[color:var(--fg-60)]">Not yet verified for your frame or cell size. Frame assignment is disabled until the native-size render path is validated.</p>
          </div>
          {engineeringEnabled && <TrmnlInstallTest item={item} />}
        </div>
      </div>
    </section>
  )
}

function CatalogResults({ q, category, source, engineeringEnabled }: Filters & { engineeringEnabled: boolean }) {
  const [streams, setStreams] = useState<Record<CatalogKind, Stream>>({ plugin: EMPTY_STREAM, recipe: EMPTY_STREAM })
  const [pending, setPending] = useState(true)
  const [selected, setSelected] = useState<CatalogItem | null>(null)
  const controller = useRef<AbortController | null>(null)
  const kinds: CatalogKind[] = source === 'all' ? ['plugin', 'recipe'] : [source]

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    const requested: CatalogKind[] = source === 'all' ? ['plugin', 'recipe'] : [source]
    void Promise.all(requested.map(async kind => {
      try {
        const page = await loadPage(kind, q, category, null, abort.signal)
        if (!abort.signal.aborted) setStreams(previous => ({ ...previous, [kind]: { ...page, error: null, loaded: true } }))
      } catch (error) {
        if (!abort.signal.aborted) setStreams(previous => ({ ...previous, [kind]: { ...EMPTY_STREAM, error: errorMessage(error instanceof Error ? error.message : ''), loaded: true } }))
      }
    })).finally(() => { if (!abort.signal.aborted) setPending(false) })
    return () => controller.current?.abort()
  }, [q, category, source])

  async function loadMore(retry: boolean) {
    if (pending) return
    const requested = kinds.filter(kind => retry ? streams[kind].error : !streams[kind].error && streams[kind].nextCursor)
    if (!requested.length) return
    const abort = new AbortController()
    controller.current?.abort()
    controller.current = abort
    setPending(true)
    await Promise.all(requested.map(async kind => {
      try {
        const page = await loadPage(kind, q, category, streams[kind].nextCursor, abort.signal)
        if (!abort.signal.aborted) setStreams(previous => {
          const existing = previous[kind].items
          const ids = new Set(existing.map(item => item.id))
          return {
            ...previous,
            [kind]: { items: [...existing, ...page.items.filter(item => !ids.has(item.id))], nextCursor: page.nextCursor, error: null, loaded: true },
          }
        })
      } catch (error) {
        if (!abort.signal.aborted) setStreams(previous => ({
          ...previous, [kind]: { ...previous[kind], error: errorMessage(error instanceof Error ? error.message : ''), loaded: true },
        }))
      }
    }))
    if (!abort.signal.aborted) setPending(false)
  }

  if (selected) return <ItemDetail item={selected} onBack={() => setSelected(null)} engineeringEnabled={engineeringEnabled} />

  const hasError = kinds.some(kind => streams[kind].error)
  const canLoadMore = kinds.some(kind => streams[kind].nextCursor && !streams[kind].error)
  const count = kinds.reduce((total, kind) => total + streams[kind].items.length, 0)

  return (
    <div className="space-y-6" aria-busy={pending}>
      {kinds.map(kind => {
        const stream = streams[kind]
        return (
          <section key={kind} className="space-y-3" aria-label={kind === 'plugin' ? 'Plugins' : 'Community recipes'}>
            {source === 'all' && <h2 className="text-lg font-semibold">{kind === 'plugin' ? 'Plugins' : 'Community recipes'}</h2>}
            {stream.error && <p role="alert" className="rounded-xl border border-[color:var(--bd-10)] p-3 text-sm text-[color:var(--fg-60)]">{stream.error}</p>}
            {stream.items.length > 0 && <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {stream.items.map(item => <ItemCard key={item.kind + ':' + item.id} item={item} onClick={() => setSelected(item)} />)}
            </div>}
            {!stream.loaded && <div className="grid grid-cols-2 gap-3 md:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map(n => <div key={n} className="min-h-40 animate-pulse rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)]" />)}
            </div>}
            {stream.loaded && !stream.error && !stream.items.length && !pending && (count > 0 || canLoadMore || hasError) && <p className="text-sm text-[color:var(--fg-60)]">No results in this page.</p>}
          </section>
        )
      })}
      {!pending && !hasError && !count && !canLoadMore && <p role="status" className="rounded-xl border border-[color:var(--bd-10)] p-5 text-center text-sm text-[color:var(--fg-60)]">No matching plugins or recipes. Try another search or category.</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {hasError && <button type="button" className={buttonClass} disabled={pending} onClick={() => void loadMore(true)}>Retry</button>}
        {canLoadMore && <button type="button" className={buttonClass} disabled={pending} onClick={() => void loadMore(false)}>Load more</button>}
      </div>
      {pending && <p className="text-center text-sm text-[color:var(--fg-60)]" role="status">Loading catalog…</p>}
    </div>
  )
}

export default function TrmnlModuleTab({ engineeringEnabled = false }: { engineeringEnabled?: boolean }) {
  const [filters, setFilters] = useState<Filters>({ q: '', category: '', source: 'all' })
  const [draft, setDraft] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [categoriesError, setCategoriesError] = useState(false)
  const [categoryAttempt, setCategoryAttempt] = useState(0)

  useEffect(() => {
    const abort = new AbortController()
    void fetch(ENDPOINT + '?kind=categories', { cache: 'no-store', signal: abort.signal }).then(async response => {
      if (!response.ok) throw new Error()
      const data = await response.json()
      if (!abort.signal.aborted) {
        setCategories(data.categories)
        setCategoriesError(false)
      }
    }).catch(() => { if (!abort.signal.aborted) setCategoriesError(true) })
    return () => abort.abort()
  }, [categoryAttempt])

  return (
    <div className="space-y-5 text-[color:var(--fg)]">
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--fg-60)]">RE:MIND · Engineering preview</p>
        <h1 className="text-3xl font-semibold tracking-tight">TRMNL</h1>
        <p className="text-sm leading-relaxed text-[color:var(--fg-60)]">Explore plugins and community recipes. {engineeringEnabled ? 'Test installations are restricted to the dedicated test account. Frame updates are disabled.' : 'Installation and frame updates are not enabled in this preview.'}</p>
      </header>
      <form className="flex gap-2" role="search" onSubmit={event => {
        event.preventDefault()
        setFilters(previous => ({ ...previous, q: draft.trim(), category: '' }))
      }}>
        <input type="search" aria-label="Search TRMNL catalog" placeholder="Search plugins and recipes" value={draft} maxLength={120} onChange={event => setDraft(event.target.value)} className={fieldClass + ' min-w-0 flex-1'} />
        <button type="submit" className="rounded-xl bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white">Search</button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" aria-label="Catalog source">
          {SOURCES.map(option => <button type="button" key={option.value} aria-pressed={filters.source === option.value} onClick={() => setFilters(previous => ({ ...previous, source: option.value }))} className={buttonClass + (filters.source === option.value ? ' !border-[color:var(--accent)] !text-[color:var(--accent)]' : '')}>{option.label}</button>)}
        </div>
        <div className="flex items-center gap-2">
          {categoriesError ? <button type="button" className={buttonClass} onClick={() => setCategoryAttempt(previous => previous + 1)}>Retry categories</button> :
            <select aria-label="Filter by category" className={fieldClass + ' max-w-full'} value={filters.category} onChange={event => {
              setDraft('')
              setFilters(previous => ({ ...previous, category: event.target.value, q: '' }))
            }}>
              <option value="">All categories</option>
              {categories.map(category => <option key={category} value={category}>{categoryLabel(category)}</option>)}
            </select>}
        </div>
      </div>
      {filters.q && <div className="flex items-center gap-3 text-sm text-[color:var(--fg-60)]"><span>Results for “{filters.q}”</span><button type="button" className="font-medium text-[color:var(--accent)]" onClick={() => { setDraft(''); setFilters(previous => ({ ...previous, q: '' })) }}>Clear</button></div>}
      <CatalogResults key={JSON.stringify(filters)} {...filters} engineeringEnabled={engineeringEnabled} />
    </div>
  )
}
