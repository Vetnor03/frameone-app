import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, unknown>

export async function readGrocerySuggestions(db: SupabaseClient, deviceIds: string[], limit: number): Promise<Row[]> {
  if (!deviceIds.length) return []
  const { data, error } = await db.from('grocery_recipe_suggestions')
    .select('device_id,recipe_id,name:recipe_name,missing:missing_core_ingredients,score:match_score')
    .in('device_id', deviceIds)
    .order('match_score', { ascending: false })
    .order('matched_core_count', { ascending: false })
    .order('recipe_name')
    .order('recipe_id')
    .limit(limit)

  // Older installations store expiring suggestions in a table instead of a computed view.
  if (error?.code === '42703') {
    const legacy = await db.from('grocery_recipe_suggestions')
      .select('name,missing,score,updated_at,created_at,expires_at')
      .in('device_id', deviceIds)
      .order('score', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(limit)
    if (legacy.error) console.error('Legacy grocery suggestions unavailable', legacy.error.code)
    return legacy.error ? [] : legacy.data ?? []
  }
  if (error) {
    console.error('Grocery suggestions unavailable', error.code)
    return []
  }
  if (!data?.length) return []

  // The live view cross joins devices with all active recipes. A device filter
  // alone does not establish that the recipe belongs to that device.
  const { data: recipes, error: scopeError } = await db.from('grocery_recipes')
    .select('id,device_id')
    .in('id', [...new Set(data.map(row => row.recipe_id))])
    .eq('is_active', true)
  if (scopeError) {
    console.error('Grocery recipe scope unavailable', scopeError.code)
    return []
  }
  const owners = new Map((recipes ?? []).map(row => [row.id, row.device_id] as const))
  return data.filter(row => {
    const owner = owners.get(row.recipe_id)
    return deviceIds.includes(row.device_id) && (owner === null || (typeof owner === 'string' && deviceIds.includes(owner)))
  })
}
