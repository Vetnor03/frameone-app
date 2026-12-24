import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/** Hard gate for the read-only catalog proof of concept. */
export async function canAccessTrmnlCatalogTest() {
  const allowedUserId = process.env.TRMNL_CATALOG_TEST_USER_ID?.trim()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!allowedUserId || !url || !key) return false
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {}, // Read-only. Existing auth middleware owns cookie refresh.
      },
    })
    // Validate with auth service, never trust a client-supplied user id.
    const { data, error } = await supabase.auth.getUser()
    return !error && data.user?.id === allowedUserId
  } catch {
    return false
  }
}
