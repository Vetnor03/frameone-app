export type FirmwareCanary = {
  version: string
  deviceIds: readonly string[]
}

function parseVersion(value: string | null): [number, number, number] | null {
  const match = /^v?(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/i.exec(value?.trim() ?? '')
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

export function isNewerFirmware(current: string | null, latest: string): boolean {
  const offered = parseVersion(latest)
  if (!offered) return false
  // Retain the existing no-current-version discovery response.
  if (!current?.trim()) return true
  const installed = parseVersion(current)
  if (!installed) return false
  for (let i = 0; i < 3; i++) {
    if (offered[i] !== installed[i]) return offered[i] > installed[i]
  }
  return false
}

// The firmware endpoint has historically been public. This is rollout scope,
// not an authorization boundary; it limits normal device discovery to a test
// device without ever downgrading or affecting the rest of the pilot fleet.
export function firmwareVersionForDevice(
  stable: string, deviceId: string | null, canary: FirmwareCanary | null,
): string {
  if (deviceId && /^frm_[A-Fa-f0-9]{12}$/.test(deviceId) && canary &&
      canary.deviceIds.includes(deviceId) && isNewerFirmware(stable, canary.version)) {
    return canary.version
  }
  return stable
}

export function firmwareFileName(version: string): string {
  if (!parseVersion(version)) throw new Error('Invalid firmware release version')
  return 'frame-' + version.trim().replace(/^v/i, '') + '.bin'
}
