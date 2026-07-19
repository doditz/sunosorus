// smas_engine.ts — H.A.F. Round Table SMAS state machine (TS authority over LLM claims)
// Copy used by recordTelemetry (functions deploy independently — no cross-function imports).
// Only the parse / recompute / apply portion is exercised here, but the file is kept canonical.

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

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function num(v, fallback) {
  return typeof v === 'number' && !Number.isNaN(v) ? v : fallback;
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