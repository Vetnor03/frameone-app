import { NextRequest, NextResponse } from 'next/server'
import { firmwareFileName, firmwareVersionForDevice, isNewerFirmware, type FirmwareCanary } from '@/app/lib/device/firmwareRelease'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const LATEST_VERSION = 'v2.7.6'
const FIRMWARE_BASE_URL = 'https://re-mind.no/firmware'
// Disabled until an exact, verified candidate image is checked in and the
// owner has approved a one-frame OTA test. Never promote the canary implicitly.
const CANARY_RELEASE: FirmwareCanary | null = null

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const deviceId = searchParams.get('device_id')
  const currentVersion = searchParams.get('current_version')
  const latestVersion = firmwareVersionForDevice(LATEST_VERSION, deviceId, CANARY_RELEASE)
  const updateAvailable = isNewerFirmware(currentVersion, latestVersion)

  // Existing v2.7.x clients already call this endpoint. Log the offer, not an
  // installation claim. Bound public query values to avoid arbitrary log text.
  const knownDeviceId = deviceId && /^frm_[A-Fa-f0-9]{12}$/.test(deviceId) ? deviceId : null
  if (knownDeviceId) {
    console.info('[device/firmware] manifest', {
      device_id: knownDeviceId,
      current_version: currentVersion && /^v?\d{1,9}\.\d{1,9}\.\d{1,9}$/i.test(currentVersion) ? currentVersion : null,
      latest_version: latestVersion,
      update_available: updateAvailable,
    })
  }

  // Keep the original response shape for all deployed clients, including
  // those with the 512-byte ArduinoJson manifest buffer.
  return NextResponse.json({
    latest_version: latestVersion,
    update_available: updateAvailable,
    url: `${FIRMWARE_BASE_URL}/${firmwareFileName(latestVersion)}`,
    device_id: deviceId,
    current_version: currentVersion,
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
