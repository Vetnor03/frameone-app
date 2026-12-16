export type ReminderCellSource = 'remind' | 'teams' | 'google-calendar' | 'calendar-link' | 'familywall' | 'todoist' | 'microsoft-todo' | 'google-tasks' | 'spond' | 'local-events' | 'waste' | 'bonnetid';
export const REMINDER_CELL_SOURCES: readonly ReminderCellSource[];
export function reminderCellSourceKey(layout: string, customLayoutId: string | null | undefined, period: string | null | undefined, slot: number): string | null;
export function normalizeReminderCellSources(raw: unknown): ReminderCellSource[] | null;
export function readReminderCellSources(modules: Record<string, unknown> | null | undefined, key: string | null): ReminderCellSource[] | null;
export function writeReminderCellSources(modules: Record<string, unknown>, key: string | null, selection: unknown): Record<string, unknown>;
export function filterReminderCellItems<T extends { source?: string | null }>(items: T[], selection: unknown): T[];
export function activeReminderCellSelections(settings: unknown, nowMs?: number): { slot: number; sources: ReminderCellSource[] }[];

export function reminderCellSelectionsForChoice(layout: unknown, modules: unknown, period: string | null): { slot: number; sources: ReminderCellSource[] }[];

export function connectedReminderSourceUsers(rows: readonly { provider?: unknown; status?: unknown; device_id?: unknown; user_id: string }[], memberIds: readonly string[], deviceId: string): Map<ReminderCellSource, string[]>;
export function legacyReminderSourceEnabled(modules: unknown, source: string): boolean;

export function activeReminderCellFeedPlan(settings: unknown, nowMs?: number): { views: { slot: number; sources: ReminderCellSource[] | null }[]; allSources: boolean };
