import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { ChevronDown, ChevronUp, Users, Loader2 } from 'lucide-react';
import PersonaActivityRow from './PersonaActivityRow';

export default function PersonaActivityBoard() {
  const [open, setOpen] = useState(true);
  const [rows, setRows] = useState(null);

  useEffect(() => {
    (async () => {
      const me = await base44.auth.me().catch(() => null);
      if (!me?.id) {
        setRows([]);
        return;
      }
      const [acts, logs] = await Promise.all([
        base44.entities.PersonaActivation.filter({ created_by_id: me.id }, '-created_date', 1000).catch(() => []),
        base44.entities.GenerationLog.filter({ created_by_id: me.id, source: 'chat' }, '-created_date', 500).catch(() => [])
      ]);
      const promptSessions = new Set(logs.map(l => l.session_id).filter(Boolean));
      const agg = {};
      for (const a of acts) {
        if (!agg[a.persona_id]) agg[a.persona_id] = { persona_id: a.persona_id, turns: 0, rtTurns: 0, sessionSet: new Set() };
        const r = agg[a.persona_id];
        r.turns += a.turns || 1;
        if (a.round_table) r.rtTurns += a.turns || 1;
        if (a.session_id) r.sessionSet.add(a.session_id);
      }
      const list = Object.values(agg).map(r => {
        const hit = [...r.sessionSet].filter(s => promptSessions.has(s)).length;
        return { ...r, sessions: r.sessionSet.size, promptSessions: hit, conversion: r.sessionSet.size ? hit / r.sessionSet.size : 0 };
      }).sort((a, b) => b.turns - a.turns);
      setRows(list);
    })();
  }, []);

  const maxTurns = rows?.length ? rows[0].turns : 0;

  return (
    <div className="border border-neon-cyan/30 rounded-sm bg-neon-surface/30">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-[10px] font-mono uppercase tracking-widest text-neon-cyan hover:bg-neon-surface/50 transition-colors"
      >
        <Users className="w-3.5 h-3.5" />
        ⬢ PERSONA ACTIVITY — µSMAS DEBATES
        <span className="ml-auto">{open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-1.5">
          <div className="text-[9px] font-mono text-neon-muted pb-1">
            Turns parsed from your debate transcripts · % = share of this persona's sessions that produced a finalized Suno prompt · your data only
          </div>
          {rows === null && (
            <div className="flex items-center gap-2 text-[10px] font-mono text-neon-cyan py-3">
              <Loader2 className="w-3 h-3 animate-spin" /> LOADING ACTIVITY…
            </div>
          )}
          {rows !== null && rows.length === 0 && (
            <div className="text-[10px] font-mono text-neon-muted py-3">
              No debate turns recorded yet — run a µSMAS chat and activity will appear here.
            </div>
          )}
          {rows !== null && rows.map(r => (
            <PersonaActivityRow key={r.persona_id} row={r} maxTurns={maxTurns} />
          ))}
        </div>
      )}
    </div>
  );
}