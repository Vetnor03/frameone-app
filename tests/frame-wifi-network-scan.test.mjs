import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const portal = await readFile('frame/src/device/ProvisioningPortal.cpp', 'utf8')

test('the frame scans before opening the password-free setup AP and can scan again in the portal', () => {
  assert.match(portal, /WiFi\.mode\(WIFI_STA\)/)
  assert.match(portal, /WiFi\.setAutoReconnect\(false\)/)
  assert.match(portal, /WiFi\.scanNetworks\(false, false\)/)
  assert.ok(portal.indexOf('scanNearbyNetworks(scannedNetworks);') < portal.indexOf('WiFi.softAP(apSsid.c_str(), nullptr'))
  assert.match(portal, /server\.on\("\/scan", HTTP_GET[\s\S]*scanNearbyNetworks\(scannedNetworks\)/)
})

test('scan results are deduplicated and sorted by strongest signal first', () => {
  assert.match(portal, /network\.ssid == ssid/)
  assert.match(portal, /return a\.rssi > b\.rssi/)
})

test('scan results do not consume persistent DRAM', () => {
  assert.doesNotMatch(portal, /static std::vector<ScannedNetwork> scannedNetworks/)
  assert.match(portal, /std::vector<ScannedNetwork> scannedNetworks;\s*scanNearbyNetworks\(scannedNetworks\);/)
})

test('the portal selects a detected SSID and retains a hidden-network fallback', () => {
  assert.match(portal, /type='radio' name='ssid'/)
  assert.match(portal, />Enter hidden network</)
  assert.match(portal, /name='manual_ssid'/)
  assert.match(portal, /if \(ssid\.length\(\) == 0\) ssid = server\.arg\("ssid"\)/)
})
