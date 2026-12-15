export type NewsRotation = { ids: string[]; cursor: number; advancedAt: number }
export const NEWS_ROTATION_MS: number
export function attachNewsRotation<T extends { id: string; rotation?: NewsRotation }>(items: T[], previous: T[], now?: number): T[]
export function rotatedNewsItems<T extends { id: string; rotation?: NewsRotation }>(items: T[]): T[]
