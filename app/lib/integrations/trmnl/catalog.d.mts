export type CatalogKind = 'plugin' | 'recipe'
export type CatalogItem = {
  id: number
  kind: CatalogKind
  name: string
  description: string
  categories: string[]
  author: string | null
  iconUrl: string | null
  screenshotUrl: string | null
  needsAuthorization: boolean
}
export type CatalogPage = { items: CatalogItem[]; nextCursor: string | null }
export type CatalogCategories = { categories: string[] }
export type CatalogQuery = { kind: CatalogKind | 'categories'; q: string; category: string; cursor: string | null }
export const PAGE_SIZE: number
export class TrmnlCatalogError extends Error { code: string; constructor(code: string) }
export function safeAssetUrl(value: unknown): string | null
export function parseCatalogQuery(searchParams: URLSearchParams): CatalogQuery
export function normalizeCatalogPage(payload: unknown, kind: CatalogQuery['kind']): CatalogPage | CatalogCategories
export function fetchCatalogPage(params: CatalogQuery, token?: string, fetchImpl?: typeof fetch): Promise<CatalogPage | CatalogCategories>

export function boundedJson(response: Response): Promise<unknown>
