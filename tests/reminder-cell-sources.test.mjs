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
