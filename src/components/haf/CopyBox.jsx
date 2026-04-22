import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

/**
 * A real copy-paste box with a one-click copy button.
 * Used to replace markdown fenced code blocks in chat replies.
 */
export default function CopyBox({ label = 'BLOCK', content = '', tone = 'cyan' }) {
  const [copied, setCopied] = useState(false);
  const toneMap = {
    cyan: { border: 'border-neon-cyan/50', label: 'text-neon-cyan', text: 'text-neon-text' },
    green: { border: 'border-neon-green/60', label: 'text-neon-green neon-glow-green', text: 'text-neon-green' },
    warm: { border: 'border-neon-warm/60', label: 'text-neon-warm', text: 'text-neon-warm' },
  };
  const t = toneMap[tone] || toneMap.cyan;

  const copy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`my-2 bg-neon-bg border ${t.border} rounded-sm overflow-hidden`}>
      <div className={`flex items-center justify-between px-3 py-1.5 border-b ${t.border} bg-neon-surface/40`}>
        <span className={`text-[10px] uppercase tracking-widest font-mono ${t.label}`}>◈ {label}</span>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-mono text-neon-muted tabular-nums">{content.length} chars</span>
          <button
            onClick={copy}
            className="flex items-center gap-1 text-[10px] font-mono text-neon-muted hover:text-neon-green px-2 py-0.5 rounded-sm border border-transparent hover:border-neon-green/40"
          >
            {copied ? <><Check className="w-3 h-3 text-neon-ok" /> COPIED</> : <><Copy className="w-3 h-3" /> COPY</>}
          </button>
        </div>
      </div>
      <pre className={`p-3 text-xs font-mono whitespace-pre-wrap break-words ${t.text}`}>{content}</pre>
    </div>
  );
}