import React from 'react';
import { X } from 'lucide-react';
import DiagCheckRow from '@/components/haf/DiagCheckRow';

export default function DiagnosticRunDetails({ run, onClose }) {
  if (!run) return null;
  return <section className="border border-neon-cyan/50 bg-neon-surface/40 p-4 space-y-3"><div className="flex"><h3 className="text-[11px] text-neon-cyan font-mono">RUN {run.id}</h3><button onClick={onClose} className="ml-auto text-neon-muted"><X className="w-4 h-4" /></button></div><div className="text-[10px] text-neon-muted font-mono">{run.trigger?.replace('_',' ').toUpperCase()} · {run.mode?.toUpperCase()} · {new Date(run.generated_at).toLocaleString()} · {run.duration_ms}ms</div><div className="space-y-1">{(run.checks || []).map((check, index) => <DiagCheckRow key={index} check={check} />)}</div><pre className="max-h-64 overflow-auto border border-neon-cyan/20 bg-neon-bg p-3 text-[9px] text-neon-text">{JSON.stringify({ summary: run.summary, repairs: run.repairs, audit: run.audit, config_snapshot: run.config_snapshot }, null, 2)}</pre></section>;
}