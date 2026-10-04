import React, { useState } from 'react';
import { Anchor, ChevronDown, ChevronRight, Copy, Check, X } from 'lucide-react';

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
      className="flex items-center gap-1 text-[9px] font-mono px-2 py-0.5 rounded-sm border border-neon-green/50 text-neon-green hover:bg-neon-green/10"
    >
      {copied ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
      {copied ? 'COPIED' : 'COPY'}
    </button>
  );
}

export default function SessionBasePanel({ base, onClear }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-neon-green/30 bg-neon-surface/30 px-4 py-2">
      <div className="flex items-center gap-2">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-2 text-[10px] font-mono text-neon-green neon-glow-green">
          {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          <Anchor className="w-3 h-3" />
          SESSION BASE · SAVED
        </button>
        <span className="text-[9px] font-mono text-neon-muted">
          {base.style && '◈ STYLE'} {base.lyrics && '◈ LYRICS'}
        </span>
        <button onClick={onClear} className="ml-auto text-[9px] font-mono text-neon-muted hover:text-neon-burn flex items-center gap-1" title="Clear base (allows a new base to be captured)">
          <X className="w-3 h-3" /> CLEAR
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-2">
          {base.style && (
            <div className="border border-neon-cyan/30 rounded-sm p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-mono text-neon-cyan uppercase">Style Base</span>
                <CopyBtn text={base.style} />
              </div>
              <pre className="text-[10px] font-mono text-neon-text whitespace-pre-wrap break-words max-h-32 overflow-y-auto">{base.style}</pre>
            </div>
          )}
          {base.lyrics && (
            <div className="border border-neon-cyan/30 rounded-sm p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-mono text-neon-cyan uppercase">Lyrics Base</span>
                <CopyBtn text={base.lyrics} />
              </div>
              <pre className="text-[10px] font-mono text-neon-text whitespace-pre-wrap break-words max-h-40 overflow-y-auto">{base.lyrics}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}