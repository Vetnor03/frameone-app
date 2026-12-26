import type { SupabaseClient } from '@supabase/supabase-js'

function record(value: unknown): Record<string, unknown> {
  if (value === undefined || value === null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid frame settings')
  return value as Record<string, unknown>
}

/** Enable just this provider; do not change the layout or legacy source policy. */
export function withGoogleTasksEnabled(settings: unknown): Record<string, unknown> {
  const root = record(settings)
  const modules = record(root.modules)
  // Older settings may store integrations as an array of keyed records.
  // Preserve every entry rather than replacing that collection.
  const integrations = Array.isArray(modules.integrations)
    ? Object.fromEntries(modules.integrations.map(value => {
        const item = record(value)
        const key = String(item.key ?? item.name ?? '').trim().toLowerCase()
        if (!key) throw new Error('Invalid legacy integration settings')
        return [key, item]
      }))
    : record(modules.integrations)
  const config = record(integrations['google-tasks'])
  if (config.enabled === true && !Array.isArray(modules.integrations)) return root
  return {
    ...root,
    modules: {
      ...modules,
      integrations: { ...integrations, 'google-tasks': { ...config, enabled: true } },
    },
  }
}

export async function googleTasksFrameMember(supabase: SupabaseClient, userId: string, deviceId: string): Promise<boolean> {
  const { data, error } = await supabase.from('device_members')
    .select('role').eq('device_id', deviceId).eq('user_id', userId).maybeSingle()
  if (error) throw new Error('Could not verify frame membership')
  return !!data
}

/**
 * OAuth may return to a different browser tab/PWA, so persist the selected
 * frame's integration on the server. Never recreate an absent settings row.
 * A compare-and-swap prevents clobbering another settings edit in flight.
 */
export async function activateGoogleTasksForFrame(supabase: SupabaseClient, userId: string, deviceId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!await googleTasksFrameMember(supabase, userId, deviceId)) throw new Error('Frame membership required')
    const { data, error } = await supabase.from('device_settings')
      .select('settings_json,updated_at').eq('device_id', deviceId).maybeSingle()
    if (error || !data || !data.settings_json || !data.updated_at) throw new Error('Frame settings unavailable')
    const settings = withGoogleTasksEnabled(data.settings_json)
    if (settings === data.settings_json) return
    const saved = await supabase.from('device_settings').update({ settings_json: settings })
      .eq('device_id', deviceId).eq('updated_at', data.updated_at)
      .select('device_id').maybeSingle()
    if (saved.error) throw new Error('Could not enable Google Tasks on frame')
    if (saved.data) return
  }
  throw new Error('Frame settings changed while connecting Google Tasks')
}
