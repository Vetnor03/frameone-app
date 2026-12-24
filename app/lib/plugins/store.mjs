import { geometryForSpans } from '../externalImage/inkPlane.mjs'

export const CELL_SHAPES = Object.freeze([
  { id: 'full', label: 'Full screen', columns: 4, rows: 4 },
  { id: 'wide', label: 'Wide half', columns: 4, rows: 2 },
  { id: 'tall', label: 'Tall half', columns: 2, rows: 4 },
  { id: 'quarter', label: 'Quarter', columns: 2, rows: 2 },
].map(shape => Object.freeze({ ...shape, ...geometryForSpans(shape.columns, shape.rows) })))

export function shapeForSpans(columns, rows) {
  return CELL_SHAPES.find(shape => shape.columns === columns && shape.rows === rows) ?? null
}

// The only matching render is one created specifically for that cell.
// Never substitute a full image when the requested size is missing.
export function previewForShape(plugin, shapeId) {
  const shape = CELL_SHAPES.find(item => item.id === shapeId)
  const preview = plugin?.previews?.find(item => item.shape === shapeId)
  if (!shape || !preview || preview.width !== shape.width || preview.height !== shape.height) return null
  return preview
}

export function firstPreview(plugin) {
  for (const shape of CELL_SHAPES) {
    const preview = previewForShape(plugin, shape.id)
    if (preview) return preview
  }
  return null
}

export function filterPlugins(plugins, { query = '', category = '', shape = '' } = {}) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return plugins.filter(plugin => {
    const searchText = [plugin.name, plugin.description, plugin.author, ...plugin.categories].join(' ').toLowerCase()
    return terms.every(term => searchText.includes(term)) &&
      (!category || plugin.categories.includes(category)) &&
      (!shape || Boolean(previewForShape(plugin, shape)))
  })
}
