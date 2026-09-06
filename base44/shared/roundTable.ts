import { councilContext } from './councilContext.ts';
import { councilPool, completeCouncilRound, selectLineup, shouldRotate, rotateCouncil } from './councilRotation.ts';
import { defaultState, scoreComplexity, pickPass, buildStatusHeader, buildPassScript, TELEMETRY_CONTRACT } from './smasEngine.ts';

export async function prepareRoundTable(base44, user, args, records) {
  const { session_id, messages, personas = [], turn_id, debug_smas = false, debug_rounds = 0 } = args;
  if (debug_smas && user.role !== 'admin') throw new Error('Council diagnostics require an administrator.');
  if (!debug_smas && (!session_id || !turn_id)) throw new Error('Save the session and provide a turn ID before starting a Round Table reply.');
  const session = session_id ? await base44.entities.ChatSession.get(session_id) : null;
  if (session && (session.created_by_id ? session.created_by_id !== user.id : session.created_by !== user.email)) throw new Error('This is not your council session.');
  const pool = councilPool(records);
  const state = { ...defaultState(), ...(session?.round_table_state || {}) };
  // Old sessions had only a cohort counter; migrate conservatively without inventing extra rounds.
  if (!Object.keys(state.seat_tenure || {}).length) for (const id of state.lineup) state.seat_tenure[id] = Math.min(3, state.messages_since_rotate || 0);
  state.previous_focus = state.context_profile?.focus || null;
  state.context_profile = await councilContext(base44, messages, session, pool, state.context_profile);
  const text = [...(messages || [])].reverse().find(m=>m.role==='user')?.content || '';
  scoreComplexity(state, `${state.context_profile.summary}\n${text}`);
  selectLineup(state, pool, personas);
  const reason = shouldRotate(state, pool);
  if (reason) rotateCouncil(state, pool, reason);
  pickPass(state, text);
  const trace = [];
  // Admin-only in-memory scheduling probe. These are fixtures, never live completed debates.
  if (debug_smas && debug_rounds) {
    const probe = structuredClone(state);
    for (let i=0; i<Math.min(9,Math.max(0,Number(debug_rounds)||0)); i++) {
      completeCouncilRound(probe);
      selectLineup(probe,pool,personas);
      const trigger=shouldRotate(probe,pool);
      if(trigger) rotateCouncil(probe,pool,trigger);
      const seated = probe.lineup.map(id => pool.find(p => p.persona_id === id));
      trace.push({fixture_round:probe.round_index, moderator_present:probe.lineup.includes('DODITZ_AI'), balanced:['STRUCTURE','FEEL','GATE'].every(t => seated.some(p => p.team === t)), critical_seat:seated.some(p => p.type === 'atypical_critical'), lineup:[...probe.lineup], swaps:probe.rotation_this_turn, blocked:probe.rotation_blocked});
    }
  }
  state.pending_turn = { id: turn_id || 'diagnostic-only', started_at: new Date().toISOString() };
  if (!debug_smas) await base44.entities.ChatSession.update(session_id,{round_table_state:state});
  const seated=state.lineup.map(id=>pool.find(p=>p.persona_id===id));
  const block=`=== RUNTIME-ASSIGNED HAF COUNCIL — ROUND TABLE ===\nOnly DODITZ_AI is permanently locked. All other seats, including engines, rotate; never re-add an unseated persona because of old always-on instructions or transcript patterns. Operator selections are initial preferences, not permanent locks. Speak as every assigned persona once, by **ID:**, with DODITZ_AI moderating. No persona may assign seats itself. Each critique must build on prior work and deliver improved musical material.\nACTIVE LINEUP (${seated.length}):\n${seated.map(p=>JSON.stringify(p)).join('\n')}\nCONTEXT (AI interpretation, not objective fact): ${state.context_profile.summary}\nKeep this cooperative table open; follow the operator's current task and preserve accepted material. Announce actual rotation events from the runtime header, never invented swaps.\n=== END COUNCIL ===`;
  return { state, block, header:buildStatusHeader(state), script:buildPassScript(state.pass_type)+'\n\n'+TELEMETRY_CONTRACT, trace };
}
export function councilDiagnostic(prepared) {
  const s=prepared.state;
  return { diagnostic_only:true, persisted:false, context_summary:s.context_profile.summary, focus:s.context_profile.focus, lineup:s.lineup, moderator_present:s.lineup.includes('DODITZ_AI'), inferred_relevance:Object.entries(s.context_profile.relevance).sort((a,b)=>b[1].score-a[1].score).slice(0,4).map(([id,r])=>({id,score:r.score,source_index:r.source_index})), fixture_invariants: { moderator_always_present:prepared.trace.every(t=>t.moderator_present), teams_always_balanced:prepared.trace.every(t=>t.balanced), critical_seat_always_present:prepared.trace.every(t=>t.critical_seat), moderator_never_swapped:prepared.trace.every(t=>t.swaps.every(x=>x.out!=='DODITZ_AI')) }, scheduling_fixtures:prepared.trace.map(t=>({round:t.fixture_round,swaps:t.swaps.map(x=>`${x.out}->${x.in}`),blocked:t.blocked})) };
}