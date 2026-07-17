import { base44 } from '@/api/base44Client';

// Debate turns are formatted as **ID:** per the µSMAS protocol.
// We only count IDs that exist in the persona roster — no guessing.
export function parsePersonaTurns(content, knownIds) {
  const counts = {};
  const re = /\*\*([A-Z][A-Z0-9_.]{2,}?)\s*:?\*\*|^([A-Z][A-Z0-9_.]{2,}?)\s*:/gm;
  let m;
  while ((m = re.exec(content || '')) !== null) {
    const id = (m[1] || m[2] || '').replace(/\./g, '_');
    if (knownIds.has(id)) counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

// Fire-and-forget: one activation record per persona per assistant message.
// RLS on PersonaActivation scopes every record to the current user only.
export function recordPersonaActivations({ content, personas, sessionId, roundTable }) {
  const knownIds = new Set((personas || []).map(p => p.persona_id).filter(Boolean));
  if (knownIds.size === 0) return;
  const counts = parsePersonaTurns(content, knownIds);
  const rows = Object.entries(counts).map(([persona_id, turns]) => ({
    persona_id,
    turns,
    round_table: !!roundTable,
    session_id: sessionId || ''
  }));
  if (rows.length === 0) return;
  base44.entities.PersonaActivation.bulkCreate(rows).catch(() => {});
}