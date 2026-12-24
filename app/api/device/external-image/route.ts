import { createClient } from '@supabase/supabase-js'
import { buildDemoInkPlane, isCellGeometry } from '@/app/lib/externalImage/inkPlane.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'private, no-store, max-age=0' }
const errorResponse = (status: number) => new Response(null, { status, headers })

// Provider-free test endpoint. Must be explicitly enabled for exactly one
// engineering device. It is not a production plugin/installation endpoint.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const deviceId = params.get('device_id') || ''
  const allowedDeviceId = process.env.EXTERNAL_IMAGE_TEST_DEVICE_ID
  if (!allowedDeviceId || deviceId !== allowedDeviceId) return errorResponse(404)
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return errorResponse(401)
  const width = Number(params.get('width'))
  const height = Number(params.get('height'))
  const slotRaw = params.get('slot')
  const slot = Number(slotRaw)
  const theme = params.get('theme')
  if (!isCellGeometry(width, height) || slotRaw === null || !Number.isInteger(slot) || slot < 0 || slot > 15 ||
      (theme !== 'light' && theme !== 'dark')) return errorResponse(400)

  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
    const { data, error } = await supabase.from('devices').select('device_token').eq('device_id', deviceId).maybeSingle()
    if (error || !data || data.device_token !== token) return errorResponse(401)
    const packet = buildDemoInkPlane(width, height, theme, slot)
    return new Response(packet, { headers: { ...headers, 'Content-Type': 'application/octet-stream', 'Content-Length': String(packet.length), 'Content-Encoding': 'identity' } })
  } catch {
    return errorResponse(503)
  }
}
