export const PANEL_WIDTH: number
export const PANEL_HEIGHT: number
export const HEADER_BYTES: number
export const CELL_INSET: number
export type InkTheme = 'light' | 'dark'
export function geometryForSpans(columns: number, rows: number): {width:number;height:number} | null
export function isCellGeometry(width: number, height: number): boolean
export function crc32(bytes: Uint8Array): number
export function encodeInkPlane(input: {width:number;height:number;theme:InkTheme;ink:Uint8Array}): Uint8Array<ArrayBuffer>
export function buildDemoInkPlane(width: number,height: number,theme: InkTheme,slot: number): Uint8Array<ArrayBuffer>
