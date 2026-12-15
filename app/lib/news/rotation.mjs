// The physical frame has 14 slots. Keep NRK's editorial list intact in storage
// and attach a shared rotation cursor to the first cached item, not a new schema.
const FRAME_LIMIT = 14
export const NEWS_ROTATION_MS = 60 * 60_000

export function attachNewsRotation(items, previous, now = Date.now()) {
  const ids = items.slice(0, FRAME_LIMIT).map(item => item.id)
  const oldIds = previous.slice(0, FRAME_LIMIT).map(item => item.id)
  const oldSet = new Set(oldIds)
  const additions = ids.filter(id => !oldSet.has(id))
  const candidate = previous[0]?.rotation
  const valid = candidate && Array.isArray(candidate.ids) &&
    candidate.ids.length === oldIds.length &&
    new Set(candidate.ids).size === oldIds.length &&
    candidate.ids.every(id => oldSet.has(id)) &&
    Number.isInteger(candidate.cursor) && candidate.cursor >= 0 &&
    candidate.cursor < candidate.ids.length &&
    Number.isFinite(candidate.advancedAt) && candidate.advancedAt <= now
  let order = ids
  let cursor = 0
  let advancedAt = now
  if (ids.length && additions.length) {
    // Newly encountered headlines get the first positions, regardless of their
    // position in the editorial feed. The rest keep NRK's relative order.
    order = [...additions, ...ids.filter(id => oldSet.has(id))]
  } else if (ids.length && valid) {
    const current = candidate.ids[candidate.cursor]
    const kept = new Set(ids)
    order = candidate.ids.filter(id => kept.has(id))
    // If the displayed headline disappeared, continue at the next surviving one.
    const next = Array.from({ length: candidate.ids.length }, (_, i) =>
      candidate.ids[(candidate.cursor + i) % candidate.ids.length]).find(id => kept.has(id))
    cursor = Math.max(0, order.indexOf(next))
    advancedAt = candidate.advancedAt
    if (current !== next || now - advancedAt >= NEWS_ROTATION_MS) {
      if (current === next && order.length > 1) cursor = (cursor + 1) % order.length
      advancedAt = now
    }
  } else if (ids.length > 1 && oldIds.length) {
    // Existing deployment: yesterday's first story has already been displayed.
    const first = ids.indexOf(oldIds[0])
    cursor = first < 0 ? 0 : (first + 1) % ids.length
  }
  // Do not persist rotation metadata on every article or change editorial order.
  return items.map((item, index) => {
    const { rotation: _previousRotation, ...source } = item
    return index === 0 ? { ...source, rotation: { ids: order, cursor, advancedAt } } : source
  })
}

export function rotatedNewsItems(items) {
  const rotation = items[0]?.rotation
  const pool = items.slice(0, FRAME_LIMIT)
  if (!rotation || !Array.isArray(rotation.ids) || !Number.isInteger(rotation.cursor) ||
      rotation.cursor < 0 || rotation.cursor >= pool.length ||
      rotation.ids.length !== pool.length || new Set(rotation.ids).size !== pool.length) return pool
  const byId = new Map(pool.map(item => [item.id, item]))
  if (!rotation.ids.every(id => byId.has(id))) return pool
  const order = rotation.ids.map(id => byId.get(id))
  return [...order.slice(rotation.cursor), ...order.slice(0, rotation.cursor)]
}
