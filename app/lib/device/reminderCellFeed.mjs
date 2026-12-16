// A single API response serves every reminder cell. A configured slot with
// missing/invalid data is unavailable, never silently replaced by the all-source feed.
export function reminderFeedForSlot(feed, slot, mask) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 16 || !(mask & (1 << slot))) return feed;
  const views = Array.isArray(feed?.cell_views) ? feed.cell_views : [];
  const view = views.find(entry => entry?.slot === slot);
  const pool = Array.isArray(feed?.cell_item_pool) ? feed.cell_item_pool : [];
  if (!view || !Array.isArray(view.item_indices) || view.item_indices.length > 10) throw new Error('Missing or invalid filtered reminder cell');
  return {
    items: view.item_indices.map(index => {
      if (!Number.isInteger(index) || index < 0 || index >= pool.length || !pool[index] || typeof pool[index] !== 'object') throw new Error('Invalid reminder cell index');
      return pool[index];
    }),
    coming_up: view.coming_up,
  };
}

export function reminderProfileForCell(cell) {
  const h = Number(cell?.h), w = Number(cell?.w);
  if (h <= 120 || w < 250) return 'compact';
  if (w >= 600 && h >= 360) return 'spacious';
  return 'standard';
}
export function reminderProfilesForCells(cells) {
  const profiles = new Set(cells.map(reminderProfileForCell));
  return ['compact', 'standard', 'spacious'].filter(profile => profiles.has(profile)).join(',') || 'standard';
}
