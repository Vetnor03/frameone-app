import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const device_id = url.searchParams.get('device_id')

    if (!device_id) {
      return NextResponse.json({ error: 'Missing device_id' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data, error } = await supabase.rpc('device_pair_status', { p_device_id: device_id })
    const row = Array.isArray(data) ? data[0] : data
    if (error || !row) {
      return NextResponse.json({ error: 'Could not retrieve pair status' }, { status: 500 })
    }

    return NextResponse.json(row)
  } catch {
    return NextResponse.json({ error: 'Could not retrieve pair status' }, { status: 500 })
  }
}
