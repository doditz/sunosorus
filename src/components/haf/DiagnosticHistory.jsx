import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import DiagnosticHistoryFilters from '@/components/haf/DiagnosticHistoryFilters';
import DiagnosticRunDetails from '@/components/haf/DiagnosticRunDetails';

function download(run) {
  const blob = new Blob([JSON.stringify(run, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `diagnostic-${run.generated_at.replace(/[:.]/g, '-')}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function DiagnosticHistory({ refreshKey, focusRunId }) {
  const [runs, setRuns] = useState([]), [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ overall: 'ALL', trigger: 'ALL', mode: 'ALL' });
  const load = () => base44.entities.DiagnosticRun.list('-created_date', 100).then(setRuns);
  useEffect(() => { load(); }, [refreshKey]);
  useEffect(() => { if (focusRunId) setSelected(runs.find(run => run.id === focusRunId) || null); }, [focusRunId, runs]);
  const visible = useMemo(() => runs.filter(run => Object.entries(filters).every(([key, value]) => value === 'ALL' || run[key] === value)), [runs, filters]);
  const remove = async run => { if (window.confirm('Delete this diagnostic run?')) { await base44.entities.DiagnosticRun.delete(run.id); if (selected?.id === run.id) setSelected(null); load(); } };
  const clear = async () => { if (visible.length && window.confirm(`Delete ${visible.length} visible diagnostic runs?`)) { await base44.entities.DiagnosticRun.deleteMany({ id: { $in: visible.map(run => run.id) } }); setSelected(null); load(); } };
  return <section className="space-y-2">
    <div className="flex items-center"><h2 className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◈ DIAGNOSTIC HISTORY ({visible.length}/{runs.length})</h2><button onClick={clear} className="ml-auto text-[10px] text-red-400 font-mono flex gap-1"><Trash2 className="w-3.5 h-3.5" />DELETE VISIBLE</button></div>
    <DiagnosticHistoryFilters filters={filters} setFilters={setFilters} />
    <div className="space-y-1.5">{visible.map(run => <div key={run.id} className="flex items-center gap-3 border border-neon-cyan/30 bg-neon-surface/40 px-3 py-2 rounded-sm font-mono text-[10px]"><span className={run.overall === 'PASS' ? 'text-neon-green' : 'text-red-400'}>{run.overall}</span><span className="text-neon-text">{run.trigger.replace('_', ' ').toUpperCase()} · {run.mode.toUpperCase()}</span><span className="text-neon-muted">{new Date(run.generated_at).toLocaleString()}</span><button className="ml-auto text-neon-cyan" onClick={() => setSelected(run)} title="View details"><Eye className="w-3.5 h-3.5" /></button><button className="text-neon-cyan" onClick={() => download(run)} title="Download JSON"><Download className="w-3.5 h-3.5" /></button><button className="text-red-400" onClick={() => remove(run)} title="Delete"><Trash2 className="w-3.5 h-3.5" /></button></div>)}</div>
    {!visible.length && <p className="text-[10px] text-neon-muted font-mono">No runs match these filters.</p>}
    <DiagnosticRunDetails run={selected} onClose={() => setSelected(null)} />
  </section>;
}