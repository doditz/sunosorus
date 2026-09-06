import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { defaultState, parseTelemetry, recomputeGC, applyTelemetry } from '../../shared/smasEngine.ts';
import { completeCouncilRound } from '../../shared/councilRotation.ts';

// Records a Round Table assistant message's [[HAF_TELEMETRY]] footer against the session state.
// TS authority: recomputes GC from agents + SMRCE + ARS + code-applied penalties;
// the model's footer GC is a proposal only.
// dry_run: true → parse + recompute without touching any session (testing).

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { session_id, content, turn_id, dry_run = false } = await req.json();
    if (dry_run && user.role !== 'admin') return Response.json({ error: 'Administrator required' }, { status: 403 });
    if (!content) return Response.json({ error: 'content required' }, { status: 400 });
    if (!dry_run && !session_id) return Response.json({ error: 'session_id required' }, { status: 400 });

    let state = null;
    if (dry_run) {
      state = defaultState();
    } else {
      const sess = await base44.entities.ChatSession.get(session_id);
      if (!sess || (sess.created_by_id ? sess.created_by_id !== user.id : sess.created_by !== user.email)) return Response.json({ error: 'Forbidden' }, { status: 403 });
      state = (sess && sess.round_table_state && sess.round_table_state.mode === 'ROUND_TABLE')
        ? sess.round_table_state
        : defaultState();
    }

    if (!dry_run) {
      if (turn_id && (state.completed_turn_ids || []).includes(turn_id)) return Response.json({ telemetry: state.last_telemetry, state, duplicate: true });
      if (!turn_id || state.pending_turn?.id !== turn_id) return Response.json({ error: 'Council turn is missing or stale; it was not counted.' }, { status: 409 });
    }
    const finish = () => {
      if (!dry_run) state.completed_turn_ids = [...(state.completed_turn_ids || []), turn_id].slice(-30);
      state.pending_turn = null;
    };
    const tel = parseTelemetry(content);
    const agentKeys = ['semantic', 'musical_coherence', 'joual_authenticity', 'uniqueness', 'safety'];
    const valid = tel && agentKeys.every(k => Number.isFinite(tel.agents?.[k]) && tel.agents[k] >= 0 && tel.agents[k] <= 1)
      && ['SMRCE','ARS','CA','echo_rate','cov'].every(k => Number.isFinite(tel[k]) && tel[k] >= 0 && tel[k] <= 1);
    if (!valid) {
      // The reply completed even when its score footer did not. No fabricated GC value.
      completeCouncilRound(state);
      state.missing_footer_streak = (state.missing_footer_streak || 0) + 1;
      state.last_telemetry = null;
      state.last_pass = state.pass_type;
      if (state.pass_type === 'foundation') state.foundation_done = true;
      if (['challenge','rechallenge'].includes(state.pass_type)) state.challenge_done = true;
      finish();
      if (!dry_run) await base44.entities.ChatSession.update(session_id, { round_table_state: state });
      return Response.json({ telemetry: null, state, note: 'Reply counted; convergence unavailable because the footer is missing or invalid.' });
    }
    if (!dry_run) Object.assign(tel, { lineup: state.lineup, pass_type: state.pass_type, round_index: state.round_index, tier: state.tier, T: state.T });

    // Persona teams for TS TBI recompute (fallback: footer TBI)
    let personaTeams = {};
    try {
      const recs = await base44.entities.Persona.filter({ active: true }, '-created_date', 100);
      (recs || []).forEach(p => { personaTeams[p.persona_id || p.name] = p.team; });
    } catch (_e) {
      personaTeams = {};
    }

    const computed = recomputeGC(tel, state, personaTeams);
    applyTelemetry(state, tel, computed);
    finish();

    if (!dry_run) {
      await base44.entities.ChatSession.update(session_id, { round_table_state: state });
    }

    return Response.json({
      telemetry: state.last_telemetry,
      state,
      rotate_armed: state.force_rotate || null,
      gc_history: state.gc_history
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}