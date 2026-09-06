import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';

function download(run) {
  const blob = new Blob([JSON.stringify(run, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `diagnostic-${run.generated_at.replace(/[:.]/g, '-')}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function DiagnosticHistory({ refreshKey }) {
  const [runs, setRuns] = useState([]);
  useEffect(() => { base44.entities.DiagnosticRun.list('-created_date', 25).then(setRuns); }, [refreshKey]);
  if (!runs.length) return null;
  return (
    <section>
      <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">◈ LAST {runs.length}/25 DIAGNOSTIC RUNS</div>
      <div className="space-y-1.5">
        {runs.map(run => (
          <div key={run.id} className="flex items-center gap-3 border border-neon-cyan/30 bg-neon-surface/40 px-3 py-2 rounded-sm font-mono text-[10px]">
            <span className={run.overall === 'PASS' ? 'text-neon-green' : 'text-red-400'}>{run.overall}</span>
            <span className="text-neon-text">{run.trigger.replace('_', ' ').toUpperCase()} · {run.mode.toUpperCase()}</span>
            <span className="text-neon-muted">{new Date(run.generated_at).toLocaleString()}</span>
            <button className="ml-auto text-neon-cyan hover:text-neon-green" onClick={() => download(run)} title="Download JSON"><Download className="w-3.5 h-3.5" /></button>
          </div>
        ))}
      </div>
    </section>
  );
}