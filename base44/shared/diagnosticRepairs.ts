function validTimeZone(value) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return true;
  } catch (_error) {
    return false;
  }
}

async function dedupeBy(db, entityName, field) {
  const rows = await db[entityName].list('-created_date', 500);
  const seen = new Set();
  const duplicateIds = [];
  for (const row of rows) {
    const value = row[field];
    if (!value) continue;
    if (seen.has(value)) duplicateIds.push(row.id);
    else seen.add(value);
  }
  if (duplicateIds.length) await db[entityName].deleteMany({ id: { $in: duplicateIds } });
  return duplicateIds.length;
}

export async function applySafeRepairs(base44, enabled = {}) {
  const db = base44.asServiceRole.entities;
  const repairs = [];
  if (enabled.repair_knowledge_duplicates !== false) {
    const changes = await dedupeBy(db, 'KnowledgeBase', 'key');
    repairs.push({ name: 'KnowledgeBase duplicate keys', status: changes ? 'repaired' : 'clean', changes });
  }
  if (enabled.repair_persona_duplicates !== false) {
    const changes = await dedupeBy(db, 'Persona', 'persona_id');
    repairs.push({ name: 'Persona duplicate IDs', status: changes ? 'repaired' : 'clean', changes });
  }
  if (enabled.repair_user_settings !== false) {
    const settings = await db.UserSettings.list('-updated_date', 500);
    const updates = [];
    for (const row of settings) {
      const patch = { id: row.id };
      if (row.default_temperature !== undefined && (!Number.isFinite(row.default_temperature) || row.default_temperature < 0 || row.default_temperature > 1.5)) patch.default_temperature = Number.isFinite(row.default_temperature) ? Math.min(1.5, Math.max(0, row.default_temperature)) : 0.62;
      if (row.timezone && !validTimeZone(row.timezone)) patch.timezone = 'America/Toronto';
      if (Array.isArray(row.default_personas)) {
        const normalized = [...new Set(row.default_personas.filter(v => typeof v === 'string').map(v => v.trim()).filter(Boolean))];
        if (JSON.stringify(normalized) !== JSON.stringify(row.default_personas)) patch.default_personas = normalized;
      }
      if (Object.keys(patch).length > 1) updates.push(patch);
    }
    if (updates.length) await db.UserSettings.bulkUpdate(updates);
    repairs.push({ name: 'User settings normalization', status: updates.length ? 'repaired' : 'clean', changes: updates.length });
  }
  return repairs;
}