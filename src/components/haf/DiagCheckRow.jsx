import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export default function DiagCheckRow({ check }) {
  const pass = check.status === 'pass';
  return (
    <div className={`flex items-start gap-3 px-3 py-2 border rounded-sm font-mono text-[11px] ${
      pass ? 'border-neon-green/40 bg-neon-green/5' : 'border-neon-danger bg-neon-danger/10'
    }`}>
      {pass
        ? <CheckCircle2 className="w-3.5 h-3.5 text-neon-green shrink-0 mt-0.5" />
        : <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={pass ? 'text-neon-text' : 'text-red-400'}>{check.name}</span>
          <span className="text-neon-muted">· {check.latency_ms}ms</span>
        </div>
        <div className={`text-[10px] break-words ${pass ? 'text-neon-muted' : 'text-red-400'}`}>{check.detail}</div>
      </div>
    </div>
  );
}