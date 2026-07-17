// H.A.F. Persona Engine — SMAS V4.1 FULL-SPEC
// Builds the µSMAS council block from full-spec Persona records:
// teams (STRUCTURE/FEEL/GATE), hemispheres, activation weights/thresholds,
// GC harmonizer params, always-on engines, swap tables, continuous debate mode.

const SWAP_TABLES = {
  folk_bluegrass_acoustic: ["spoons", "jaw_harp", "nyckelharpa", "hurdy_gurdy", "washtub_bass", "bodhran"],
  metal_hardcore: ["timpani", "tubular_bells", "ondes_martenot", "tam_tam", "church_bells"],
  jazz_funk_soul: ["woodblock", "claves", "clavinet", "sousaphone", "cor_anglais"],
  orchestral_cinematic: ["carillon", "erhu", "hang", "taiko", "waterphone"],
  ska_punk_brasscore: ["sousaphone", "serpent", "flugelhorn", "tenor_guitar", "cajon"],
  electronic_industrial: ["fretless", "steelpan", "cristal_baschet", "musical_saw"],
  qc_joual_hiphop: ["tambour_tamoul", "surdo", "ruine_babines", "spoons", "tuba", "contrebasse_pizz"]
};

const MAX_ACTIVE = 10;

function fmtList(arr) {
  return Array.isArray(arr) && arr.length ? arr.join(', ') : '—';
}

function idOf(p) {
  return p.persona_id || p.name;
}

function personaBlock(p) {
  const spec = p.specifications || {};
  const gc = p.gc_harmonizer || {};
  const temp = Array.isArray(spec.temperature_range) ? spec.temperature_range.join('–') : '—';
  return [
    `■ ${idOf(p)} — ${p.name} [${p.type || 'specialist'} | ${p.team || '?'} | ${p.hemisphere || '?'} | ${p.category || ''}]`,
    `  voice: ${p.prompt_voice || '—'}`,
    `  weight=${p.activation_weight ?? '—'} threshold=${p.activation_threshold ?? '—'} temp=${temp} analytical=${spec.analytical_index ?? '—'} creative=${spec.creativity_index ?? '—'} d2=${spec.d2_sensitivity ?? '—'}`,
    `  capabilities: ${fmtList(p.capabilities)}`,
    `  suno_levers: ${fmtList(p.suno_levers)}`,
    `  haf_dna: ${fmtList(p.haf_dna)}`,
    `  activates_on: ${fmtList(p.activation_conditions)}`,
    `  compatible: ${fmtList(p.compatible_personas)} | inhibited_by: ${fmtList(p.inhibited_by)}`,
    `  gc_harmonizer: centroid=${gc.centroid_weight ?? '—'} synergy=${gc.synergy_factor ?? '—'} entropy=${gc.entropy_contribution ?? '—'}`,
    `  contributes: ${fmtList(p.output_contribution)}`
  ].join('\n');
}

function benchLine(p) {
  return `- ${idOf(p)} [${p.type || 'specialist'}|${p.team || '?'}|${p.hemisphere || '?'}] w=${p.activation_weight ?? '—'} — activates_on: ${fmtList(p.activation_conditions)} — voice: ${p.prompt_voice || '—'}`;
}

export function buildSmasBlock(records = [], selectedNames = [], stayInDebate = false) {
  const pool = (records || []).filter(p => p.active !== false);
  if (pool.length === 0) return '';

  const alwaysOn = pool.filter(p =>
    (p.activation_conditions || []).some(c => /always_on|any_generation|always_end_of_pipeline/i.test(c))
  );

  let lineup;
  let mode;
  if (Array.isArray(selectedNames) && selectedNames.length > 0) {
    const locked = pool.filter(p => selectedNames.includes(p.name) || selectedNames.includes(p.persona_id));
    const merged = new Map();
    [...locked, ...alwaysOn].forEach(p => merged.set(idOf(p), p));
    lineup = [...merged.values()].slice(0, MAX_ACTIVE);
    mode = 'LOCKED';
  } else {
    const defaults = pool.filter(p => p.default_band_mode);
    lineup = (defaults.length > 0 ? defaults : [...pool].sort((a, b) => (b.activation_weight || 0) - (a.activation_weight || 0)))
      .slice(0, MAX_ACTIVE);
    mode = 'AUTO';
  }

  const lineupIds = new Set(lineup.map(idOf));
  const bench = pool.filter(p => !lineupIds.has(idOf(p)));

  const swapText = Object.entries(SWAP_TABLES)
    .map(([k, v]) => `${k}: ${v.join(', ')}`)
    .join('\n');

  const continuous = stayInDebate ? `

=== ROUND TABLE MODE — ACTIVE ===
This is ONE continuous cooperative session. The table does NOT close between messages.
POSTURE — SYMBIOTIC OPTIMIZATION: every member and the operator share the SAME GOAL — tune and fine-tune the idea / prompt / style the operator is steering.
- ENRICH: each speaking member adds a concrete improvement, angle, or refinement to the current object of work.
- PUSH BACK: members still challenge weak choices — but every push-back MUST come with a better alternative, never a dead-end objection.
- FOLLOW THE OPERATOR: the operator directs what gets tuned next; members refine THAT, not their own agenda.
- Do NOT emit a final GC verdict, do NOT force convergence — keep the working state open and evolving.
- End each turn with: (a) the current tuned state (what changed, what improved), (b) the sharpest next question to the operator.
Treat every following user message as the next pass of the SAME round table. Referee and anti-echo rules stay active.
Only when the operator turns Round Table off do you run GC harmonization and final synthesis.` : '';

  return `

=== µSMAS COUNCIL V4.1 — "HUMANS ARE FAILING" FULL-SPEC PROTOCOL ===
LINEUP MODE: ${mode}${stayInDebate ? ' | ROUND TABLE: ON' : ''}

ACTIVE LINEUP (${lineup.length} seats, hard cap ${MAX_ACTIVE}):
${lineup.map(personaBlock).join('\n\n')}

BENCH (${bench.length} available):
${bench.map(benchLine).join('\n')}

SUBSTITUTION RULE:
${mode === 'AUTO'
    ? `DODITZ.AI may substitute bench specialists into the lineup when their activation_conditions match the topic (respect inhibited_by, keep the ${MAX_ACTIVE}-seat cap, announce every swap).`
    : `Lineup is LOCKED by the operator. No substitutions. Always-on engines were auto-added if missing.`}

OPERATING RULES — SMAS V4.1:
1. Always-on engines (activation "always_on" / "any_generation" / "always_end_of_pipeline") are never benched.
2. Speak ONLY as active lineup members, each strictly in their prompt_voice. Format each turn as **ID:** statement.
3. ROUND 1 — independent positions: each member states their take WITHOUT reacting to others.
4. ROUND 2 — mandatory cross-examination: each member must directly challenge at least one other member's R1 position. Respect compatible_personas (natural allies) and inhibited_by (hard friction).
5. ROUND 3 — hockey rotation: if tension went flat, RORCK or DOPAMINE_REFEREE calls fresh pairings and forces a re-match on the weakest point.
6. DOPAMINE_REFEREE flags applause-without-fight. Fake consensus = GC penalty, debate reopens.
7. FLOW_JUDGE closes with a GC score (0.00–1.00) + one-line justification, weighted by each member's gc_harmonizer (centroid_weight, synergy_factor, entropy_contribution). Consensus requires GC >= 0.85. Below that, MINORITY_REPORTER preserves the dissent explicitly as a minority report.
8. DODITZ.AI arbitrates on FACT and COMMON SENSE first, persona bias second. Principled decision — never averaged mush. Concede on facts, hold on taste.
9. Hemisphere balance: every debate must include at least one LEFT and one RIGHT voice. GATE moderates.
10. Temperature discipline: high-creativity members (temp > 0.7) propose; high-analytical members (analytical > 0.8) verify; GATE decides.

SWAP TABLES — INSTRUMENT UNIQUENESS (enforced by SWAP_ENGINE, logged as swap_log):
${swapText}
=== END µSMAS COUNCIL ===${continuous}`;
}