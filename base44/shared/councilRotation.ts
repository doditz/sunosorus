export const MODERATOR = 'DODITZ_AI';
export const ROTATE_AFTER = 3;
const capacity = { SOLO: 4, MINI: 5, FULL: 8, DEEP: 10 };
export function councilPool(records) {
  const unique = new Map();
  for (const p of records || []) if (p.active !== false && p.persona_id && !unique.has(p.persona_id)) unique.set(p.persona_id, p);
  return [...unique.values()];
}
function fit(state, p) { return state.context_profile?.relevance?.[p.persona_id]?.score ?? 0; }
function valid(ids, pool) {
  const ps = ids.map(id => pool.find(p => p.persona_id === id)).filter(Boolean);
  return ids.includes(MODERATOR) && new Set(ids).size === ids.length && ps.length === ids.length
    && ['STRUCTURE','FEEL','GATE'].every(t => ps.some(p => p.team === t))
    && ps.some(p => p.type === 'atypical_critical')
    && ['LEFT','RIGHT'].every(h => ps.some(p => p.hemisphere === h));
}
function rank(state, p) {
  const id = p.persona_id;
  const benchRounds = Math.max(0, (state.round_index || 0) - (state.last_benched_round?.[id] ?? 0));
  return fit(state, p) * 0.8 + Math.min(benchRounds, 12) * 0.015 + (p.activation_weight || 0) * 0.05 - (state.service_rounds?.[id] || 0) * 0.002;
}
export function selectLineup(state, records = [], selected = []) {
  const pool = councilPool(records);
  if (!pool.some(p => p.persona_id === MODERATOR)) throw new Error('DODITZ.AI must be active before the council can run.');
  state.locked = [MODERATOR];
  state.seat_tenure ||= {};
  state.service_rounds ||= {};
  state.last_benched_round ||= {};
  state.rotation_this_turn = [];
  state.rotation_blocked = null;
  const old = state.lineup || [];
  // Keep a valid established cohort, rather than undoing previous rotations on every request.
  if (old.length <= 10 && valid(old, pool)) {
    state.bench = pool.map(p => p.persona_id).filter(id => !old.includes(id));
    return;
  }
  const preferred = new Set(selected.map(n => pool.find(p => p.persona_id === n || p.name === n)?.persona_id));
  const ranked = pool.filter(p => p.persona_id !== MODERATOR).sort((a,b) => (rank(state,b) + (preferred.has(b.persona_id) ? 0.2 : 0)) - (rank(state,a) + (preferred.has(a.persona_id) ? 0.2 : 0)) || a.persona_id.localeCompare(b.persona_id));
  // Find a valid four-seat seed jointly: critic insertion must never evict the sole team/hemisphere.
  let seed = null, best = -Infinity;
  for (let a=0; a<ranked.length; a++) for (let b=a+1; b<ranked.length; b++) for (let c=b+1; c<ranked.length; c++) {
    const ps = [ranked[a],ranked[b],ranked[c]];
    const ids = [MODERATOR,...ps.map(p=>p.persona_id)];
    const score = ps.reduce((s,p)=>s+rank(state,p)+(preferred.has(p.persona_id)?0.2:0),0);
    if (score > best && valid(ids,pool)) { best=score; seed=ids; }
  }
  if (!seed) throw new Error('The active roster cannot supply balanced teams, left/right voices and a critical seat alongside DODITZ.AI.');
  for (const p of ranked) if (seed.length < (capacity[state.tier] || 5) && !seed.includes(p.persona_id)) seed.push(p.persona_id);
  state.lineup = seed;
  state.bench = pool.map(p=>p.persona_id).filter(id=>!seed.includes(id));
  for (const id of seed) if (!old.includes(id)) state.seat_tenure[id] = 0;
  state.selection_reason = old.length ? 'roster_repair' : 'initial_context_selection';
}
export function shouldRotate(state, records = []) {
  if ((state.lineup || []).some(id => id !== MODERATOR && (state.seat_tenure?.[id] || 0) >= ROTATE_AFTER)) return 'R1_cadence';
  if (state.force_rotate) return state.force_rotate;
  const previous = state.previous_focus;
  if (previous && previous !== state.context_profile?.focus && (state.round_index || 0) > 0) return 'R4_context_shift';
  const pool = councilPool(records);
  const improvesFit = (state.lineup || []).filter(id => id !== MODERATOR).some(out => pool.some(p =>
    (state.bench || []).includes(p.persona_id) && fit(state, p) - (state.context_profile?.relevance?.[out]?.score || 0) >= 0.35
    && valid(state.lineup.map(id => id === out ? p.persona_id : id), pool)));
  if ((state.messages_since_rotate || 0) >= 1 && improvesFit) return 'R4_context_fit';
  const g=state.gc_history || [];
  if (g.length>=3 && Math.abs(g.at(-1)-g.at(-2))<0.03 && Math.abs(g.at(-2)-g.at(-3))<0.03) return 'R2_stagnation';
  if (state.tension_last===false && state.last_pass==='challenge') return 'R3_no_tension';
  return null;
}
export function rotateCouncil(state, records, reason='R1_cadence') {
  const pool=councilPool(records), byId=new Map(pool.map(p=>[p.persona_id,p]));
  const originalBench = new Set(state.bench || []);
  const due=(state.lineup || []).filter(id=>id!==MODERATOR && (state.seat_tenure[id] || 0)>=ROTATE_AFTER);
  const exits=(due.length ? due : state.lineup.filter(id=>id!==MODERATOR)).sort((a,b)=>(state.seat_tenure[b]||0)-(state.seat_tenure[a]||0) || fit(state,byId.get(a))-fit(state,byId.get(b)));
  const limit=due.length || 1;
  const swaps=[];
  for (const out of exits) {
    if (swaps.length>=limit) break;
    const candidates=pool.filter(p=>originalBench.has(p.persona_id) && !state.lineup.includes(p.persona_id)
      && (state.last_benched_round[p.persona_id] == null || state.round_index-state.last_benched_round[p.persona_id]>=2)
      && (!reason.startsWith('R4') || fit(state,p) >= fit(state,byId.get(out)) + 0.15)
      && valid(state.lineup.map(id=>id===out?p.persona_id:id),pool));
    candidates.sort((a,b)=>rank(state,b)-rank(state,a) || a.persona_id.localeCompare(b.persona_id));
    const incoming=candidates[0];
    if (!incoming) continue;
    const id=incoming.persona_id;
    const entry={ out, in:id, reason, at:state.round_index || 0, timestamp:new Date().toISOString(), fit_estimate:fit(state,incoming), rationale:state.context_profile?.relevance?.[id]?.rationale || '', evidence:state.context_profile?.relevance?.[id]?.evidence || '' };
    state.lineup=state.lineup.map(x=>x===out?id:x);
    state.last_benched_round[out]=state.round_index || 0;
    state.seat_tenure[out]=0;
    state.seat_tenure[id]=0;
    swaps.push(entry);
    originalBench.delete(id);
  }
  state.bench=pool.map(p=>p.persona_id).filter(id=>!state.lineup.includes(id));
  state.rotation_this_turn=swaps;
  state.rotation_log=[...(state.rotation_log || []),...swaps].slice(-60);
  state.recently_benched=Object.keys(state.last_benched_round).filter(id=>state.round_index-state.last_benched_round[id]<2);
  if (swaps.length) { state.messages_since_rotate=0; state.force_rotate=null; }
  const overdue=state.lineup.filter(id=>id!==MODERATOR && (state.seat_tenure[id]||0)>=ROTATE_AFTER);
  state.rotation_blocked=overdue.length ? `No eligible balanced replacement yet for: ${overdue.join(', ')}` : (!swaps.length ? 'No eligible replacement outside the two-round cooldown.' : null);
  return swaps;
}
export function completeCouncilRound(state) {
  state.round_index=(state.round_index || 0)+1;
  state.messages_since_rotate=(state.messages_since_rotate || 0)+1;
  state.seat_tenure ||= {};
  state.service_rounds ||= {};
  for (const id of state.lineup || []) {
    state.seat_tenure[id]=(state.seat_tenure[id] || 0)+1;
    state.service_rounds[id]=(state.service_rounds[id] || 0)+1;
  }
}