import React from 'react';
import { estimateMessagesTokens, contextBudget } from '@/lib/token-estimate';
import { cn } from '@/lib/utils';

export default function ContextMeter({ messages, model }) {
  const used = estimateMessagesTokens(messages);
  const max = contextBudget(model);
  const pct = Math.min(100, (used / max) * 100);

  let tone = 'bg-neon-green text-neon-green';
  if (pct > 60) tone = 'bg-neon-warm text-neon-warm';
  if (pct > 85) tone = 'bg-neon-burn text-neon-burn';

  return (
    <div className="flex items-center gap-2 text-[10px] font-mono" title="Estimated token count (~4 chars/token)">
      <span className="text-neon-muted uppercase tracking-wider">EST. CTX</span>
      <div className="w-24 h-1.5 rounded-sm bg-neon-bg border border-neon-cyan/30 overflow-hidden">
        <div className={cn('h-full transition-all', tone.split(' ')[0])} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn(tone.split(' ')[1])}>
        {used.toLocaleString()} / {max.toLocaleString()}
      </span>
    </div>
  );
}