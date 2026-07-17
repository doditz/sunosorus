import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export default function PersonaActivityRow({ row, maxTurns }) {
  const [open, setOpen] = useState(false);
  const pct = maxTurns ? Math.round((row.turns / maxTurns) * 100) : 0;
  return (
    <div className="border border-neon-cyan/20 rounded-sm bg-neon-surface/20">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-mono hover:bg-neon-surface/40 transition-colors"
      >
        {open ? <ChevronDown className="w-3 h-3 text-neon-cyan shrink-0" /> : <ChevronRight className="w-3 h-3 text-neon-muted shrink-0" />}
        <span className="text-neon-green w-36 truncate text-left">{row.persona_id}</span>
        <div className="flex-1 h-1.5 bg-neon-bg rounded-sm overflow-hidden">
          <div className="h-full bg-neon-cyan" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-neon-text w-16 text-right">{row.turns} turns</span>
        <span className={`w-12 text-right ${row.conversion >= 0.5 ? 'text-neon-green' : 'text-neon-warm'}`}>
          {row.sessions ? `${Math.round(row.conversion * 100)}%` : '—'}
        </span>
      </button>
      {open && (
        <div className="px-8 pb-2.5 grid grid-cols-2 gap-x-6 gap-y-1 text-[10px] font-mono text-neon-muted">
          <span>Round Table turns: <span className="text-neon-burn">{row.rtTurns}</span></span>
          <span>Standard debate turns: <span className="text-neon-text">{row.turns - row.rtTurns}</span></span>
          <span>Sessions active in: <span className="text-neon-cyan">{row.sessions}</span></span>
          <span>Sessions → finalized prompt: <span className="text-neon-green">{row.promptSessions}</span></span>
        </div>
      )}
    </div>
  );
}