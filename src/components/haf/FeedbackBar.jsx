import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Pencil, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const OPTIONS = [
  { id: 'accepted', label: 'ACCEPT AS-IS', icon: ThumbsUp, tone: 'text-neon-green border-neon-green bg-neon-green/10' },
  { id: 'tweaked', label: 'TWEAKED', icon: Pencil, tone: 'text-neon-warm border-neon-warm bg-neon-warm/10' },
  { id: 'rejected', label: 'REJECT', icon: ThumbsDown, tone: 'text-neon-burn border-neon-burn bg-neon-burn/10' }
];

export default function FeedbackBar({ onRate, disabled }) {
  const [given, setGiven] = useState(null);

  const pick = (id) => {
    if (given) return;
    setGiven(id);
    onRate?.(id);
  };

  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-3">
      <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">
        ◈ FEEDBACK · TRAINS THE OPTIMIZER AGENT
      </div>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(o => {
          const Icon = o.icon;
          const active = given === o.id;
          return (
            <button
              key={o.id}
              onClick={() => pick(o.id)}
              disabled={disabled || !!given}
              className={cn(
                'flex items-center justify-center gap-1.5 px-2 py-2 rounded-sm border text-[10px] font-mono tracking-wider transition-all disabled:opacity-50',
                active ? o.tone : 'border-neon-muted text-neon-muted hover:border-neon-cyan/50 hover:text-neon-cyan'
              )}
            >
              {active ? <Check className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
              {o.label}
            </button>
          );
        })}
      </div>
      {given && (
        <div className="text-[10px] font-mono text-neon-muted mt-2 tracking-wider">
          › Recorded. The optimizer agent will analyze this on the next run.
        </div>
      )}
    </div>
  );
}