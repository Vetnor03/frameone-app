export type FrameNewsCursor = { ids: string[]; advanced_at: string }
export const FRAME_NEWS_ROTATION_MS: number
export function orderFrameNews<T>(source: T, ids: unknown): T
export function nextFrameNews(source: unknown, previous: FrameNewsCursor | null, now?: number): FrameNewsCursor | null
