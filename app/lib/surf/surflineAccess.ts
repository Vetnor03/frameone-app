import { authenticatePhysicalDevice, authenticateUserForDevice, deviceIdFrom } from '@/app/lib/device/updateStateAuth'

/** Experimental release is OFF until live API and usage rights are verified. */
export function surflineExperimentEnabled() {
  return process.env.SURFLINE_INTERNAL_EXPERIMENT === '1'
}

export async function surflineEnabledForRequest(req: Request, deviceId: string): Promise<boolean> {
  if (!surflineExperimentEnabled() || !deviceIdFrom(deviceId)) return false
  try {
    const user = await authenticateUserForDevice(req, deviceId)
    const auth = 'error' in user ? await authenticatePhysicalDevice(req, deviceId) : user
    if ('error' in auth) return false
    const { data, error } = await auth.supabase.from('device_settings')
      .select('settings_json').eq('device_id', deviceId).maybeSingle()
    return !error && data?.settings_json?.modules?.integrations?.surfline?.enabled === true
  } catch {
    return false
  }
}
