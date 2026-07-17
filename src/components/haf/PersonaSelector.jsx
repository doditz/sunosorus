import React from 'react';
import { Users2, Check } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export default function PersonaSelector({ personas, selected, onChange }) {
  const toggle = (name) => {
    onChange(selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name]);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
            selected.length
              ? 'bg-neon-warm/10 border-neon-warm text-neon-warm'
              : 'bg-neon-bg border-neon-muted text-neon-muted hover:text-neon-cyan hover:border-neon-cyan/50'
          }`}
          title="µSMAS lineup — AUTO lets context pick the optimal members"
        >
          <Users2 className="w-3 h-3" />
          {selected.length ? `LINEUP ×${selected.length}` : 'LINEUP: AUTO'}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 bg-neon-surface border-neon-cyan/40 p-2" align="start">
        <div className="text-[9px] font-mono uppercase tracking-widest text-neon-muted px-2 py-1">
          µSMAS council lineup — none selected = auto context-optimal pick
        </div>
        <button
          onClick={() => onChange([])}
          className={`w-full text-left px-2 py-1.5 text-[11px] font-mono rounded-sm flex items-center justify-between ${
            selected.length === 0 ? 'text-neon-green bg-neon-green/10' : 'text-neon-text hover:bg-neon-bg'
          }`}
        >
          AUTO — context picks the members
          {selected.length === 0 && <Check className="w-3 h-3" />}
        </button>
        <div className="h-px bg-neon-cyan/20 my-1" />
        {personas.map(p => (
          <button
            key={p.id || p.name}
            onClick={() => toggle(p.name)}
            className={`w-full text-left px-2 py-1.5 text-[11px] font-mono rounded-sm flex items-center justify-between gap-2 ${
              selected.includes(p.name) ? 'text-neon-warm bg-neon-warm/10' : 'text-neon-text hover:bg-neon-bg'
            }`}
            title={p.prompt_voice || p.expertise || ''}
          >
            <span className="truncate">
              {p.name}
              {p.team && <span className="text-neon-muted ml-1.5 text-[9px]">[{p.type || ''}|{p.team}]</span>}
            </span>
            {selected.includes(p.name) && <Check className="w-3 h-3 shrink-0" />}
          </button>
        ))}
        {personas.length === 0 && (
          <div className="px-2 py-1.5 text-[10px] font-mono text-neon-muted">
            No personas in library — the default band roster is used.
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}