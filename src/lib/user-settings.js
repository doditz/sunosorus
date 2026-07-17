import { base44 } from '@/api/base44Client';

// Per-user config store backed by the UserSettings entity (RLS = owner only).
// A module-level cache + save queue keeps reads cheap and prevents duplicate records.
let cache; // undefined = not loaded yet, null = no record exists
let queue = Promise.resolve();

export async function loadSettings() {
  if (cache !== undefined) return cache;
  const list = await base44.entities.UserSettings.list('-updated_date', 1);
  cache = list[0] || null;
  return cache;
}

export function getSettingsCache() {
  return cache || null;
}

async function doSave(patch) {
  if (cache === undefined) {
    await loadSettings().catch(() => { cache = null; });
  }
  if (cache) {
    await base44.entities.UserSettings.update(cache.id, patch);
    cache = { ...cache, ...patch };
  } else {
    cache = await base44.entities.UserSettings.create(patch);
  }
  return cache;
}

export function saveSettingsPatch(patch) {
  queue = queue.then(() => doSave(patch));
  const result = queue;
  queue = queue.catch(() => {});
  return result;
}