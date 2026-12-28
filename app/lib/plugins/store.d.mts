export type ShapeId = 'full' | 'wide' | 'tall' | 'quarter'
export type CellShape = { id: ShapeId; label: string; columns: number; rows: number; width: number; height: number }
export type PluginPreview = { shape: ShapeId; width: number; height: number; pngBase64: string }
export type StorePlugin = {
  id: string
  name: string
  description: string
  author: string
  source: string
  license: string
  categories: string[]
  previews: PluginPreview[]
}
export const CELL_SHAPES: readonly CellShape[]
export function shapeForSpans(columns: number, rows: number): CellShape | null
export function previewForShape(plugin: StorePlugin, shapeId: string): PluginPreview | null
export function firstPreview(plugin: StorePlugin): PluginPreview | null
export function filterPlugins(plugins: StorePlugin[], filters?: { query?: string; category?: string; shape?: string }): StorePlugin[]
