import type { SupabaseClient } from '@supabase/supabase-js'
import { connectedReminderSourceUsers, type ReminderCellSource } from './reminderCellSources.mjs'
import { integrationActiveForPilot } from '@/app/lib/integrations/catalog'
import { familyWallAllowed } from '@/app/lib/integrations/familywall/server'
import { googleTasksAllowedForUser } from '@/app/lib/integrations/google-tasks/server'

// No credentials, event titles or account labels are returned. The caller must
// authorize frame membership (or use the already authorized device feed).
export async function loadConnectedReminderSourceUsers(supabase: SupabaseClient, memberIds: string[], deviceId: string) {
  const [accounts, local] = await Promise.all([
    memberIds.length
      ? supabase.from('user_integrations').select('provider,status,user_id,device_id').in('user_id', memberIds).eq('status', 'connected')
      : Promise.resolve({ data: [], error: null }),
    supabase.from('user_integrations').select('provider,status,user_id,device_id').eq('device_id', deviceId).eq('provider', 'edge-of-norway').eq('status', 'connected'),
  ])
  if (accounts.error) throw accounts.error
  if (local.error) throw local.error
  const users = connectedReminderSourceUsers([...(accounts.data || []), ...(local.data || [])], memberIds, deviceId)
  for (const [source, ids] of users) {
    if ((source === 'waste' || source === 'bonnetid') && !integrationActiveForPilot(source)) {
      users.delete(source)
      continue
    }
    const eligible = source === 'familywall' ? ids.filter(familyWallAllowed)
      : source === 'google-tasks' ? ids.filter(googleTasksAllowedForUser) : ids
    if (eligible.length) users.set(source, eligible)
    else users.delete(source)
  }
  return users
}

export function connectedReminderSourceKeys(users: Map<ReminderCellSource, string[]>, ordered: readonly ReminderCellSource[]) {
  return ordered.filter(source => source === 'remind' || users.has(source))
}
