import type { CatalogKind } from './catalog.mjs'
export type PreviewSize = 'markup_full' | 'markup_half_horizontal' | 'markup_half_vertical' | 'markup_quadrant'
export const PREVIEW_SIZES: PreviewSize[]
export type InstallSource = { name: string; kind: 'official' | 'recipe'; revision: string | null; choices: { id: string; label: string }[]; available: boolean; reason: string | null }
export type Installation = { id: string; state: 'setup_required' | 'ready' | 'completed' | 'cancelled' | 'expired' | 'removed'; instanceId: number | null; expiresAt: string }
export type Readiness = { ready: boolean; blockingFields: string[] }
export type Instance = { id: number; name: string }
export type Preview = { status: 'pending' } | { status: 'complete'; width: number; height: number; previewBase64: string }
export type EngineeringRequest =
  | { op: 'instances' }
  | { op: 'source'; kind: CatalogKind; id: number }
  | { op: 'prepare'; kind: CatalogKind; id: number; revision: string; choiceId: string; idempotencyKey: string }
  | { op: 'installation' | 'complete' | 'cancel'; installationId: string }
  | { op: 'preview_start'; instanceId: number; size: PreviewSize }
  | { op: 'preview_poll'; instanceId: number; jobId: string }
export function parseEngineeringRequest(raw: unknown): EngineeringRequest
export function normalizeInstallSource(raw: unknown, kind: CatalogKind, id: number): InstallSource
export function normalizePreview(raw: unknown, jobId: string): Preview
export function runEngineeringOperation(input: unknown, options: { token?: string; accountId: number; fetchImpl?: typeof fetch }): Promise<unknown>
