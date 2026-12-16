// Cell-specific display preferences, not account connection permissions.
// Missing/null means all currently enabled sources, including future connections.
// An explicit empty array means show no reminders, never silently fall back.
export const REMINDER_CELL_SOURCES = Object.freeze([
  'remind', 'teams', 'google-calendar', 'calendar-link', 'familywall',
  'todoist', 'microsoft-todo', 'google-tasks', 'spond', 'local-events', 'waste', 'bonnetid',
]);
const allowed = new Set(REMINDER_CELL_SOURCES);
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
