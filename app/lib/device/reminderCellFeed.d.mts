export function reminderFeedForSlot<T extends Record<string, unknown>>(feed: T, slot: number, mask: number): T | { items: unknown[]; coming_up: unknown };
export function reminderProfileForCell(cell: unknown): 'compact' | 'standard' | 'spacious';
export function reminderProfilesForCells(cells: unknown[]): string;
