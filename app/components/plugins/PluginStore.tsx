'use client'

import { useEffect, useRef, useState } from 'react'
import { CELL_SHAPES, firstPreview, filterPlugins, previewForShape } from '@/app/lib/plugins/store.mjs'
import type { PluginPreview, ShapeId, StorePlugin } from '@/app/lib/plugins/store.mjs'

const control = 'rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] text-[color:var(--fg)]'
const button = control + ' px-4 py-2.5 text-sm font-medium'

function ScreenPreview({ preview, title }: { preview: PluginPreview; title: string }) {
  return (
    <div className="relative aspect-[5/3] w-full overflow-hidden rounded-xl bg-[#e6e7e3]">
      <div className="absolute inset-3 sm:inset-4">
      {/* Local exact-size static PNG data, not a remote publisher screenshot. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={'data:image/png;base64,' + preview.pngBase64} width={preview.width} height={preview.height}
        alt={title + ' screen preview'} className="h-full w-full object-contain" />
      </div>
    </div>
  )
}

function PluginDetails({ plugin, initialShape, onBack }: { plugin: StorePlugin; initialShape: ShapeId; onBack: () => void }) {
  const [shape, setShape] = useState(initialShape)
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => { back.current?.focus() }, [])
  const preview = previewForShape(plugin, shape)
  return (
    <section className="space-y-5">
      <button ref={back} className={button} onClick={onBack} type="button">‹ Back to Plugin Store</button>
      <div className="grid gap-6 sm:grid-cols-[1.2fr_1fr] sm:items-start">
        <div className="space-y-3">
          {preview && <ScreenPreview title={plugin.name} preview={preview} />}
          <div className="flex flex-wrap gap-2" aria-label="Preview cell size">
            {CELL_SHAPES.map(option => {
              const supported = Boolean(previewForShape(plugin, option.id))
              return <button key={option.id} type="button" disabled={!supported}
                aria-pressed={shape === option.id} title={supported ? undefined : 'Not yet validated for this size'}
                className={button + ' disabled:opacity-40' + (shape === option.id ? ' !border-[color:var(--accent)] !text-[color:var(--accent)]' : '')}
                onClick={() => setShape(option.id)}>{option.label}</button>
            })}
          </div>
          {preview && <p className="text-xs text-[color:var(--fg-60)]">{preview.width} × {preview.height} px · Native-size sample render</p>}
          <p className="text-xs text-[color:var(--fg-60)]">Unavailable sizes have not passed validation.</p>
        </div>
        <div className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight">{plugin.name}</h2>
          <p className="text-sm text-[color:var(--fg-60)]">By {plugin.author} · {plugin.categories.join(' · ')}</p>
          <p className="text-sm leading-relaxed">{plugin.description}</p>
          <div className={control + ' p-4 text-sm'}>
            <p className="font-semibold">Preview only</p>
            <p className="mt-1 text-[color:var(--fg-60)]">Installation and frame updates are not enabled yet.</p>
          </div>
          <a className="text-sm underline underline-offset-4" href={plugin.source} target="_blank" rel="noopener noreferrer">Source code · {plugin.license} license</a>
        </div>
      </div>
    </section>
  )
}

export default function PluginStore({ plugins }: { plugins: StorePlugin[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [shape, setShape] = useState('')
  const [selected, setSelected] = useState<{ plugin: StorePlugin; shape: ShapeId } | null>(null)
  const categories = [...new Set(plugins.flatMap(plugin => plugin.categories))].sort()
  const results = filterPlugins(plugins, { query, category, shape })
  const search = useRef<HTMLInputElement>(null)

  function back() {
    setSelected(null)
    // Restore focus after the search field is mounted again.
    requestAnimationFrame(() => search.current?.focus())
  }

  return (
    <div className="space-y-5 text-[color:var(--fg)]">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Plugin Store</h1>
        <p className="text-sm text-[color:var(--fg-60)]">Discover plugins for your RE:MIND frame.</p>
      </header>
      {selected ? <PluginDetails key={selected.plugin.id} plugin={selected.plugin} initialShape={selected.shape} onBack={back} /> : <>
        <input ref={search} type="search" aria-label="Search plugins" placeholder="Search plugins"
          value={query} onChange={event => setQuery(event.target.value)} maxLength={120}
          className={control + ' w-full px-4 py-3 text-sm'} />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Category" className={control + ' min-w-0 flex-1 px-3 py-2.5 text-sm sm:flex-none'}
            value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Cell size" className={control + ' min-w-0 flex-1 px-3 py-2.5 text-sm sm:flex-none'}
            value={shape} onChange={event => setShape(event.target.value)}>
            <option value="">All cell sizes</option>
            {CELL_SHAPES.map(value => <option key={value.id} value={value.id}>{value.label}</option>)}
          </select>
        </div>
        <p className="text-xs text-[color:var(--fg-60)]" role="status">Engineering preview · {results.length} {results.length === 1 ? 'plugin' : 'plugins'}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map(plugin => {
            const preview = shape ? previewForShape(plugin, shape) : firstPreview(plugin)
            if (!preview) return null
            return <button type="button" key={plugin.id} onClick={() => setSelected({ plugin, shape: preview.shape })}
              className={control + ' flex min-w-0 flex-col p-3 text-left hover:border-[color:var(--accent)] focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]'}>
              <ScreenPreview title={plugin.name} preview={preview} />
              <div className="mt-3 flex items-start justify-between gap-2">
                <h2 className="min-w-0 break-words font-semibold">{plugin.name}</h2>
                <span aria-hidden="true" className="text-[color:var(--fg-60)]">›</span>
              </div>
              <p className="mt-1 text-xs text-[color:var(--fg-60)]">{plugin.author} · {plugin.categories[0]}</p>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[color:var(--fg-60)]">{plugin.description}</p>
              <p className="mt-3 text-xs text-[color:var(--fg-60)]">{plugin.previews.length} of {CELL_SHAPES.length} cell sizes validated in the lab</p>
            </button>
          })}
        </div>
        {results.length === 0 && <p className="rounded-xl border border-[color:var(--bd-10)] p-6 text-center text-sm text-[color:var(--fg-60)]">No plugins match these filters.</p>}
      </>}
    </div>
  )
}
