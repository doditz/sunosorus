import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Check, X, Loader2 } from 'lucide-react';

export default function SuggestionCard({ suggestion, onAccept, onReject }) {
  const [busy, setBusy] = useState(false);

  const handle = async (fn) => {
    setBusy(true);
    await fn(suggestion.id);
    setBusy(false);
  };

  return (
    <div className="bg-neon-surface/60 border border-neon-green/50 rounded-sm p-4 space-y-2 neon-border-green">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-[9px] font-mono uppercase tracking-widest text-neon-green mb-1">
            ⬡ AGENT SUGGESTION · [{suggestion.category}] · P{suggestion.priority}
            {suggestion.scope_genre ? ` · ${suggestion.scope_genre}` : ''}
          </div>
          <div className="text-sm font-mono text-neon-text font-semibold">{suggestion.title}</div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            size="sm"
            onClick={() => handle(onAccept)}
            disabled={busy}
            className="bg-neon-green/10 hover:bg-neon-green/30 text-neon-green border border-neon-green h-7 px-2 text-[10px] font-mono"
          >
            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3 mr-1" />} ACCEPT
          </Button>
          <Button
            size="sm"
            onClick={() => handle(onReject)}
            disabled={busy}
            variant="ghost"
            className="text-neon-muted hover:text-neon-burn h-7 px-2 text-[10px] font-mono"
          >
            <X className="w-3 h-3 mr-1" /> REJECT
          </Button>
        </div>
      </div>

      <div className="bg-neon-bg border border-neon-cyan/30 rounded-sm p-2.5 text-xs font-mono text-neon-cyan">
        › {suggestion.proposed_rule}
      </div>

      {suggestion.rationale && (
        <div className="text-[11px] font-mono text-neon-muted italic">{suggestion.rationale}</div>
      )}

      {suggestion.evidence && suggestion.evidence.length > 0 && (
        <div className="text-[10px] font-mono text-neon-muted space-y-0.5">
          {suggestion.evidence.map((e, i) => (
            <div key={i} className="truncate">· {e}</div>
          ))}
        </div>
      )}
    </div>
  );
}