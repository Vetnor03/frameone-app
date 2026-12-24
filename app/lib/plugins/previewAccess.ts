import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/** Independent store preview is off by default and available to one test user. */
export async function canAccessPluginStorePreview() {
  if (process.env.PLUGIN_STORE_TEST_ENABLED !== 'true') return false
  const userId = process.env.PLUGIN_STORE_TEST_USER_ID?.trim()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!userId || !url || !key) return false
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(url, key, {
      cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
    })
    const { data, error } = await supabase.auth.getUser()
    return !error && data.user?.id === userId
  } catch {
    return false
  }
}
