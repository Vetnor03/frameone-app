// A device owns its rotation independently of the upstream cache and app readers.
export const FRAME_NEWS_ROTATION_MS = 60 * 60_000

function pool(source) {
  if (source?.ok !== true || !Array.isArray(source.items)) return []
  const seen = new Set()
  return source.items.slice(0, 14).filter(item => {
    if (typeof item?.id !== 'string' || typeof item?.title !== 'string' || !item.title || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export function orderFrameNews(source, ids) {
  const items = pool(source)
  if (!items.length || !Array.isArray(ids)) return source
  const byId = new Map(items.map(item => [item.id, item]))
  const ordered = [...new Set(ids)].map(id => byId.get(id)).filter(Boolean)
  const used = new Set(ordered.map(item => item.id))
  return { ...source, items: [...ordered, ...items.filter(item => !used.has(item.id))] }
}

export function nextFrameNews(source, previous, now = Date.now()) {
  const items = pool(source)
  if (!items.length) return null
  const ids = items.map(item => item.id)
  const old = Array.isArray(previous?.ids) ? [...new Set(previous.ids.filter(id => typeof id === 'string'))] : []
  const last = Date.parse(previous?.advanced_at ?? '')
  const valid = old.length > 0 && Number.isFinite(last) && last <= now
  if (!valid) return { ids, advanced_at: new Date(now).toISOString() }
  const oldSet = new Set(old)
  const available = new Set(ids)
  const additions = ids.filter(id => !oldSet.has(id))
  const kept = old.filter(id => available.has(id))
  let order = [...additions, ...kept]
  let advanced = additions.length > 0 || order[0] !== old[0]
  if (!advanced && now - last >= FRAME_NEWS_ROTATION_MS && order.length > 1) {
    const firstTitle = items.find(item => item.id === order[0])?.title
    const next = order.findIndex((id, i) => i > 0 && items.find(item => item.id === id)?.title !== firstTitle)
    if (next > 0) {
      order = [...order.slice(next), ...order.slice(0, next)]
      advanced = true
    }
  }
  return { ids: order, advanced_at: advanced ? new Date(now).toISOString() : previous.advanced_at }
}
