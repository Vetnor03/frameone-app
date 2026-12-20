import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_PRESET_ID, DEFAULT_PRESET_ASSIGNMENTS, defaultPresetLayout, orderedLayoutItems, customPhysicalPayload, supportsPhysicalCustomLayout } from '../app/lib/customLayouts.mjs'
import { readLaunchPreview, writeLaunchPreview } from '../app/lib/launchPreviewCache.mjs'

test('Layout 1 covers all 16 tiles once, uses exact module assignments and is physically renderable', () => {
  const preset = defaultPresetLayout('frame-1234', 'user-1234')
  const payload = customPhysicalPayload(preset, DEFAULT_PRESET_ASSIGNMENTS)
  assert.equal(payload.layout, 'custom')
  assert.equal(payload.custom_layout_id, DEFAULT_PRESET_ID)
  assert.deepEqual(payload.cells, [
    { slot: 0, col: 0, row: 0, colSpan: 2, rowSpan: 1, module: 'date' },
    { slot: 1, col: 2, row: 0, colSpan: 2, rowSpan: 2, module: 'news' },
    { slot: 2, col: 0, row: 1, colSpan: 2, rowSpan: 3, module: 'reminders' },
    { slot: 3, col: 2, row: 2, colSpan: 2, rowSpan: 2, module: 'weather' },
  ])
  assert.equal(supportsPhysicalCustomLayout(payload.cells).valid, true)
  const tiles = Array(16).fill(0)
  for (const cell of payload.cells) {
    for (let row = cell.row; row < cell.row + cell.rowSpan; row++)
      for (let col = cell.col; col < cell.col + cell.colSpan; col++) tiles[row * 4 + col]++
  }
  assert.deepEqual(tiles, Array(16).fill(1))
})

test('new immutable Layout 1 leads the picker, legacy choices remain selectable', () => {
  const preset = defaultPresetLayout('frame-1234', 'user-1234')
  assert.deepEqual(orderedLayoutItems([preset]).map(item => item.id), [
    DEFAULT_PRESET_ID, 'built-in:pyramid', 'built-in:square', 'built-in:full', 'built-in:default', 'add-layout',
  ])
  assert.deepEqual(orderedLayoutItems([]).map(item => item.id), [
    'built-in:default', 'built-in:pyramid', 'built-in:square', 'built-in:full', 'add-layout',
  ])
})

test('launch cache restores the same preset geometry and assignments, not legacy Default', () => {
  const values = new Map()
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
  const deviceId = 'frame-1234', userId = 'user-1234'
  const preset = defaultPresetLayout(deviceId, userId)
  const payload = customPhysicalPayload(preset, DEFAULT_PRESET_ASSIGNMENTS)
  assert.equal(writeLaunchPreview(storage, userId, deviceId, payload, preset), true)
  const { preview } = readLaunchPreview(storage, userId)
  assert.equal(preview.layout, 'custom')
  assert.equal(preview.custom_layout_id, DEFAULT_PRESET_ID)
  assert.deepEqual(preview.cells, payload.cells)
  assert.deepEqual(preview.customLayout.cells, preset.cells)
})
