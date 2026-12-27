import 'server-only'

export function engineeringContentConfig() {
  if (process.env.VERCEL_ENV === 'production') return null
  if (process.env.TRMNL_CONTENT_TEST_ENABLED !== 'true') return null
  const token = process.env.TRMNL_CONTENT_TEST_TOKEN?.trim()
  const accountId = Number(process.env.TRMNL_CONTENT_TEST_ACCOUNT_ID)
  if (!token || !Number.isSafeInteger(accountId) || accountId <= 0) return null
  return { token, accountId }
}
