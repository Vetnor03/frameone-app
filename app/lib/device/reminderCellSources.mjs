import { dynamicPeriodAt, normalizeDynamicLayout } from './dynamicLayout.mjs';

// Cell-specific display preferences, not account connection permissions.
// Missing/null means all currently enabled sources, including future connections.
// An explicit empty array means show no reminders, never silently fall back.
export const REMINDER_CELL_SOURCES = Object.freeze([
  'remind', 'teams', 'google-calendar', 'calendar-link', 'familywall',
  'todoist', 'microsoft-todo', 'google-tasks', 'spond', 'local-events', 'waste', 'bonnetid',
]);
const periods = new Set(['morning', 'afternoon', 'evening', 'night']);
const layouts = new Set(['default', 'pyramid', 'square', 'full']);
export function reminderCellSourceKey(layout, customLayoutId, period, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 16) return null;
  const scope = customLayoutId ? 'custom:' + encodeURIComponent(customLayoutId)
    : layouts.has(layout) ? layout : null;
  if (!scope) return null;
  return (periods.has(period) ? period : 'static') + '/' + scope + '/' + slot;
}
export function normalizeReminderCellSources(raw) {
  if (!Array.isArray(raw)) return null;
  return REMINDER_CELL_SOURCES.filter(source => raw.includes(source));
}
export function readReminderCellSources(modules, key) {
  if (!key) return null;
  const map = modules?.reminder_cell_sources;
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
  return normalizeReminderCellSources(Object.hasOwn(map, key) ? map[key] : null);
}
export function writeReminderCellSources(modules, key, selection) {
  if (!key) return modules;
  const raw = modules?.reminder_cell_sources;
  const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...raw } : {};
  const normalized = normalizeReminderCellSources(selection);
  if (normalized === null) delete map[key];
  else map[key] = normalized;
  return { ...modules, reminder_cell_sources: map };
}
// Filter the complete chronological feed BEFORE all-day rules and display caps.
// Do not mutate the shared feed or re-fetch/sync integrations for each cell.
export function filterReminderCellItems(items, selection) {
  const normalized = normalizeReminderCellSources(selection);
  if (normalized === null) return items;
  const selected = new Set(normalized);
  return items.filter(item => selected.has(item.source || 'remind'));
}

// Resolve the same saved layout and time period as the frame config endpoint.
// Return explicit selections only; unconfigured cells use the legacy all-source feed.
export function activeReminderCellSelections(settings, nowMs = Date.now()) {
  if (!settings || typeof settings !== 'object') return [];
  const dynamic = normalizeDynamicLayout(settings.dynamic_layout, settings);
  const period = dynamic?.enabled ? dynamicPeriodAt(nowMs, dynamic.timezone) : null;
  const layout = period ? dynamic.periods[period] : settings;
  return reminderCellSelectionsForChoice(layout, settings.modules, period);
}

export function reminderCellSelectionsForChoice(layout, modules, period) {
  if (!layout || typeof layout !== 'object') return [];
  const result = [];
  const seen = new Set();
  for (const cell of Array.isArray(layout.cells) ? layout.cells : []) {
    if (!cell || typeof cell.module !== 'string' || cell.module.split(':')[0] !== 'reminders') continue;
    const key = reminderCellSourceKey(layout.layout, layout.custom_layout_id, period, cell.slot);
    if (!key || seen.has(cell.slot)) continue;
    seen.add(cell.slot);
    const sources = readReminderCellSources(modules, key);
    if (sources !== null) result.push({ slot: cell.slot, sources });
  }
  // With just one Reminders cell the configuration card is hidden and the
  // original all-source feed is used. Preserve selections for a future split.
  return seen.size > 1 ? result.sort((a, b) => a.slot - b.slot) : [];
}

const TASK_SOURCE_KEYS = new Set(['familywall', 'todoist', 'microsoft-todo', 'google-tasks']);

// Source visibility follows Connect's account scope, except Local Events which is
// connected to a particular frame. Old device_id values on account connections
// must not hide a calendar or Waste after a device migration.
export function connectedReminderSourceUsers(rows, memberIds, deviceId) {
  const members = new Set(memberIds);
  const bySource = new Map();
  for (const row of rows) {
    if (row?.status !== 'connected') continue;
    const source = row.provider === 'edge-of-norway' ? 'local-events' : row.provider;
    if (source === 'remind' || !REMINDER_CELL_SOURCES.includes(source)) continue;
    if (source === 'local-events') {
      if (row.device_id !== deviceId) continue;
    } else if (!members.has(row.user_id)) continue;
    const users = bySource.get(source) || new Set();
    users.add(row.user_id);
    bySource.set(source, users);
  }
  return new Map([...bySource].map(([source, users]) => [source, [...users]]));
}

// Preserve the original unfiltered feed policy. Explicit cell selections can
// opt into an additional verified connection without changing this policy.
export function legacyReminderSourceEnabled(modules, source) {
  if (source === 'remind') return true;
  const enabled = modules?.integrations?.[source]?.enabled === true;
  return TASK_SOURCE_KEYS.has(source) || modules?.integration_selection_explicit === true
    ? enabled : true;
}
