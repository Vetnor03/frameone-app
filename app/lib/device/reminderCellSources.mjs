import { dynamicPeriodAt, normalizeDynamicLayout } from './dynamicLayout.mjs';

// Cell-specific display preferences, not account connection permissions.
// Missing/null means all connected reminder sources in a split layout, including future connections.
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
function activeReminderCellChoices(settings, nowMs) {
  if (!settings || typeof settings !== 'object') return [];
  const dynamic = normalizeDynamicLayout(settings.dynamic_layout, settings);
  const period = dynamic?.enabled ? dynamicPeriodAt(nowMs, dynamic.timezone) : null;
  const layout = period ? dynamic.periods[period] : settings;
  return reminderCellChoicesForChoice(layout, settings.modules, period);
}

function reminderCellChoicesForChoice(layout, modules, period) {
  if (!layout || typeof layout !== 'object') return [];
  const result = [];
  const seen = new Set();
  for (const cell of Array.isArray(layout.cells) ? layout.cells : []) {
    if (!cell || typeof cell.module !== 'string' || cell.module.split(':')[0] !== 'reminders') continue;
    const key = reminderCellSourceKey(layout.layout, layout.custom_layout_id, period, cell.slot);
    if (!key || seen.has(cell.slot)) continue;
    seen.add(cell.slot);
    result.push({ slot: cell.slot, sources: readReminderCellSources(modules, key) });
  }
  // Preserve the original single-cell behavior and saved split preferences.
  return result.length > 1 ? result.sort((a, b) => a.slot - b.slot) : [];
}

export function activeReminderCellSelections(settings, nowMs = Date.now()) {
  return activeReminderCellChoices(settings, nowMs).filter(view => view.sources !== null);
}

export function reminderCellSelectionsForChoice(layout, modules, period) {
  return reminderCellChoicesForChoice(layout, modules, period).filter(view => view.sources !== null);
}

// The already shipped firmware requests the split protocol when at least one
// slot is masked. If every cell uses All sources, mask just one representative
// slot to select that protocol; the other slots reuse the shared all-source
// record. Explicitly filtered slots always get their own view.
export function activeReminderCellFeedPlan(settings, nowMs = Date.now()) {
  const cells = activeReminderCellChoices(settings, nowMs);
  const filtered = cells.filter(view => view.sources !== null);
  return {
    views: filtered.length ? filtered : cells.slice(0, 1),
    allSources: cells.some(view => view.sources === null),
  };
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

// Preserve the single-cell and legacy firmware feed policy. Split layouts use
// verified connections instead of these frame-wide defaults.
export function legacyReminderSourceEnabled(modules, source) {
  if (source === 'remind') return true;
  const enabled = modules?.integrations?.[source]?.enabled === true;
  return TASK_SOURCE_KEYS.has(source) || modules?.integration_selection_explicit === true
    ? enabled : true;
}
