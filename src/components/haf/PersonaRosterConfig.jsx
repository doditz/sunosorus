import React from 'react';

export default function PersonaRosterConfig({ personas, onToggle }) {
  return (
    <div className="space-y-1">
      <div className="text-[9px] font-mono text-neon-muted pb-1">
        Active members are eligible for council lineups. Benched (inactive) members never enter debates.
      </div>
      {personas.map(p => (
        <div key={p.id} className="flex items-center gap-3 px-3 py-1.5 border border-neon-cyan/20 rounded-sm bg-neon-surface/20">
          <button
            onClick={() => onToggle(p)}
            className={`w-8 h-4 rounded-full border relative transition-colors shrink-0 ${p.active ? 'bg-neon-green/30 border-neon-green' : 'bg-neon-bg border-neon-muted'}`}
            title={p.active ? 'Bench this member' : 'Activate this member'}
          >
            <span className={`absolute top-0.5 w-2.5 h-2.5 rounded-full transition-all ${p.active ? 'right-0.5 bg-neon-green' : 'left-0.5 bg-neon-muted'}`} />
          </button>
          <span className={`text-[11px] font-mono w-40 truncate ${p.active ? 'text-neon-green' : 'text-neon-muted'}`}>{p.name}</span>
          <span className="text-[9px] font-mono text-neon-cyan w-20 shrink-0">{p.team || '—'}</span>
          <span className="text-[9px] font-mono text-neon-muted shrink-0">{p.type || ''}</span>
          <span className="ml-auto text-[9px] font-mono text-neon-muted truncate">{p.persona_id}</span>
        </div>
      ))}
    </div>
  );
}