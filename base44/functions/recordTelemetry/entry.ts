import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { defaultState, parseTelemetry, recomputeGC, applyTelemetry } from './smas_engine.ts';

// Records a Round Table assistant message's [[HAF_TELEMETRY]] footer against the session state.
// TS authority: recomputes GC from agents + SMRCE + ARS + code-applied penalties;
// the model's footer GC is a proposal only.
// dry_run: true → parse + recompute without touching any session (testing).

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { session_id, content, dry_run = false } = await req.json();
    if (!content) return Response.json({ error: 'content required' }, { status: 400 });
    if (!dry_run && !session_id) return Response.json({ error: 'session_id required' }, { status: 400 });

    let state = null;
    if (dry_run) {
      state = defaultState();
    } else {
      const sess = await base44.entities.ChatSession.get(session_id);
      state = (sess && sess.round_table_state && sess.round_table_state.mode === 'ROUND_TABLE')
        ? sess.round_table_state
        : defaultState();
    }

    const tel = parseTelemetry(content);
    if (!tel) {
      // Protocol violation: footer missing → GC nulled, stagnation penalty armed for next turn.
      state.missing_footer_streak = (state.missing_footer_streak || 0) + 1;
      state.messages_since_rotate = (state.messages_since_rotate || 0) + 1;
      if (!dry_run) await base44.entities.ChatSession.update(session_id, { round_table_state: state });
      return Response.json({ telemetry: null, note: 'footer_missing_gc_nulled_stagnation_armed' });
    }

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

    if (!dry_run) {
      await base44.entities.ChatSession.update(session_id, { round_table_state: state });
    }

    return Response.json({
      telemetry: state.last_telemetry,
      rotate_armed: state.force_rotate || null,
      gc_history: state.gc_history
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});