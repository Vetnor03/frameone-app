import { createHash } from 'node:crypto'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { firmwareVersionForDevice, isNewerFirmware, firmwareFileName } from '../app/lib/device/firmwareRelease.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(join(root, path), 'utf8')
const firmware = read('frame/src/frame_v2.5.1.ino')
const updater = read('frame/src/network/FirmwareUpdater.cpp')
const route = read('app/api/device/firmware/route.ts')
const stable = route.match(/const LATEST_VERSION = '(v[\d.]+)'/)?.[1]

test('old devices discover stable firmware without downgrade or unsafe version strings', () => {
  assert.equal(isNewerFirmware('v2.7.5', 'v2.7.6'), true)
  assert.equal(isNewerFirmware('2.7.6', 'v2.7.6'), false)
  assert.equal(isNewerFirmware('v2.7.10', 'v2.7.6'), false)
  assert.equal(isNewerFirmware('v3.0.0', 'v2.7.6'), false)
  assert.equal(isNewerFirmware(null, 'v2.7.6'), true)
  for (const bad of ['v2.7.5-evil', '2.07.5', 'abc', 'v2.7', '9999999999.0.0']) {
    assert.equal(isNewerFirmware(bad, 'v2.7.6'), false)
    assert.throws(() => firmwareFileName(bad))
  }
})

test('candidate discovery is limited to exact allowlisted frames and never downgrades stable', () => {
  const canary = { version: 'v2.7.7', deviceIds: ['frm_AABBCC112233'] }
  assert.equal(firmwareVersionForDevice('v2.7.6', 'frm_AABBCC112233', canary), 'v2.7.7')
  assert.equal(firmwareVersionForDevice('v2.7.6', 'frm_AABBCC112234', canary), 'v2.7.6')
  assert.equal(firmwareVersionForDevice('v2.7.6', null, canary), 'v2.7.6')
  assert.equal(firmwareVersionForDevice('v2.7.6', 'frm_AABBCC112233', null), 'v2.7.6')
  assert.equal(firmwareVersionForDevice('v2.7.8', 'frm_AABBCC112233', canary), 'v2.7.8')
  assert.equal(firmwareFileName('v2.7.6'), 'frame-2.7.6.bin')
  assert.match(route, /'Cache-Control': 'no-store, max-age=0'/)
})

test('every offered release references a valid ESP32-S3 application image for that exact version', () => {
  assert.ok(stable, 'stable release must be declared explicitly')
  const canaryDeclaration = route.match(/const CANARY_RELEASE: FirmwareCanary \| null = ([\s\S]*?)\n\n/)
  assert.ok(canaryDeclaration)
  const canary = canaryDeclaration[1].trim()
  const releases = [stable]
  if (canary !== 'null') {
    const version = canary.match(/version:\s*['"](v[\d.]+)['"]/)?.[1]
    assert.ok(version, 'canary release must explicitly name its version')
    releases.push(version)
  }
  for (const version of releases) {
    const image = readFileSync(join(root, 'public/firmware', firmwareFileName(version)))
    assert.equal(image[0], 0xe9, 'ESP application image magic')
    assert.equal(image.readUInt16LE(12), 9, 'ESP32-S3 target')
    assert.ok(image[1] > 0 && image[1] <= 16, 'valid segment count')
    assert.equal(image[23], 1, 'image must include appended SHA-256')
    // Conservative capacity for deployed Arduino min_spiffs OTA slots, also
    // smaller than the nominal Alfred 16 MB layout. Runtime verifies real slot.
    assert.ok(image.length <= 0x1e0000, 'image exceeds conservative OTA slot')
    let offset = 24
    let checksum = 0xef
    for (let i = 0; i < image[1]; i++) {
      assert.ok(offset + 8 <= image.length)
      const length = image.readUInt32LE(offset + 4)
      offset += 8
      assert.ok(offset + length <= image.length, 'truncated segment')
      for (let j = 0; j < length; j++) checksum ^= image[offset + j]
      offset += length
    }
    const checksumOffset = offset | 15
    assert.equal(image[checksumOffset], checksum, 'image checksum')
    const hashOffset = checksumOffset + 1
    assert.ok(image.length >= hashOffset + 32, 'missing image hash')
    assert.deepEqual(image.subarray(hashOffset, hashOffset + 32),
      createHash('sha256').update(image.subarray(0, hashOffset)).digest())
    assert.ok(image.includes(Buffer.from(version + '\0')), 'embedded firmware version differs')
  }
})

test('OTA independent of content deadline; only completed checks consume the day', () => {
  const check = firmware.slice(firmware.indexOf('static void runOtaCheckIfDue('),
    firmware.indexOf('static bool renderLoadedDashboard('))
  assert.match(check, /recordOtaAttempt\(now\)[\s\S]*FirmwareUpdater::loop\(\)/)
  assert.match(check, /CheckResult::UpToDate \|\|[\s\S]*CheckResult::Installed\) \{[\s\S]*markOtaCheckedToday\(day\)/)
  assert.match(check, /CheckResult::Installed\) \{[\s\S]*ESP\.restart\(\)/)
  assert.doesNotMatch(check, /\b(draw\w*|renderSmartDashboard|ensureDisplay)\s*\(/)
  const setup = firmware.slice(firmware.indexOf('run_normal_sync:'))
  assert.ok(setup.indexOf('runOtaCheckIfDue(batt, pwr)') < setup.indexOf('if (!normalSyncDue)'))
  assert.match(firmware, /g_powerSaverMode && WiFi\.isConnected\(\) && DeviceIdentity::hasToken\(\)[\s\S]*OtaSchedule::nextDailyWake\(now\)/)
  assert.match(updater, /esp_ota_get_next_update_partition\(nullptr\)/)
  assert.match(updater, /Update\.abort\(\)/)
  assert.match(updater, /Update\.end\([\s\S]*Update\.isFinished\(\)/)
})

test('native C++ OTA schedule: retry survives day completion, safe power and daily window', t => {
  const compiler = spawnSync('g++', ['--version'])
  if (compiler.error?.code === 'ENOENT') return t.skip('g++ not installed')
  assert.equal(compiler.status, 0)
  const dir = mkdtempSync(join(tmpdir(), 'remind-ota-'))
  try {
    const cpp = join(dir, 'test.cpp')
    writeFileSync(cpp, `
#include "OtaSchedule.h"
#include <cassert>
#include <cmath>
int main() {
  using namespace OtaSchedule;
  const uint32_t now = 1798596000;
  assert(!isDue(0, 2, false, false, 0));
  assert(!isDue(now, 1, false, false, 0));
  assert(isDue(now, 2, false, false, 0));
  assert(!isDue(now, 2, true, false, 0));
  assert(isDue(now, 1, true, true, 0));
  assert(!isDue(now, 2, false, true, now + 1800));
  assert(isDue(now, 1, true, false, now));
  assert(isDue(now, 2, false, false, now + 999999));
  assert(nextFailureCount(0) == 1 && nextFailureCount(2) == 3 && nextFailureCount(255) == 3);
  assert(retryDelaySeconds(1) == 1800 && retryDelaySeconds(2) == 7200 && retryDelaySeconds(3) == 21600);
  assert(safePower(true, false, false, false, 30, 3.65f, 30, 3.65f));
  assert(!safePower(true, false, false, false, 29, 4.0f, 30, 3.65f));
  assert(!safePower(true, false, false, false, 90, 3.64f, 30, 3.65f));
  assert(!safePower(true, false, false, false, 90, NAN, 30, 3.65f));
  assert(!safePower(true, false, false, false, 101, 4.0f, 30, 3.65f));
  assert(safePower(true, true, false, false, 0, 0.0f, 30, 3.65f));
  assert(!safePower(true, true, false, true, 100, 4.2f, 30, 3.65f));
  assert(!safePower(false, true, false, false, 100, 4.2f, 30, 3.65f));
  assert(!safePower(true, true, true, false, 100, 4.2f, 30, 3.65f));
  // UTC midnight, pre-window, and exact boundary must not skip or loop.
  struct tm day{}; day.tm_year = 126; day.tm_mon = 11; day.tm_mday = 30;
  time_t midnight = mktime(&day);
  assert(nextDailyWake(0) == 0);
  assert(nextDailyWake(midnight) == midnight + 7200);
  assert(nextDailyWake(midnight + 7199) == midnight + 7200);
  assert(nextDailyWake(midnight + 7200) == midnight + 86400 + 7200);
}
`)
    const exe = join(dir, 'ota-test')
    const compile = spawnSync('g++', ['-std=c++11', '-Wall', '-Wextra', '-Werror',
      '-I', join(root, 'frame/src/network'), cpp, '-o', exe], { encoding: 'utf8' })
    assert.equal(compile.status, 0, compile.stderr)
    const run = spawnSync(exe, [], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } })
    assert.equal(run.status, 0, run.stderr)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
