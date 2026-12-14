import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { physicalModuleDeadlines, physicalRenderManifest, selectPhysicalCells, buildContentRequestPlan } from '../app/lib/device/contentSignature.mjs'
import { affectedModulesSince } from '../app/lib/device/contentRevision.mjs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const firmware = read('frame/src/frame_v2.5.1.ino')
const smart = read('frame/src/core/SmartRefresh.cpp')
const display = read('frame/src/display/DisplayCore.cpp')
const revisionRoute = read('app/api/device/content-revision/route.ts')
const renderRoute = read('app/api/device/render-state/route.ts')
const revisionMigration = read('supabase/migrations/20260906190000_frame_content_revisions.sql')
const frameConfigBuilder = read('app/api/device/frame-config/builder.ts')
const frameConfigHeader = read('frame/src/core/FrameConfig.h')
const frameConfigSource = read('frame/src/core/FrameConfig.cpp')
const weatherModule = read('frame/src/modules/ModuleWeather.cpp')

test('cheap production revision endpoint uses only indexed ledgers with no content fan-out', () => {
  assert.match(revisionRoute, /from\('frame_content_revisions'\)/)
  assert.match(revisionRoute, /from\('frame_content_revision_changes'\)/)
  assert.doesNotMatch(revisionRoute, /contentSignature|buildFrameConfigPayload|fetch\(|weather|surf|reminders|integration/i)
})

test('unchanged firmware revision does no config, source, or display work', () => {
  const branch = firmware.slice(firmware.indexOf('!revisionState.changed'), firmware.indexOf('} else {', firmware.indexOf('!revisionState.changed')))
  assert.doesNotMatch(branch, /fetchRenderState|fetchWithStatus|renderSmartDashboard/)
})

test('changed revisions selectively request affected modules', () => {
  assert.match(firmware, /fetchRenderState\(DeviceIdentity::getToken\(\), affected/)
  assert.match(renderRoute, /cells: selectPhysicalCells\(settings, requested\)/)
  assert.match(renderRoute, /settings: selectedSettings/)
})

test('selective render-state keeps canonical instance deadlines for unsuffixed default cells', () => {
  const settings = { cells: [
    { module: 'date', col: 0, row: 0, w: 400, h: 120 },
    { module: 'surf', col: 0, row: 1, w: 400, h: 240 },
    { module: 'weather', col: 2, row: 1, w: 400, h: 240 },
    { module: 'weather:2', col: 2, row: 0, w: 400, h: 120 },
    { module: 'news', col: 0, row: 3, w: 400, h: 120 },
    { module: 'ski', col: 2, row: 3, w: 400, h: 120 },
  ], modules: { weather: [{ id: 1 }, { id: 2 }], surf: [{ id: 1 }], ski: [{ id: 1 }] }, powerSaver: true }
  const requested = new Set(['surf:1', 'weather:1'])
  const selected = { ...settings, cells: selectPhysicalCells(settings, requested) }
  assert.deepEqual(selected.cells.map(c => c.module), ['surf', 'weather'])
  const now = Date.parse('2026-12-14T13:00:00Z')
  const manifest = physicalRenderManifest({ settings: selected, sources: {}, now })
  assert.deepEqual(manifest.map(m => m.key).sort(), ['surf:1', 'weather:1'])
  assert.ok(manifest.every(m => m.deadlines.some(d => d.at > now)))
  assert.deepEqual(selectPhysicalCells(settings, new Set(['weather:2'])).map(c => c.module), ['weather:2'])
  assert.deepEqual(selectPhysicalCells(settings, new Set(['weather'])).map(c => c.module), ['weather', 'weather:2'])
  assert.deepEqual(selectPhysicalCells(settings, new Set(['ski:1'])).map(c => c.module), ['ski'])
  assert.deepEqual(selectPhysicalCells(settings, new Set(['news'])).map(c => c.module), ['news'])
  assert.deepEqual(selectPhysicalCells(settings, new Set(['weather:3'])), [])
  assert.deepEqual(selectPhysicalCells(settings, new Set(['all'])), settings.cells)
  const plan = buildContentRequestPlan({ settings: selected, deviceId: 'test-frame', origin: 'https://example.test', now, refreshModules: requested })
  assert.deepEqual([...plan.refs.keys()].sort(), ['surf:1', 'weather:1'])
})

test('real reminder/date/countdown and source deadlines are in production manifest', () => {
  const settings = { cells: [
    { module: 'reminders', col: 0, row: 0, w: 400, h: 240 },
    { module: 'date', col: 2, row: 0, w: 400, h: 240 },
    { module: 'weather:1', col: 0, row: 2, w: 400, h: 240 },
    { module: 'surf:1', col: 2, row: 2, w: 400, h: 240 },
  ], modules: { weather: [{ id: 1, refresh: 1_800_000 }], surf: [{ id: 1, refresh: 1_800_000 }] } }
  const now = Date.parse('2026-09-06T07:05:00Z')
  const sources = { reminders: { items: [
    { title: 'Morning', occurrence_date: '2026-09-06', display_date: 'Today', days_until: 0, is_overdue: false, display_time: '10:00' },
    { title: 'Afternoon', occurrence_date: '2026-09-06', display_date: 'Today', days_until: 0, is_overdue: false, display_time: '15:00' },
    { title: 'Later', occurrence_date: '2026-09-06', display_date: 'Today', days_until: 0, is_overdue: false, display_time: '16:00' },
  ] } }
  const deadlines = physicalModuleDeadlines({ settings, sources, now })
  assert.equal(deadlines.reminders.filter((d) => d.reason === 'reminder_boundary').length, 3)
  assert.ok(deadlines.reminders.every((d) => d.type === 'hard'))
  assert.equal(deadlines.date[0].type, 'hard')
  assert.equal(deadlines['weather:1'][0].type, 'soft')
  assert.equal(deadlines['weather:1'].find((d) => d.reason === 'source_freshness').at, Math.ceil((now + 3 * 60 * 60_000 - 15 * 60_000) / (3 * 60 * 60_000)) * (3 * 60 * 60_000))
  assert.equal(deadlines['surf:1'].find((d) => d.reason === 'source_freshness').at, Math.ceil((now + 3 * 60 * 60_000 - 15 * 60_000) / (3 * 60 * 60_000)) * (3 * 60 * 60_000))
  const laterAdded = { reminders: { items: [...sources.reminders.items, { occurrence_date: '2026-09-06', due_time: '17:00' }] } }
  assert.equal(physicalModuleDeadlines({ settings, sources: laterAdded, now }).reminders[0].at, deadlines.reminders[0].at)
})

test('Weather and Surf share power-efficient three-hour source windows', () => {
  const settings = { cells: [
    { module: 'weather:1', col: 0, row: 0, w: 400, h: 240 },
    { module: 'surf:1', col: 2, row: 0, w: 400, h: 240 },
  ], modules: {} }
  const now = Date.parse('2026-09-06T07:05:00Z')
  const deadlines = physicalModuleDeadlines({ settings, sources: {}, now })
  assert.equal(deadlines['weather:1'].find((d) => d.reason === 'source_freshness').at, Math.ceil((now + 3 * 60 * 60_000 - 15 * 60_000) / (3 * 60 * 60_000)) * (3 * 60 * 60_000))
  assert.equal(deadlines['surf:1'].find((d) => d.reason === 'source_freshness').at, Math.ceil((now + 3 * 60 * 60_000 - 15 * 60_000) / (3 * 60 * 60_000)) * (3 * 60 * 60_000))
  for (const source of [frameConfigBuilder, frameConfigHeader, frameConfigSource, weatherModule]) {
    assert.doesNotMatch(source, /600000UL|refresh:\s*600000/)
  }
})

test('both modes suppress hourly Weather insight wakes and share source cadence', () => {
  const now = Date.parse('2026-10-09T09:55:00Z')
  const weather = {
    current: { time: '2026-10-09T11:00', temperature_2m: 10, weather_code: 61, wind_speed_10m: 3 },
    daily: { time: ['2026-10-09'], weather_code: [61] },
  }
  const sources = { 'weather:1': weather }
  const settings = {
    cells: [{ module: 'weather:1', col: 0, row: 0, w: 400, h: 240, size: 'MEDIUM' }],
    modules: { weather: [{ id: 1, refresh: 30 * 60_000 }] },
  }
  const normal = physicalModuleDeadlines({ settings, sources, now })['weather:1']
  const saver = physicalModuleDeadlines({ settings: { ...settings, powerSaver: true }, sources, now })['weather:1']
  assert.deepEqual(normal, saver, 'app Update listening must not change automatic Weather scheduling')
  assert.equal(normal.length, 1)
  assert.equal(normal[0].type, 'soft')
  assert.equal(normal[0].reason, 'source_freshness')
  const threeHours = 3 * 60 * 60_000
  assert.equal(normal[0].at % threeHours, 0)
  assert.ok(normal[0].at >= now + threeHours - 15 * 60_000)
  const longer = { ...settings, modules: { weather: [{ id: 1, refresh: 5 * 60 * 60_000 }] } }
  assert.ok(physicalModuleDeadlines({ settings: longer, sources, now })['weather:1'][0].at >= now + 5 * 60 * 60_000 - 15 * 60_000)
})

test('both modes batch Weather and Surf together, including boundary crossings', () => {
  const first = Date.parse('2026-10-09T14:56:00Z') // 16:56 Europe/Oslo
  const second = Date.parse('2026-10-09T15:06:00Z') // 17:06 Europe/Oslo
  const boundary = Date.parse('2026-10-09T18:00:00Z')
  const cells = [
    { module: 'weather:1', size: 'SMALL', col: 0, row: 0, w: 800, h: 120 },
    { module: 'surf:1', size: 'SMALL', col: 0, row: 1, w: 800, h: 120 },
  ]
  const settings = { powerSaver: true, cells, modules: {
    weather: [{ id: 1, refresh: 1_800_000 }],
    surf: [{ id: 1, refresh: 1_800_000 }],
  } }
  const sources = { 'weather:1': {}, 'surf:1': {} }
  for (const now of [first, second]) {
    const deadlines = physicalModuleDeadlines({ settings, sources, now })
    for (const key of ['weather:1', 'surf:1']) {
      assert.equal(deadlines[key].find((d) => d.reason === 'source_freshness').at, boundary,
        key + ' should coalesce onto the same 18:00 UTC wake')
    }
  }
  const normal = physicalModuleDeadlines({ settings: { ...settings, powerSaver: false }, sources, now: first })
  assert.deepEqual(normal, physicalModuleDeadlines({ settings, sources, now: first }),
    'Instant must use the exact same source batch as Power Save')

  // Honor explicitly slower refresh settings; never accelerate by more than
  // the documented 15-minute batching allowance.
  const longer = { ...settings, modules: { ...settings.modules, weather: [{ id: 1, refresh: 5 * 60 * 60_000 }] } }
  const deadline = physicalModuleDeadlines({ settings: longer, sources, now: first })['weather:1'][0].at
  assert.ok(deadline >= first + 5 * 60 * 60_000 - 15 * 60_000)
})

test('both modes ignore Weather daypart-only wording but keep severity changes', () => {
  const now = Date.parse('2026-10-09T10:00:00Z')
  const cells = [{ module: 'weather:1', size: 'MEDIUM', col: 0, row: 0, w: 400, h: 240 }]
  const modules = { weather: [{ id: 1, lat: 58.97, lon: 5.73, units: 'metric' }] }
  const source = (insight) => ({ 'weather:1': {
    insight, current: { time: '2026-10-09T12:00', temperature_2m: 12, weather_code: 61 },
    daily: { temperature_2m_max: [14], temperature_2m_min: [8], weather_code: [61] },
  } })
  const normalSettings = { cells, modules, powerSaver: false }
  const powerSettings = { cells, modules, powerSaver: true }
  const normalMorning = physicalRenderManifest({ settings: normalSettings, sources: source('Rain this morning.'), now })[0]
  const normalEvening = physicalRenderManifest({ settings: normalSettings, sources: source('Rain this evening.'), now })[0]
  assert.equal(normalMorning.render_hash, normalEvening.render_hash,
    'Instant must not redraw only to change advisory time wording')

  const savingMorning = physicalRenderManifest({ settings: powerSettings, sources: source('Rain this morning.'), now })[0]
  const savingEvening = physicalRenderManifest({ settings: powerSettings, sources: source('Rain this evening.'), now })[0]
  assert.equal(savingMorning.render_hash, savingEvening.render_hash,
    'Power Save should not redraw merely to relabel the time of day')
  assert.equal(savingMorning.weather_stable_hash, savingEvening.weather_stable_hash)
  const savingSnow = physicalRenderManifest({ settings: powerSettings, sources: source('Snow this evening.'), now })[0]
  assert.notEqual(savingEvening.render_hash, savingSnow.render_hash,
    'A genuine change from rain to snow must still trigger a redraw')
})

test('physical display_time deadlines are Europe/Oslo DST-safe', () => {
  const settings = { cells: [{ module: 'reminders', col: 0, row: 0, w: 400, h: 240 }], modules: {} }
  const summer = physicalModuleDeadlines({ settings, sources: { reminders: { items: [{ occurrence_date: '2026-09-06', display_time: '10:00' }] } }, now: Date.parse('2026-09-06T00:00:00Z') })
  const winter = physicalModuleDeadlines({ settings, sources: { reminders: { items: [{ occurrence_date: '2026-12-06', display_time: '10:00' }] } }, now: Date.parse('2026-12-06T00:00:00Z') })
  assert.equal(summer.reminders[0].at, Date.parse('2026-09-06T08:00:00Z'))
  assert.equal(winter.reminders[0].at, Date.parse('2026-12-06T09:00:00Z'))
})

test('truncated revision history conservatively invalidates all modules', () => {
  assert.deepEqual(affectedModulesSince({ since: 10, currentRevision: 200, changes: [{ revision: 136, changed_modules: ['surf'] }] }), ['all'])
  assert.deepEqual(affectedModulesSince({ since: 135, currentRevision: 136, changes: [{ revision: 136, changed_modules: ['surf'] }] }), ['surf'])
})

test('module hashes include relevant config but ignore metadata', () => {
  const base = { cells: [{ module: 'date', col: 0, row: 0, w: 400, h: 240 }], modules: { date: { country: 'NO', updated_at: 'old' } }, language: 'en' }
  const source = { date: '2026-09-06' }
  const english = physicalRenderManifest({ settings: base, sources: source })[0].render_hash
  const norwegian = physicalRenderManifest({ settings: { ...base, language: 'no' }, sources: source })[0].render_hash
  const metadata = physicalRenderManifest({ settings: { ...base, modules: { date: { country: 'NO', updated_at: 'new' } } }, sources: source })[0].render_hash
  assert.notEqual(english, norwegian); assert.equal(english, metadata)
  const weatherSettings = (units, hiLo) => ({ cells: [{ module: 'weather:1', col: 0, row: 0, w: 400, h: 240 }], modules: { weather: [{ id: 1, units, hiLo }] } })
  assert.notEqual(physicalRenderManifest({ settings: weatherSettings('metric', true), sources: { 'weather:1': { temperature: 12 } } })[0].render_hash,
    physicalRenderManifest({ settings: weatherSettings('imperial', false), sources: { 'weather:1': { temperature: 12 } } })[0].render_hash)
})

test('production hashes quantize rendered weather and carry physical bounds', () => {
  const settings = { cells: [{ module: 'weather:1', col: 2, row: 2, w: 400, h: 240 }], modules: { weather: [{ id: 1 }] } }
  const first = physicalRenderManifest({ settings, sources: { 'weather:1': { temperature: 12.1 } } })[0]
  const same = physicalRenderManifest({ settings, sources: { 'weather:1': { temperature: 12.4 } } })[0]
  const changed = physicalRenderManifest({ settings, sources: { 'weather:1': { temperature: 12.6 } } })[0]
  assert.equal(first.render_hash, same.render_hash); assert.notEqual(first.render_hash, changed.render_hash)
  assert.deepEqual(first.bounds, { x: 400, y: 240, w: 400, h: 240 })
})

test('editing a reminder outside physical capacity changes schedule without dirtying tile', () => {
  const settings = { cells: [{ module: 'reminders', col: 0, row: 0, w: 400, h: 240 }], modules: {} }
  const items = ['10:00', '11:00', '12:00', '13:00', '14:00'].map((due_time, i) => ({ id: i, title: `R${i}`, occurrence_date: '2026-09-06', due_time }))
  const now = Date.parse('2026-09-06T06:00:00Z')
  const before = physicalRenderManifest({ settings, sources: { reminders: { items } }, now })[0]
  const changed = structuredClone(items); changed[4].title = 'still hidden'
  const after = physicalRenderManifest({ settings, sources: { reminders: { items: changed } }, now })[0]
  assert.equal(before.render_hash, after.render_hash)
  assert.deepEqual(after.deadlines, before.deadlines)
})

test('firmware uses actual partial windows and full windows only by plan', () => {
  assert.match(display, /display\.setPartialWindow\(x, y, w, h\)/)
  assert.match(smart, /SmartDisplayPlan::PARTIAL/)
  assert.match(firmware, /drawRegionWithContent/)
  assert.match(firmware, /plan\.type == SmartDisplayPlan::FULL/)
  assert.ok(smart.indexOf('commitSuccessfulDisplay') > smart.indexOf('SmartRefresh::plan'))
})

test('connected manual detection remains ten seconds while true deep sleep is dynamic', () => {
  const header = read('frame/src/core/SmartRefresh.h')
  assert.match(header, /REVISION_SAFETY_SECONDS = 10 \* 60/)
  assert.match(header, /MANUAL_PROBE_SECONDS = 10/)
  assert.match(firmware, /MANUAL_UPDATE_POLL_MS = 10000/)
  assert.match(firmware, /nextDeepSleepDurationUs[\s\S]*secondsUntilNextWake/)
  assert.doesNotMatch(firmware, /PROBE_WAKE_US|PROBE_WAKE_SECONDS/)
  assert.match(firmware, /enablePowerSenseWakeForNextSleep\(usbPresent\)/)
})

test('idle ten-second probe skips dashboard work; pilot control is handled separately', () => {
  const idle = firmware.slice(firmware.indexOf('// Exactly one cheap revision probe'), firmware.indexOf('// --------------------------------------\n// Setup'))
  assert.match(idle, /probeWithPilotControl/)
  const control = firmware.slice(firmware.indexOf('static bool probeWithPilotControl'), firmware.indexOf('static void goToRechargeSleep'))
  assert.match(control, /if \(state.hasPilotState && state.pilotEnded\)/)
  assert.match(control, /enterPilotEndedShelf/)
  assert.doesNotMatch(idle, /probeRevision|fetchRenderState|content-revision|render-state|ensureDisplay|renderSmartDashboard/)
})

test('unchanged revision rebases and persists scheduler progress without display work', () => {
  const branch = firmware.slice(firmware.indexOf('} else if (!revisionState.changed'), firmware.indexOf('} else {', firmware.indexOf('} else if (!revisionState.changed')))
  assert.match(branch, /g_revisionCheckedAt = time\(nullptr\)/)
  assert.match(branch, /secondsUntilNextWake/)
  assert.match(branch, /saveScheduler\(g_smartState, g_revisionCheckedAt\)/)
  assert.doesNotMatch(branch, /fetchRenderState|ensureDisplay|renderSmartDashboard|commitSuccessfulDisplay|sourceSucceeded/)
})

test('both modes use deadline-only content scheduling; only Instant polls manual commands', () => {
  assert.match(smart, /includeRevisionSafety[\s\S]*revisionCheckedAt \+ REVISION_SAFETY_SECONDS/)
  assert.match(smart, /next == 0 \|\| deadline\.at < next/)
  assert.equal((firmware.match(/false, false\);/g) ?? []).length, 6)
  assert.doesNotMatch(firmware, /MAX_REVISION_POLL_SECONDS|normalSyncElapsedSeconds|revisionSafetyDue/)
  assert.match(firmware, /!g_powerSaverMode && seconds > SmartRefresh::MANUAL_PROBE_SECONDS/)
  assert.match(firmware, /const uint32_t probeCadenceMs = MANUAL_UPDATE_POLL_MS/)
})

test('user-scoped integration and Surf mutations resolve physical membership ids', () => {
  assert.match(revisionMigration, /bump_integration_frame_content[\s\S]*select dm\.device_id from public\.device_members dm where dm\.user_id = owner/)
  assert.match(revisionMigration, /bump_user_surf_frame_content[\s\S]*select distinct dm\.device_id from public\.device_members dm where dm\.user_id = owner/)
  assert.doesNotMatch(revisionMigration, /device_members dm on dm\.device_id = d\.id/)
  assert.match(revisionMigration, /array\['integration_items','user_integrations'\]/)
})

test('firmware persists, restores, merges, and unions complete scheduler metadata', () => {
  assert.match(smart, /saveScheduler[\s\S]*putString\("schedule"/)
  assert.match(smart, /loadScheduler[\s\S]*getString\("schedule"/)
  assert.match(smart, /mergeScheduler[\s\S]*complete\.modules\[destination\] = update\.modules\[i\]/)
  assert.match(firmware, /loadScheduler\(g_smartState, g_revisionCheckedAt\)/)
  assert.match(firmware, /unionModuleCsv\(revisionState\.affectedModules, scheduledModules\)/)
})

test('partial renderer restores full-render chrome through the same module dispatcher', () => {
  const layout = read('frame/src/core/Layout.cpp')
  assert.match(layout, /drawRegionWithContent[\s\S]*ModuleRenderer::renderPlaceholders/)
  assert.match(layout, /drawRegionWithContent[\s\S]*drawHLine[\s\S]*drawVLine/)
  assert.match(layout, /drawRegionWithContent[\s\S]*DisplayCore::drawBatteryOverlay/)
})

test('manual screen-wide evaluation rebases nearby soft work from completion time', () => {
  const settings = { cells: [{ module: 'weather:1', col: 0, row: 0, w: 400, h: 240 }], modules: { weather: [{ id: 1, refresh: 1_800_000 }] } }
  const manualAt = Date.parse('2026-09-06T08:00:00Z')
  const refreshed = physicalModuleDeadlines({ settings, sources: {}, now: manualAt })
  assert.equal(refreshed['weather:1'].find((d) => d.reason === 'source_freshness').at, Date.parse('2026-09-06T12:00:00Z'))
  assert.match(firmware, /fetchRenderState\(\s*DeviceIdentity::getToken\(\), "all", desired\)/)
  assert.match(firmware, /fetchRenderState\(job->token, "all", job->desired\)/)
  assert.match(firmware, /mergeScheduler\(g_smartState, desired, true\)/)
})


test('connected idle honors the persisted next module deadline instead of waiting for ten-minute safety', () => {
  assert.match(firmware, /scheduledSyncDueNow\(\)/)
  assert.match(firmware, /g_nextScheduledWake > 0[\s\S]*now >= g_nextScheduledWake/)
  assert.match(firmware, /interactiveWaitMs\(maximumMs\)/)
  assert.match(firmware, /scheduled module deadline became due while interactive/)
  const idle = firmware.slice(firmware.indexOf('static InteractiveModeResult runInteractiveMode'), firmware.indexOf('// --------------------------------------\n// Setup'))
  assert.ok(idle.indexOf('if (scheduledSyncDueNow()) continue;') < idle.indexOf('LiveUpdateState next{};'))
})


test('automatic Weather hash ignores small forecast jitter but keeps meaningful changes', () => {
  const settings = {
    cells: [{ module: 'weather:1', col: 0, row: 0, colSpan: 2, rowSpan: 2, w: 400, h: 240, size: 'ADAPTIVE' }],
    modules: { weather: [{ id: 1, units: 'metric' }] },
  }
  const source = (wind, precip) => ({
    current: { temperature_2m: 12.2, weather_code: 2, wind_speed_10m: wind, wind_direction_10m: 220, precipitation_probability: precip },
    daily: { time: ['2026-09-23'], temperature_2m_min: [9], temperature_2m_max: [14], weather_code: [2] },
    hourly: { time: ['2026-09-23T20:00'], precipitation_probability: [precip] },
  })
  const now = Date.parse('2026-09-23T18:00:00Z')
  const base = physicalRenderManifest({ settings, sources: { 'weather:1': source(5, 42) }, now })[0].render_hash
  const tiny = physicalRenderManifest({ settings, sources: { 'weather:1': source(6, 48) }, now })[0].render_hash
  const meaningful = physicalRenderManifest({ settings, sources: { 'weather:1': source(9, 65) }, now })[0].render_hash
  assert.equal(base, tiny)
  assert.notEqual(base, meaningful)
})

test('Weather exposes last-painted temperature baseline separately from meaningful conditions', () => {
  const settings = {
    cells: [{ module: 'weather:1', col: 0, row: 0, colSpan: 2, rowSpan: 2, w: 400, h: 240, size: 'ADAPTIVE' }],
    modules: { weather: [{ id: 1, units: 'metric' }] },
  }
  const now = Date.parse('2026-09-26T10:00:00Z')
  const source = (temp, high = 15, code = 2, wind = 5) => ({
    current: { time: '2026-09-26T12:00', temperature_2m: temp, weather_code: code, wind_speed_10m: wind },
    daily: { time: ['2026-09-26'], temperature_2m_min: [8], temperature_2m_max: [high], weather_code: [code] },
    hourly: { time: [], temperature_2m: [], wind_speed_10m: [], precipitation: [], weather_code: [] },
  })
  const manifest = (payload, config = settings) => physicalRenderManifest({ settings: config, sources: { 'weather:1': payload }, now })[0]
  const first = manifest(source(12, 15))
  const plusOne = manifest(source(13, 16))
  const plusThree = manifest(source(15, 18))
  const changedCondition = manifest(source(13, 16, 63))
  assert.notEqual(first.render_hash, plusOne.render_hash, 'exact renderer hash still changes with displayed values')
  assert.equal(first.weather_stable_hash, plusOne.weather_stable_hash, 'temperature alone must not change the stable hash')
  assert.deepEqual(first.weather_temperatures, [12, 15, 8])
  assert.deepEqual(plusOne.weather_temperatures, [13, 16, 8])
  assert.deepEqual(plusThree.weather_temperatures, [15, 18, 8])
  assert.equal(first.weather_temperature_threshold, 3)
  assert.notEqual(first.weather_stable_hash, changedCondition.weather_stable_hash, 'changed conditions bypass temperature suppression')
  assert.notEqual(first.weather_stable_hash, manifest(source(13, 16, 2, 9)).weather_stable_hash, 'wind-band transitions still matter')
  const imperial = structuredClone(settings); imperial.modules.weather[0].units = 'imperial'
  assert.equal(manifest(source(12), imperial).weather_temperature_threshold, 5)
})

test('Weather hysteresis persists only after a successful panel draw and manual Update remains explicit', () => {
  const header = read('frame/src/core/SmartRefresh.h')
  assert.match(header, /weatherStableHash/)
  assert.match(header, /weatherTemperatures/)
  assert.match(smart, /shownStable == module.weatherStableHash/)
  assert.match(smart, /significantWeatherTemperatureChange\(shownTemperatures, module.weatherTemperatures/)
  assert.match(smart, /labs\(current - previous\) >= threshold/)
  assert.match(smart, /if \(plan.type == SmartDisplayPlan::NONE\) return;/)
  assert.match(smart, /prefs.putString\(weatherTemperatureKeyFor\(module.key\)/)
  assert.match(firmware, /displayPlan.type = SmartDisplayPlan::FULL;/)
})

test('automatic Surf hash ignores small wind/period jitter but keeps rating and condition-band changes', () => {
  const settings = {
    cells: [{ module: 'surf:1', col: 0, row: 0, colSpan: 2, rowSpan: 2, w: 400, h: 240, size: 'ADAPTIVE' }],
    modules: { surf: [{ id: 1, spot: 'Sele' }] },
  }
  const source = (wind, period, rating = 3) => ({
    spot: 'Sele',
    rating,
    forecast: { wave_height_range_label: '0.8-1.2 m' },
    inputs: { wind_speed_ms: wind, wind_direction_deg: 45, swell_period_s: period, swell_direction_deg: 315 },
  })
  const now = Date.parse('2026-09-23T18:00:00Z')
  const base = physicalRenderManifest({ settings, sources: { 'surf:1': source(5, 10.2) }, now })[0].render_hash
  const tiny = physicalRenderManifest({ settings, sources: { 'surf:1': source(6, 10.8) }, now })[0].render_hash
  const windBand = physicalRenderManifest({ settings, sources: { 'surf:1': source(8, 10.8) }, now })[0].render_hash
  const rating = physicalRenderManifest({ settings, sources: { 'surf:1': source(6, 10.8, 4) }, now })[0].render_hash
  assert.equal(base, tiny)
  assert.notEqual(base, windBand)
  assert.notEqual(base, rating)
})
