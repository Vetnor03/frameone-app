import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderCellSourceKey, normalizeReminderCellSources, readReminderCellSources, writeReminderCellSources, filterReminderCellItems, activeReminderCellSelections } from '../app/lib/device/reminderCellSources.mjs';

test('cell source preferences are independent per layout, period, and slot', () => {
  const work = reminderCellSourceKey('pyramid', null, 'morning', 1);
  const prayer = reminderCellSourceKey('pyramid', null, 'morning', 2);
  const evening = reminderCellSourceKey('pyramid', null, 'evening', 1);
  const custom = reminderCellSourceKey('pyramid', 'custom-123', 'morning', 1);
  const legacy = { integrations: { teams: { enabled: true } } };
  let modules = writeReminderCellSources(legacy, work, ['teams', 'remind', 'calendar-link']);
  modules = writeReminderCellSources(modules, prayer, ['bonnetid']);
  assert.deepEqual(readReminderCellSources(modules, work), ['remind', 'teams', 'calendar-link']);
  assert.deepEqual(readReminderCellSources(modules, prayer), ['bonnetid']);
  assert.equal(readReminderCellSources(modules, evening), null);
  assert.equal(readReminderCellSources(modules, custom), null);
  assert.equal(readReminderCellSources(legacy, work), null);
  assert.deepEqual(modules.integrations, legacy.integrations);
  assert.equal(readReminderCellSources(writeReminderCellSources(modules, work, null), work), null);
  assert.deepEqual(readReminderCellSources(modules, prayer), ['bonnetid']);
});

test('source preferences are validated and explicit empty never leaks other sources', () => {
  assert.deepEqual(normalizeReminderCellSources(['bonnetid','bogus','bonnetid']), ['bonnetid']);
  assert.equal(normalizeReminderCellSources(undefined), null);
  assert.deepEqual(normalizeReminderCellSources([]), []);
  assert.equal(reminderCellSourceKey('pyramid', null, null, 16), null);
  assert.equal(reminderCellSourceKey('invalid', null, null, 0), null);
});

test('each cell filters before the cap and retains chronology without altering the shared feed', () => {
  const items = [
    ...Array.from({ length: 25 }, (_, id) => ({ id, source: 'teams' })),
    { id: 25, source: 'bonnetid' },
    { id: 26, source: 'remind' },
    { id: 27, source: 'bonnetid' },
    { id: 28 },
  ];
  assert.deepEqual(filterReminderCellItems(items, ['bonnetid']).slice(0, 10).map(i => i.id), [25, 27]);
  assert.deepEqual(filterReminderCellItems(items, ['remind']).map(i => i.id), [26, 28]);
  assert.deepEqual(filterReminderCellItems(items, []), []);
  assert.equal(filterReminderCellItems(items, null), items);
  assert.equal(items.length, 29);
});

test('only configured reminder cells in the active layout and period are returned', () => {
  const cells = [{ slot: 0, module: 'reminders' }, { slot: 1, module: 'reminders' }, { slot: 2, module: 'weather' }];
  const settings = { layout: 'pyramid', cells, modules: {}, dynamic_layout: {
    enabled: true, timezone: 'Europe/Oslo',
    periods: { morning: { layout: 'pyramid', cells }, evening: { layout: 'pyramid', cells } },
  }};
  const morning = reminderCellSourceKey('pyramid', null, 'morning', 0);
  const evening = reminderCellSourceKey('pyramid', null, 'evening', 0);
  const weather = reminderCellSourceKey('pyramid', null, 'morning', 2);
  settings.modules = writeReminderCellSources(settings.modules, morning, ['remind', 'teams']);
  settings.modules = writeReminderCellSources(settings.modules, evening, ['bonnetid']);
  settings.modules = writeReminderCellSources(settings.modules, weather, ['waste']);
  assert.deepEqual(activeReminderCellSelections(settings, Date.parse('2026-12-16T08:00:00Z')), [{ slot: 0, sources: ['remind', 'teams'] }]);
  assert.deepEqual(activeReminderCellSelections(settings, Date.parse('2026-12-16T18:00:00Z')), [{ slot: 0, sources: ['bonnetid'] }]);
  settings.dynamic_layout.enabled = false;
  assert.deepEqual(activeReminderCellSelections(settings, Date.parse('2026-12-16T08:00:00Z')), []);
  settings.modules = writeReminderCellSources(settings.modules, reminderCellSourceKey('pyramid', null, null, 1), []);
  assert.deepEqual(activeReminderCellSelections(settings), [{ slot: 1, sources: [] }]);
});

test('single reminder cell ignores saved split preferences, restoring them if a second cell returns', () => {
  const key = reminderCellSourceKey('pyramid', null, null, 0);
  const modules = writeReminderCellSources({}, key, ['bonnetid']);
  const settings = { layout: 'pyramid', cells: [{slot: 0, module: 'reminders'}], modules };
  assert.deepEqual(activeReminderCellSelections(settings), []);
  settings.cells.push({slot: 1, module: 'reminders'});
  assert.deepEqual(activeReminderCellSelections(settings), [{slot: 0, sources: ['bonnetid']}]);
});

import { resolveDynamicFrameSettings } from '../app/lib/device/dynamicLayout.mjs';
import { reminderFeedForSlot, reminderProfilesForCells } from '../app/lib/device/reminderCellFeed.mjs';
import { buildContentRequestPlan, physicalRenderManifest } from '../app/lib/device/contentSignature.mjs';

test('source-only changes schedule a Dynamic Layout wake even with identical cell geometry', () => {
  const cells = [{slot:0,module:'reminders'}, {slot:1,module:'reminders'}];
  const choice = {layout:'pyramid',cells};
  const settings = { ...choice, modules: {}, dynamic_layout: {
    enabled:true, timezone:'Europe/Oslo', periods: Object.fromEntries(['morning','afternoon','evening','night'].map(p => [p,choice])),
  }};
  settings.modules = writeReminderCellSources(settings.modules, reminderCellSourceKey('pyramid',null,'morning',0), ['remind']);
  settings.modules = writeReminderCellSources(settings.modules, reminderCellSourceKey('pyramid',null,'afternoon',0), ['bonnetid']);
  assert.equal(resolveDynamicFrameSettings(settings, Date.parse('2026-12-16T09:00:00Z')).nextTransitionAt, Date.parse('2026-12-16T11:00:00Z') / 1000);
});

test('per-cell feed never leaks the all-source list on missing or invalid filtered data', () => {
  const item = {title:'Fajr'};
  const feed = {items:[{title:'Work'}], cell_item_pool:[item], cell_views:[{slot:1,item_indices:[0],coming_up:''},{slot:2,item_indices:[],coming_up:''}]};
  assert.equal(reminderFeedForSlot(feed,0,6),feed);
  assert.deepEqual(reminderFeedForSlot(feed,1,6).items,[item]);
  assert.deepEqual(reminderFeedForSlot(feed,2,6).items,[]);
  assert.throws(() => reminderFeedForSlot(feed,3,8));
  assert.throws(() => reminderFeedForSlot({...feed,cell_views:[{slot:1,item_indices:[99]}]},1,2));
});

test('smart refresh tracks both reminder cells, one request, and due times outside legacy feed', () => {
  const cells = [{slot:0,module:'reminders',w:200,h:120,col:0,row:0,size:'ADAPTIVE'}, {slot:1,module:'reminders',w:400,h:240,col:1,row:1,size:'MEDIUM'}];
  const settings = { layout:'pyramid', cells, reminder_cell_mask:2 };
  const now = Date.parse('2026-12-16T08:00:00Z');
  const item = (title,time) => ({title,display_time:time,occurrence_date:'2026-12-16',display_date:'Today',days_until:0});
  const feed = {items:[item('Work','11:00')], cell_item_pool:[item('Dhuhr','12:30')], cell_views:[{slot:1,item_indices:[0],coming_up:''}]};
  const plan = buildContentRequestPlan({settings,deviceId:'x',origin:'https://example.com',now});
  assert.equal(plan.requests.length,1);
  assert.equal(plan.requests[0].url.searchParams.get('cell_sources'),'1');
  assert.equal(reminderProfilesForCells(cells),'compact,standard');
  assert.equal(plan.requests[0].url.searchParams.get('display_profiles'),'compact,standard');
  const [before] = physicalRenderManifest({settings,sources:{reminders:feed},now});
  const [after] = physicalRenderManifest({settings,sources:{reminders:{...feed,cell_item_pool:[item('Asr','14:30')]}},now});
  assert.equal(before.key,'reminders');
  assert.notEqual(before.render_hash,after.render_hash);
  assert.ok(before.deadlines.some(d=>d.reason==='reminder_boundary' && d.at===Date.parse('2026-12-16T11:30:00Z')));
  assert.deepEqual(before.bounds,{x:0,y:0,w:600,h:360});
});

import { connectedReminderSourceUsers, legacyReminderSourceEnabled, activeReminderCellFeedPlan } from '../app/lib/device/reminderCellSources.mjs';
import { readFileSync } from 'node:fs';

test('discover all connected account providers for frame members, even after frame migration', () => {
  const rows = [
    { provider:'waste', status:'connected', user_id:'owner', device_id:'old-frame' },
    { provider:'calendar-link', status:'connected', user_id:'partner', device_id:null },
    { provider:'teams', status:'connected', user_id:'partner', device_id:'old-frame' },
    { provider:'todoist', status:'connected', user_id:'unrelated', device_id:null },
    { provider:'spond', status:'disconnected', user_id:'owner', device_id:null },
    { provider:'edge-of-norway', status:'connected', user_id:'owner', device_id:'other-frame' },
    { provider:'edge-of-norway', status:'connected', user_id:'partner', device_id:'current-frame' },
    { provider:'meldinga', status:'connected', user_id:'owner', device_id:'current-frame' },
  ];
  const found = connectedReminderSourceUsers(rows, ['owner','partner'], 'current-frame');
  assert.deepEqual([...found.entries()], [
    ['waste',['owner']], ['calendar-link',['partner']], ['teams',['partner']], ['local-events',['partner']],
  ]);
  assert.equal(found.has('todoist'), false);
  assert.equal(found.has('spond'), false);
  assert.equal(found.has('meldinga'), false);
});

test('All sources uses the split protocol even with no explicit cell settings', () => {
  const settings = { layout:'pyramid', cells:[{slot:0,module:'reminders'}, {slot:2,module:'reminders'}], modules:{} };
  assert.deepEqual(activeReminderCellFeedPlan(settings), { views:[{slot:0,sources:null}], allSources:true });
  const key = reminderCellSourceKey('pyramid', null, null, 2);
  settings.modules = writeReminderCellSources(settings.modules,key,['waste']);
  assert.deepEqual(activeReminderCellFeedPlan(settings), { views:[{slot:2,sources:['waste']}], allSources:true });
  settings.modules = writeReminderCellSources(settings.modules,reminderCellSourceKey('pyramid',null,null,0),['calendar-link']);
  assert.deepEqual(activeReminderCellFeedPlan(settings), { views:[{slot:0,sources:['calendar-link']},{slot:2,sources:['waste']}], allSources:false });
  settings.modules = writeReminderCellSources(settings.modules,key,null);
  assert.deepEqual(activeReminderCellFeedPlan(settings), { views:[{slot:0,sources:['calendar-link']}], allSources:true });
  settings.cells.pop();
  assert.deepEqual(activeReminderCellFeedPlan(settings), { views:[], allSources:false });
  assert.deepEqual(filterReminderCellItems([{source:'remind'}, {source:'waste'}, {source:'calendar-link'}],null),
    [{source:'remind'}, {source:'waste'}, {source:'calendar-link'}]);
});

test('split feeds use verified connected sources without changing legacy single-cell defaults', () => {
  const modules = { integration_selection_explicit:true, integrations:{ teams:{enabled:true}, waste:{enabled:false} } };
  assert.equal(legacyReminderSourceEnabled(modules,'teams'),true);
  assert.equal(legacyReminderSourceEnabled(modules,'waste'),false);
  assert.equal(legacyReminderSourceEnabled(modules,'calendar-link'),false);
  assert.equal(legacyReminderSourceEnabled({},'waste'),true);
  assert.equal(legacyReminderSourceEnabled({},'todoist'),false);
  assert.equal(legacyReminderSourceEnabled(modules,'remind'),true);
  const route = readFileSync(new URL('../app/api/device/reminders/route.ts',import.meta.url),'utf8');
  const config = readFileSync(new URL('../app/api/device/frame-config/builder.ts',import.meta.url),'utf8');
  assert.match(config, /activeReminderCellFeedPlan\(data\.settings_json, layoutNowMs\)\.views/);
  assert.match(route, /splitPlan\.allSources \|\| requestedSources\.has\(provider\) \? connectedSources\.get\(provider\) \|\| \[\]/);
  assert.match(route, /: legacyProviderEnabled\(provider\) \? memberUserIds : \[\]/);
  assert.match(route, /filterReminderCellItems\(allItems, sources\)/);
  assert.match(route, /\.eq\('provider', 'waste'\)\s*\.in\('user_id', providerUsers\('waste'\)\)/);
  assert.match(route, /\.eq\('provider','calendar-link'\)\.in\('user_id',providerUsers\('calendar-link'\)\)/);
  assert.ok(route.indexOf('authenticatePhysicalDevice(req, device_id)') < route.indexOf('await loadConnectedReminderSourceUsers'));
});

test('the picker presents a single automatic All sources choice', () => {
  const home = readFileSync(new URL('../app/HomePageClient.tsx',import.meta.url),'utf8');
  const start = home.indexOf('function ReminderFrameSourceSettings(');
  const component = home.slice(start,home.indexOf('function PickerModal(',start));
  assert.match(component, /cell\.sources \?\? availableSources/);
  assert.match(component, /onClick=\{\(\) => onChange\(cell\.slot, null\)\}/);
  assert.equal((component.match(/'All sources'/g) || []).length,1);
  assert.doesNotMatch(component, /Frame default|Rammestandard|defaultSources/);
});

test('frame picker uses authorized source discovery independently of the app calendar query', () => {
  const home = readFileSync(new URL('../app/HomePageClient.tsx',import.meta.url),'utf8');
  const endpoint = readFileSync(new URL('../app/api/device/reminder-sources/route.ts',import.meta.url),'utf8');
  assert.match(home, /fetch\('\/api\/device\/reminder-sources\?device_id='/);
  assert.match(home, /availableSources=\{availableSources\}/);
  assert.match(home, /currentFrameSources\?\.sources/);
  assert.ok(endpoint.indexOf('await authenticateUserForDevice(req, deviceId)') < endpoint.indexOf("from('device_members')"));
  assert.doesNotMatch(endpoint, /encrypted_credentials|external_account_label/);
});
