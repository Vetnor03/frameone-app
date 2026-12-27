'use client'

import { useEffect, useRef, useState } from 'react'
import type { CatalogItem } from '@/app/lib/integrations/trmnl/catalog.mjs'
import type { EngineeringRequest, Installation, InstallSource, Instance, Preview, PreviewSize, Readiness } from '@/app/lib/integrations/trmnl/engineering.mjs'

const API = '/api/integrations/trmnl/engineering'
const button = 'rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] px-3 py-2 text-sm font-medium disabled:opacity-50'
const primary = 'rounded-xl bg-[color:var(--accent)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
const field = 'min-w-0 rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] px-3 py-2 text-sm'
const panel = 'space-y-3 rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--card-bg)] p-4'
const sizes: { value: PreviewSize; label: string }[] = [
  { value: 'markup_full', label: 'Full screen · 4 × 4' },
  { value: 'markup_half_horizontal', label: 'Wide half · 4 × 2' },
  { value: 'markup_half_vertical', label: 'Tall half · 2 × 4' },
  { value: 'markup_quadrant', label: 'Quarter · 2 × 2' },
]

function message(error: unknown) {
  const code = error instanceof Error ? error.message : ''
  switch (code) {
    case 'account_mismatch': return 'The configured token does not belong to the designated test account.'
    case 'not_found': return 'The content test is not enabled for your account.'
    case 'provider_auth': return 'The test account key needs the correct TRMNL scopes.'
    case 'source_changed': return 'The provider changed this installation choice. Reload the source before retrying.'
    case 'rate_limited': return 'TRMNL has reached its request or preview allowance. Try again later.'
    case 'setup_required': case 'setup_or_render_failed': return 'TRMNL requires more setup or could not render this instance.'
    case 'expired': return 'This preview or installation has expired.'
    case 'timeout': return 'The preview is still pending. Start another only after checking TRMNL.'
    default: return 'Could not complete the test request. Check TRMNL before repeating an installation.'
  }
}

async function request<T>(data: EngineeringRequest, signal: AbortSignal): Promise<T> {
  const response = await fetch(API, { method: 'POST', cache: 'no-store', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  return result
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new Error('aborted')); return }
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve() }, ms)
    const abort = () => { clearTimeout(timer); reject(new Error('aborted')) }
    signal.addEventListener('abort', abort, { once: true })
  })
}

function InstancePreview({ instanceId }: { instanceId: number }) {
  const [size, setSize] = useState<PreviewSize>('markup_full')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<Extract<Preview, { status: 'complete' }> | null>(null)
  const current = useRef<AbortController | null>(null)
  const job = useRef<{ id: string; size: PreviewSize } | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  async function generate() {
    if (current.current) return
    const abort = new AbortController()
    current.current = abort
    setBusy(true); setError(null); setPreview(null)
    try {
      // If a polling request timed out, resume the existing job rather than
      // consume a second render allowance.
      if (!job.current || job.current.size !== size) {
        const started = await request<{ jobId: string }>({ op: 'preview_start', instanceId, size }, abort.signal)
        job.current = { id: started.jobId, size }
      }
      const deadline = Date.now() + 45000
      while (!abort.signal.aborted && Date.now() < deadline) {
        await pause(2000, abort.signal)
        const result = await request<Preview>({ op: 'preview_poll', instanceId, jobId: job.current.id }, abort.signal)
        if (result.status === 'complete') {
          if (!abort.signal.aborted) { setPreview(result); job.current = null }
          return
        }
      }
      throw new Error('timeout')
    } catch (error) {
      if (!abort.signal.aborted) {
        if (error instanceof Error && ['expired', 'provider_not_found', 'setup_or_render_failed'].includes(error.message)) job.current = null
        setError(message(error))
      }
    } finally {
      if (current.current === abort) current.current = null
      if (!abort.signal.aborted) setBusy(false)
    }
  }

  return (
    <div className={panel}>
      <h3 className="font-semibold">Configured plugin preview</h3>
      <div className="flex flex-wrap gap-2">
        <select aria-label="TRMNL preview layout" className={field + ' flex-1'} value={size} disabled={busy} onChange={event => {
          setSize(event.target.value as PreviewSize); setPreview(null); setError(null)
        }}>
          {sizes.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <button className={primary} disabled={busy} type="button" onClick={() => void generate()}>{busy ? 'Rendering…' : 'Generate preview'}</button>
      </div>
      {error && <p role="alert" className="text-sm text-[color:var(--fg-60)]">{error}</p>}
      {preview && <div className="space-y-2">
        <div className="flex min-h-24 items-center justify-center rounded-xl bg-[#f0f0ec] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- Private provider PNG preview, no image optimization or cropping. */}
          <img src={'data:image/png;base64,' + preview.previewBase64} alt="Configured TRMNL screen preview" className="max-h-[350px] max-w-full object-contain" />
        </div>
        <p className="text-xs text-[color:var(--fg-60)]">Provider preview: {preview.width} × {preview.height} px. Reduced resolution; not a RE:MIND frame image.</p>
      </div>}
      {!preview && <p className="text-xs text-[color:var(--fg-60)]">Only an app preview is generated. Nothing is sent to a frame.</p>}
    </div>
  )
}

export function TrmnlInstallTest({ item }: { item: CatalogItem }) {
  const [source, setSource] = useState<InstallSource | null>(null)
  const [choice, setChoice] = useState('')
  const [installation, setInstallation] = useState<Installation | null>(null)
  const [readiness, setReadiness] = useState<Readiness | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = useRef<AbortController | null>(null)
  const attempt = useRef<{ key: string; storageKey: string } | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (current.current) return
    const abort = new AbortController()
    current.current = abort
    setBusy(true); setError(null)
    try { await action(abort.signal) }
    catch (error) { if (!abort.signal.aborted) setError(message(error)) }
    finally {
      if (current.current === abort) current.current = null
      if (!abort.signal.aborted) setBusy(false)
    }
  }

  function clearAttempt() {
    if (attempt.current) {
      try { sessionStorage.removeItem(attempt.current.storageKey) } catch {}
      attempt.current = null
    }
  }

  async function inspect(id: string, signal: AbortSignal) {
    const state = await request<{ installation: Installation; readiness: Readiness | null }>({ op: 'installation', installationId: id }, signal)
    setInstallation(state.installation); setReadiness(state.readiness)
    if (['completed', 'cancelled', 'removed', 'expired'].includes(state.installation.state)) clearAttempt()
  }

  async function prepare(signal: AbortSignal) {
    if (!source?.revision || !choice) return
    const storageKey = 'remind-trmnl-test:' + JSON.stringify([item.kind, item.id, source.revision, choice])
    // Reuse the same idempotency key for retries, even after a page reload.
    // A new intentional install attempt starts only after a terminal state.
    if (!attempt.current) {
      let key = crypto.randomUUID()
      try {
        key = sessionStorage.getItem(storageKey) || key
        sessionStorage.setItem(storageKey, key)
      } catch {}
      attempt.current = { key, storageKey }
    }
    const state = await request<{ installation: Installation }>({
      op: 'prepare', kind: item.kind, id: item.id, revision: source.revision,
      choiceId: choice, idempotencyKey: attempt.current.key,
    }, signal)
    setInstallation(state.installation)
    await inspect(state.installation.id, signal)
  }

  return <div className={panel}>
    <h3 className="font-semibold">Test installation</h3>
    <p className="text-xs text-[color:var(--fg-60)]">Creates an instance only in the dedicated TRMNL account. No frame or playlist is changed.</p>
    {!source && <button type="button" className={button} disabled={busy} onClick={() => void run(async signal => {
      const result = await request<{ source: InstallSource }>({ op: 'source', kind: item.kind, id: item.id }, signal)
      setSource(result.source)
    })}>{busy ? 'Checking…' : 'Check installation options'}</button>}
    {source && !source.available && <p className="text-sm text-[color:var(--fg-60)]">This source needs an installation option or configuration we have not verified yet. No instance has been created.</p>}
    {source?.available && !installation && <div className="space-y-2">
      <select className={field + ' w-full'} aria-label="TRMNL installation choice" value={choice} disabled={busy || !!attempt.current} onChange={event => setChoice(event.target.value)}>
        <option value="">Choose installation option</option>
        {source.choices.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
      <button type="button" className={primary} disabled={busy || !choice} onClick={() => void run(prepare)}>{busy ? 'Preparing…' : 'Prepare test installation'}</button>
    </div>}
    {installation && <div className="space-y-2">
      <p className="text-sm">Status: {installation.state.replace(/_/g, ' ')}</p>
      {installation.state === 'setup_required' && <p className="text-sm text-[color:var(--fg-60)]">Additional configuration is needed{readiness?.blockingFields.length ? ': ' + readiness.blockingFields.join(', ') : ''}. Configuration inputs are not enabled yet.</p>}
      {['ready', 'setup_required'].includes(installation.state) && <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy} onClick={() => void run(signal => inspect(installation.id, signal))}>Check status</button>
        {installation.state === 'ready' && readiness?.ready && <button type="button" className={primary} disabled={busy} onClick={() => void run(async signal => {
          const result = await request<{ installation: Installation }>({ op: 'complete', installationId: installation.id }, signal)
          setInstallation(result.installation); clearAttempt()
        })}>Complete test installation</button>}
        <button type="button" className={button} disabled={busy} onClick={() => void run(async signal => {
          await request({ op: 'cancel', installationId: installation.id }, signal)
          setInstallation({ ...installation, state: 'cancelled' }); clearAttempt()
        })}>Cancel pending setup</button>
      </div>}
      {installation.state === 'completed' && installation.instanceId && <InstancePreview key={installation.instanceId} instanceId={installation.instanceId} />}
    </div>}
    {error && <p role="alert" className="text-sm text-[color:var(--fg-60)]">{error}</p>}
  </div>
}

export default function TrmnlEngineeringLab() {
  const [instances, setInstances] = useState<Instance[]>([])
  const [selected, setSelected] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  async function load() {
    if (current.current) return
    const abort = new AbortController()
    current.current = abort
    setBusy(true); setError(null)
    try {
      const response = await request<{ instances: Instance[] }>({ op: 'instances' }, abort.signal)
      setInstances(response.instances); setLoaded(true)
      if (!response.instances.some(instance => String(instance.id) === selected)) setSelected('')
    } catch (error) { if (!abort.signal.aborted) setError(message(error)) }
    finally {
      if (current.current === abort) current.current = null
      if (!abort.signal.aborted) setBusy(false)
    }
  }

  return <section className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">My test plugins</h2>
      <button type="button" className={button} disabled={busy} onClick={() => void load()}>{busy ? 'Loading…' : loaded ? 'Refresh list' : 'Load test instances'}</button>
    </div>
    {error && <p role="alert" className="text-sm text-[color:var(--fg-60)]">{error}</p>}
    {loaded && !instances.length && <p className="text-sm text-[color:var(--fg-60)]">No configured plugins in the test account yet.</p>}
    {instances.length > 0 && <select aria-label="Configured TRMNL test instance" value={selected} className={field + ' w-full'} onChange={event => setSelected(event.target.value)}>
      <option value="">Select a plugin</option>
      {instances.map(instance => <option key={instance.id} value={String(instance.id)}>{instance.name}</option>)}
    </select>}
    {!!selected && <InstancePreview key={selected} instanceId={Number(selected)} />}
  </section>
}
