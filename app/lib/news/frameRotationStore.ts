import type { SupabaseClient } from '@supabase/supabase-js'
import { nextFrameNews, orderFrameNews, type FrameNewsCursor } from './frameRotation.mjs'

type StoredCursor = FrameNewsCursor & { revision: number }
type Feed = 'top' | 'latest'

async function readCursor(db: SupabaseClient, deviceId: string, feed: Feed): Promise<StoredCursor | null> {
  const { data, error } = await db.from('device_news_rotation').select('ids, advanced_at, revision')
    .eq('device_id', deviceId).eq('feed', feed).maybeSingle()
  if (error) throw error
  return data as StoredCursor | null
}

// Only the authenticated physical render-state advances this cursor.
// Mirror and full News tab requests never advance it.
export async function physicalFrameNews(db: SupabaseClient, deviceId: string, source: unknown, now = Date.now()): Promise<unknown> {
  const raw = source as { ok?: boolean; feed?: string } | null
  if (raw?.ok !== true) return source
  const feed: Feed = raw.feed === 'latest' ? 'latest' : 'top'
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const previous = await readCursor(db, deviceId, feed)
      const next = nextFrameNews(source, previous, now)
      if (!next) return source
      if (previous && next.advanced_at === previous.advanced_at && JSON.stringify(next.ids) === JSON.stringify(previous.ids)) {
        return orderFrameNews(source, previous.ids)
      }
      const row = { device_id: deviceId, feed, ...next, revision: (previous?.revision ?? 0) + 1 }
      const result = previous
        ? await db.from('device_news_rotation').update(row).eq('device_id', deviceId).eq('feed', feed)
          .eq('revision', previous.revision).select('ids').maybeSingle()
        : await db.from('device_news_rotation').upsert(row, { onConflict: 'device_id,feed', ignoreDuplicates: true })
          .select('ids').maybeSingle()
      if (result.error) throw result.error
      if (result.data) return orderFrameNews(source, next.ids)
      // Another physical request won the compare-and-swap. Re-read its cursor.
    }
    const winner = await readCursor(db, deviceId, feed)
    return orderFrameNews(source, winner?.ids)
  } catch (error) {
    console.warn('[news] device rotation unavailable', error instanceof Error ? error.message : 'database error')
    return source
  }
}

export async function mirrorFrameNews<T>(db: SupabaseClient, deviceId: string, feed: Feed, source: T): Promise<T> {
  try {
    return orderFrameNews(source, (await readCursor(db, deviceId, feed))?.ids)
  } catch {
    return source
  }
}
