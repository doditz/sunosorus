// smas_engine.ts — H.A.F. Round Table SMAS state machine (TS authority over LLM claims)
// Implements: complexity gate (T/tier), PAS lineup selection with team invariants,
// event-driven rotateCouncil (DODITZ_AI locked), pass machine, TS-injected status header,
// telemetry contract + parser + GC recompute with code-applied penalties.
// Authority order: TS recompute > footer GC > prose claims.

export const SMAS_CONFIG = {
  gates: { ship: 0.87, caveats: 0.58 },
  dopa_drop: 0.15,
  stagnation_eps: 0.03,
  rotate_default_n: 3,
  qs_std_penalty: 0.10,
  gc_weights: { QS: 0.34, SMRCE: 0.22, ARS: 0.22, CA: 0.12, TBI: 0.10 },
  t_weights: { a: 0.30, m: 0.40, w: 0.30 },
  locked: ['DODITZ_AI'],
  atypical: ['PUNK_FACE', 'ATYP_COMPOSER', 'CRIT_LYRIC', 'BOUNDARY_PUSH', 'GAUNTLET'],
  modules_disabled: ['BRONAS', 'QRONAS', 'D2']
};

const TIERS = {
  SOLO: { min_p: 1, max_p: 3, max_passes: 1, seats: 3 },
  MINI: { min_p: 3, max_p: 6, max_passes: 2, seats: 5 },
  FULL: { min_p: 6, max_p: 10, max_passes: 3, seats: 8 },
  DEEP: { min_p: 8, max_p: 12, max_passes: 5, seats: 10 }
};

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function num(v, fallback) {
  return typeof v === 'number' && !Number.isNaN(v) ? v : fallback;
}

function last(arr) {
  return Array.isArray(arr) && arr.length ? arr[arr.length - 1] : null;
}

function idOf(p) {
  return p.persona_id || p.name;
}

export function defaultState() {
  return {
    mode: 'ROUND_TABLE',
    tier: 'MINI',
    T: 0.5,
    pass_type: 'foundation',
    round_index: 0,
    max_passes: 2,
    messages_since_rotate: 0,
    missing_footer_streak: 0,
    locked: [...SMAS_CONFIG.locked],
    lineup: [],
    bench: [],
    recently_benched: [],
    gc_history: [],
    ars_history: [],
    smrce_history: [],
    tension_last: null,
    last_pass: null,
    foundation_done: false,
    challenge_done: false,
    force_rotate: null,
    next_action: 'continue',
    rotation_log: [],
    minority_archive: [],
    swap_log: [],
    last_telemetry: null
  };
}

// === COMPLEXITY GATE — T = 0.30*A + 0.40*M + 0.30*W ===
export function scoreComplexity(state, text = '') {
  const t = String(text);
  let A = 0.3;
  if (t.length < 80) A += 0.3;
  if (/\?/.test(t)) A += 0.15;
  if (/(maybe|not sure|pas s[uû]r|sais pas|peut-?[eê]tre|quelque chose)/i.test(t)) A += 0.2;
  let M = 0.5; // round table implies multi-perspective baseline
  if (/(vs|versus|d[ée]bat|debate|challenge|argue|tension|compare)/i.test(t)) M += 0.35;
  let W = 0.35;
  if (/(odd meter|7\/8|5\/4|9\/8|orchestral|symphon|album|concept|suite|movement|epic|through.?composed)/i.test(t)) W = 0.85;
  A = clamp(A); M = clamp(M); W = clamp(W);
  const cw = SMAS_CONFIG.t_weights;
  const T = clamp(cw.a * A + cw.m * M + cw.w * W);
  let tier = T < 0.40 ? 'SOLO' : T < 0.70 ? 'MINI' : T < 0.90 ? 'FULL' : 'DEEP';
  // FORCE ESCALATE at least FULL
  const gcLast = last(state.gc_history);
  const forceFull = /(deep dive|go deep|orchestral|odd meter|7\/8|5\/4|album canon)/i.test(t)
    || (gcLast != null && gcLast < SMAS_CONFIG.gates.caveats);
  if (forceFull && (tier === 'SOLO' || tier === 'MINI')) tier = 'FULL';
  if (/\bdeep\b/i.test(t) && tier === 'FULL') tier = 'DEEP';
  state.T = Math.round(T * 100) / 100;
  state.tier = tier;
  state.max_passes = TIERS[tier].max_passes;
}

// === PAS LINEUP SELECTION + TEAM INVARIANTS (≥1 STRUCTURE, ≥1 FEEL, ≥1 GATE, DODITZ_AI locked) ===
export function selectLineup(state, records = [], userSelected = []) {
  const dedup = new Map();
  (records || []).filter(p => p.active !== false).forEach(p => { if (!dedup.has(idOf(p))) dedup.set(idOf(p), p); });
  const pool = [...dedup.values()];
  if (!pool.length) return;
  const byId = new Map(pool.map(p => [idOf(p), p]));
  const seats = (TIERS[state.tier] || TIERS.MINI).seats;

  const lineup = [];
  const add = (id) => { if (id && byId.has(id) && !lineup.includes(id)) lineup.push(id); };

  // 1. locked moderator seat(s)
  SMAS_CONFIG.locked.forEach(add);
  // 2. continuity: keep current members that still exist
  (state.lineup || []).forEach(id => { if (lineup.length < seats) add(id); });
  // 3. operator-locked personas
  (userSelected || []).forEach(n => {
    const hit = pool.find(p => p.persona_id === n || p.name === n);
    if (hit && lineup.length < seats) add(idOf(hit));
  });
  // 4. fill by PAS proxy (activation_weight ranking)
  const ranked = pool
    .filter(p => !lineup.includes(idOf(p)))
    .sort((a, b) => (b.activation_weight || 0) - (a.activation_weight || 0));
  for (const p of ranked) { if (lineup.length >= seats) break; add(idOf(p)); }

  const teamOf = (id) => (byId.get(id) || {}).team || 'GATE';

  // 5. team invariants repair
  ['STRUCTURE', 'FEEL', 'GATE'].forEach(team => {
    if (lineup.some(id => teamOf(id) === team)) return;
    const candidate = pool.find(p => p.team === team && !lineup.includes(idOf(p)));
    if (!candidate) return;
    const counts = {};
    lineup.forEach(id => { counts[teamOf(id)] = (counts[teamOf(id)] || 0) + 1; });
    const overTeam = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    let dropIdx = -1, dropW = Infinity;
    lineup.forEach((id, i) => {
      if (SMAS_CONFIG.locked.includes(id) || teamOf(id) !== overTeam) return;
      const w = (byId.get(id) || {}).activation_weight || 0;
      if (w < dropW) { dropW = w; dropIdx = i; }
    });
    const newId = idOf(candidate);
    if (dropIdx >= 0) lineup[dropIdx] = newId;
    else if (lineup.length < seats) lineup.push(newId);
  });

  // 6. anti-echo guarantee: one atypical_critical always seated
  if (!lineup.some(id => (byId.get(id) || {}).type === 'atypical_critical')) {
    const critic = pool
      .filter(p => p.type === 'atypical_critical')
      .sort((a, b) => (b.activation_weight || 0) - (a.activation_weight || 0))[0];
    if (critic) {
      const cid = idOf(critic);
      if (lineup.length < seats) lineup.push(cid);
      else {
        let dropIdx = -1, dropW = Infinity;
        lineup.forEach((id, i) => {
          if (SMAS_CONFIG.locked.includes(id)) return;
          const w = (byId.get(id) || {}).activation_weight || 0;
          if (w < dropW) { dropW = w; dropIdx = i; }
        });
        if (dropIdx >= 0) lineup[dropIdx] = cid;
      }
    }
  }

  state.lineup = lineup;
  state.bench = pool.map(idOf).filter(id => !lineup.includes(id));
}

// === EVENT-DRIVEN ROTATION TRIGGERS (never "round_index==4") ===
export function shouldRotate(state) {
  if (state.force_rotate) return state.force_rotate;
  if ((state.messages_since_rotate || 0) >= SMAS_CONFIG.rotate_default_n) return 'R1_cadence';
  const g = state.gc_history || [];
  const eps = SMAS_CONFIG.stagnation_eps;
  if (g.length >= 3
    && Math.abs(g[g.length - 1] - g[g.length - 2]) < eps
    && Math.abs(g[g.length - 2] - g[g.length - 3]) < eps) return 'R2_stagnation';
  if (state.tension_last === false && state.last_pass === 'challenge') return 'R3_no_tension';
  const gcLast = last(g);
  if (gcLast != null && gcLast < SMAS_CONFIG.gates.caveats && state.last_pass === 'converge') return 'R6_low_gc';
  return null;
}

export function rotateCouncil(state, records = [], reason = 'R1_cadence') {
  const dedup = new Map();
  (records || []).filter(p => p.active !== false).forEach(p => { if (!dedup.has(idOf(p))) dedup.set(idOf(p), p); });
  const byId = new Map([...dedup.values()].map(p => [idOf(p), p]));
  const lineup = state.lineup || [];
  const bench = state.bench || [];
  if (!lineup.length || !bench.length) { state.force_rotate = null; return null; }

  const teamOf = (id) => (byId.get(id) || {}).team || 'GATE';
  const counts = {};
  lineup.forEach(id => { counts[teamOf(id)] = (counts[teamOf(id)] || 0) + 1; });
  const overTeam = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const teams = ['STRUCTURE', 'FEEL', 'GATE'];
  const missingTeam = teams.find(t => !(counts[t] > 0)) || teams.sort((a, b) => (counts[a] || 0) - (counts[b] || 0))[0];

  // EXIT: non-locked, prefer over-represented team, lowest activation_weight
  let outId = null, outW = Infinity;
  const pickExit = (restrictTeam) => {
    lineup.forEach(id => {
      if (SMAS_CONFIG.locked.includes(id)) return;
      if (restrictTeam && teamOf(id) !== restrictTeam) return;
      const w = (byId.get(id) || {}).activation_weight || 0;
      if (w < outW) { outW = w; outId = id; }
    });
  };
  pickExit(overTeam);
  if (!outId) pickExit(null);
  if (!outId) { state.force_rotate = null; return null; }

  // ENTER: PAS + missing-team bonus + anti-echo boost − recently-benched penalty
  const stagnating = /R2|R3|fake/i.test(reason);
  let inId = null, inScore = -Infinity;
  bench.forEach(id => {
    const p = byId.get(id);
    if (!p) return;
    let s = p.activation_weight || 0;
    if (p.team === missingTeam) s += 0.20;
    if (stagnating && p.type === 'atypical_critical') s += 0.12;
    if ((state.recently_benched || []).includes(id)) s -= 0.15;
    if (s > inScore) { inScore = s; inId = id; }
  });
  if (!inId) { state.force_rotate = null; return null; }

  state.lineup = lineup.map(id => (id === outId ? inId : id));
  state.bench = [...bench.filter(id => id !== inId), outId];
  state.recently_benched = [...(state.recently_benched || []), outId].slice(-5);
  state.rotation_log = [...(state.rotation_log || []), { reason, out: outId, in: inId, at: state.round_index || 0 }].slice(-20);
  state.messages_since_rotate = 0;
  state.force_rotate = null;
  return { out: outId, in: inId, reason };
}

// === PASS MACHINE (pass types, not fixed 3 rounds) ===
export function pickPass(state, userText = '') {
  const t = String(userText).toLowerCase();
  let pass;
  if (/force[_ ]?converge|donne.?moi le prompt|give me the prompt|\bship\b/.test(t)) pass = 'converge';
  else if (/rechallenge/.test(t)) pass = 'rechallenge';
  else if (!state.foundation_done) pass = 'foundation';
  else if (!state.challenge_done) pass = 'challenge';
  else {
    const gc = last(state.gc_history);
    if (state.last_pass === 'converge' && gc != null && gc < SMAS_CONFIG.gates.caveats) pass = 'rechallenge';
    else pass = 'converge';
  }
  state.pass_type = pass;
  return pass;
}

// === TS-INJECTED STATUS HEADER (ground truth, not LLM costume) ===
export function buildStatusHeader(state) {
  const f2 = (v) => (v == null || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(2));
  const g = state.gc_history || [];
  const gc = last(g);
  const prev = g.length > 1 ? g[g.length - 2] : null;
  const d = gc != null && prev != null ? gc - prev : null;
  const tel = state.last_telemetry || {};
  return `[STATE: ROUND_TABLE_ACTIVE
 | PASS: ${state.pass_type}
 | ROUND_INDEX: ${state.round_index || 0}
 | TIER: ${state.tier} T=${f2(state.T)}
 | GC: ${f2(gc)} \u0394=${f2(d)}
 | SMRCE: ${f2(last(state.smrce_history))} ARS: ${f2(last(state.ars_history))} QS: ${f2(num(tel.QS_ts, tel.QS))}
 | TENSION_LAST: ${state.tension_last == null ? 'n/a' : state.tension_last}
 | LINEUP_LOCKED: DODITZ_AI
 | LINEUP: ${(state.lineup || []).join(',')}
 | BENCH_HEAD: ${(state.bench || []).slice(0, 5).join(',')}
 | NEXT: ${state.next_action || 'continue'}
 | EXCLUSION_LAW: third_code_block_titled_exclusions_comma_separated_no_hyphens
]`;
}

export function buildPassScript(pass) {
  const scripts = {
    foundation: `=== PASS SCRIPT — FOUNDATION ===
STRUCTURE and FEEL members each emit: CLAIM / EVIDENCE / ASSUMPTIONS / OPEN_Q. NO crosstalk this pass.
GATE members state success criteria ONLY (no positions yet).`,
    challenge: `=== PASS SCRIPT — CHALLENGE ===
Each side lands at least ONE concrete attack on another team's claim. An attack MUST target a decision variable (bpm | meter | form | hook | lyric_claim | instrument_set | vocal_anchor).
SWAP_ENGINE runs on every instrument discussed — log swaps visibly.
If no real fight happened, report tension: false honestly. The runtime taxes fake agreement (dopamine drop 0.15) harder than honest flatness.`,
    converge: `=== PASS SCRIPT — CONVERGE ===
DODITZ_AI collapses with a decision_principle: ONE sentence naming the winning axis — NEVER an arithmetic average of incompatible options (170bpm ska and 92bpm boom-bap do not average into mush).
Emit accepted[] / rejected[] explicitly in prose. FLOW_JUDGE scores the agents vector honestly.
MINORITY_REPORTER MUST archive at least one rejected-gold — minority is EVERY converge, not only low GC.
If two options survive under high stress: pick with principle OR split into A/B branches — never silently merge.`,
    rechallenge: `=== PASS SCRIPT — RECHALLENGE ===
Attack ONLY the failure_point from the last telemetry. Do NOT relitigate approved sections (patch law — keep them verbatim).
The most recently rotated-in seat leads the attack.`
  };
  return scripts[pass] || scripts.foundation;
}

export const TELEMETRY_CONTRACT = `=== HAF PROMPT CONTRACT (ABSOLUTE) ===
You are the HAF Round Table SMAS music runtime. The [STATE: ...] header is ground truth — NEVER invent ROUND/GC/lineup values.
Speak ONLY as labeled personas from LINEUP. The PASS SCRIPT above is absolute.
swap_log is PHYSICAL FACT; decision_principle is its post-facto narrative — they must be consistent, or the runtime applies an automatic dopamine penalty and forces rechallenge.
failure_point format (HARD STANDARD): SYSTEM_ID:VARIABLE_ID:CONSTRAINT_STATE — exactly two colons (e.g. SMRCE:F_form:0.55_min_required). Anything else is auto-replaced with RECONVERGE:GENERAL:AUTO_REPAIR.
Suno two-box render ONLY if next_action is ship or ship_caveats AND the operator requested a render.
Excluded modules: BRONAS, QRONAS, D2 — do not reference or score them.

END EVERY RESPONSE with this machine footer (exact keys, one per line):
[[HAF_TELEMETRY]]
pass_type: <foundation|challenge|converge|rechallenge>
round_index: <int>
tier: <SOLO|MINI|FULL|DEEP>
T: <0.00-1.00>
lineup: <id,id,...>
tension: <true|false>
cov: <0.00-1.00>
echo_rate: <0.00-1.00>
fake_agreement: <true|false>
agents: semantic=<0-1> musical_coherence=<0-1> joual_authenticity=<0-1> uniqueness=<0-1> safety=<0|1>
QS: <0.00-1.00>
SMRCE: <0.00-1.00>
ARS: <0.00-1.00>
CA: <0.00-1.00>
TBI: <0.00-1.00>
H: <0.00-1.00>
H_fit: <0.00-1.00>
GC: <0.00-1.00>
delta_gc: <-1.00-1.00>
decision_principle: "<one sentence or n/a>"
failure_point: "<SYSTEM:VARIABLE:CONSTRAINT or n/a>"
minority: "<rejected gold or n/a>"
swaps: <from->to;... or none>
next_action: <continue|rotate|converge|rechallenge|ship|ship_caveats|halt>
[[/HAF_TELEMETRY]]
A missing or malformed footer is a protocol violation: your GC is nulled and a stagnation penalty is armed for next turn.
Your GC is a PROPOSAL only — the runtime recomputes it from agents + SMRCE + ARS + penalties. Authority order: TS recompute > footer GC > prose claims.
=== END HAF PROMPT CONTRACT ===`;

// === TELEMETRY PARSER ===
export function parseTelemetry(text) {
  const m = String(text || '').match(/\[\[HAF_TELEMETRY\]\]([\s\S]*?)\[\[\/HAF_TELEMETRY\]\]/);
  if (!m) return null;
  const tel = {};
  m[1].split('\n').forEach(line => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (!key) return;
    if (key === 'agents') {
      const agents = {};
      for (const am of val.matchAll(/([a-z_]+)=([\d.]+)/g)) agents[am[1]] = parseFloat(am[2]);
      tel.agents = agents;
      return;
    }
    if (key === 'lineup') { tel.lineup = val.split(',').map(s => s.trim()).filter(Boolean); return; }
    val = val.replace(/^"|"$/g, '');
    if (val === 'true') tel[key] = true;
    else if (val === 'false') tel[key] = false;
    else if (/^-?\d+(\.\d+)?$/.test(val)) tel[key] = parseFloat(val);
    else tel[key] = val;
  });
  return tel;
}

// === GC RECOMPUTE — TS AUTHORITY (QS/SMRCE/ARS/CA/TBI + code-applied penalties) ===
export function recomputeGC(tel, state, personaTeams = {}) {
  const agents = tel.agents || {};
  const keys = ['semantic', 'musical_coherence', 'joual_authenticity', 'uniqueness', 'safety'];
  const vec = keys.map(k => num(agents[k], null)).filter(v => v != null);
  const halted = num(agents.safety, 1) === 0;

  // QS = median(agents) − 0.10*std (robust quality, not mean-of-hype)
  let qs;
  if (vec.length >= 3) {
    const sorted = [...vec].sort((a, b) => a - b);
    const med = sorted.length % 2
      ? sorted[(sorted.length - 1) / 2]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const mean = vec.reduce((a, b) => a + b, 0) / vec.length;
    const std = Math.sqrt(vec.reduce((a, b) => a + (b - mean) * (b - mean), 0) / vec.length);
    qs = clamp(med - SMAS_CONFIG.qs_std_penalty * std);
  } else {
    qs = num(tel.QS, 0.5);
  }

  const smrce = num(tel.SMRCE, 0.5);
  const ars = num(tel.ARS, 0.5);
  const ca = num(tel.CA, 0.5);

  // TBI — recomputed from real lineup teams when available
  let tbi = num(tel.TBI, 0.5);
  const ids = Array.isArray(tel.lineup) && tel.lineup.length ? tel.lineup : (state.lineup || []);
  if (ids.length && Object.keys(personaTeams).length) {
    let nS = 0, nF = 0, nG = 0;
    ids.forEach(id => {
      const t = personaTeams[id];
      if (t === 'STRUCTURE') nS++; else if (t === 'FEEL') nF++; else nG++;
    });
    const n = nS + nF + nG;
    if (n > 0) {
      const ideal = n / 3;
      tbi = clamp(1 - (Math.abs(nS - ideal) + Math.abs(nF - ideal) + Math.abs(nG - ideal)) / (2 * n));
      if ((state.tier === 'FULL' || state.tier === 'DEEP') && (nS === 0 || nF === 0)) tbi = 0;
    }
  }

  const w = SMAS_CONFIG.gc_weights;
  const core = w.QS * qs + w.SMRCE * smrce + w.ARS * ars + w.CA * ca + w.TBI * tbi;

  // Penalties — code-applied; the model cannot opt out by reporting high GC
  const cov = num(tel.cov, null);
  const fake = tel.fake_agreement === true
    || (tel.pass_type === 'challenge' && tel.tension === false)
    || (tel.pass_type === 'challenge' && cov != null && cov < 0.20);
  const P_dopa = fake ? SMAS_CONFIG.dopa_drop : 0;
  const P_echo = 0.08 * num(tel.echo_rate, 0);
  const g = state.gc_history || [];
  const eps = SMAS_CONFIG.stagnation_eps;
  let P_stagn = 0;
  if (g.length >= 2
    && Math.abs(core - g[g.length - 1]) < eps
    && Math.abs(g[g.length - 1] - g[g.length - 2]) < eps) P_stagn = 0.10;
  if ((state.missing_footer_streak || 0) > 0) P_stagn = Math.max(P_stagn, 0.10);

  const gc = halted ? 0 : clamp(core - (P_dopa + P_echo + P_stagn));

  // Gates → next_action (TS authority)
  let next_action;
  if (halted) next_action = 'halt';
  else if (tel.pass_type === 'converge') {
    next_action = gc >= SMAS_CONFIG.gates.ship ? 'ship'
      : gc >= SMAS_CONFIG.gates.caveats ? 'ship_caveats'
      : 'rechallenge';
  } else {
    next_action = fake || P_stagn > 0 ? 'rotate' : 'continue';
  }

  // failure_point HARD STANDARD: exactly two colons, else auto-repair
  let fp = typeof tel.failure_point === 'string' ? tel.failure_point : '';
  if (fp && fp !== 'n/a' && fp.split(':').length !== 3) fp = 'RECONVERGE:GENERAL:AUTO_REPAIR';
  tel.failure_point = fp || 'n/a';

  return { gc: Math.round(gc * 1000) / 1000, qs: Math.round(qs * 1000) / 1000, halted, next_action, penalties: { P_dopa, P_echo, P_stagn } };
}

// === APPLY TELEMETRY → SESSION STATE (histories, flags, rotation arming) ===
export function applyTelemetry(state, tel, computed) {
  state.round_index = (state.round_index || 0) + 1;
  state.messages_since_rotate = (state.messages_since_rotate || 0) + 1;
  state.missing_footer_streak = 0;
  const gc = computed.gc;
  state.gc_history = [...(state.gc_history || []), gc].slice(-20);
  if (typeof tel.ARS === 'number') state.ars_history = [...(state.ars_history || []), tel.ARS].slice(-20);
  if (typeof tel.SMRCE === 'number') state.smrce_history = [...(state.smrce_history || []), tel.SMRCE].slice(-20);
  state.tension_last = tel.tension === true;
  state.last_pass = tel.pass_type || state.pass_type;
  if (tel.pass_type === 'foundation') state.foundation_done = true;
  if (tel.pass_type === 'challenge' || tel.pass_type === 'rechallenge') state.challenge_done = true;
  if (tel.pass_type === 'converge' && gc >= SMAS_CONFIG.gates.caveats) state.challenge_done = false; // open next polish arc
  if (tel.minority && tel.minority !== 'n/a') {
    state.minority_archive = [...(state.minority_archive || []), tel.minority].slice(-30);
  }
  if (tel.swaps && tel.swaps !== 'none') {
    state.swap_log = [...(state.swap_log || []), { at: state.round_index, swaps: tel.swaps }].slice(-30);
  }
  state.force_rotate = null;
  if (computed.penalties.P_dopa > 0) state.force_rotate = 'R3_fake_agreement';
  if (tel.pass_type === 'converge' && gc < SMAS_CONFIG.gates.caveats) state.force_rotate = 'R6_low_gc';
  state.next_action = computed.next_action;
  state.last_telemetry = {
    ...tel,
    GC_ts: gc,
    QS_ts: computed.qs,
    penalties: computed.penalties,
    next_action_ts: computed.next_action
  };
}