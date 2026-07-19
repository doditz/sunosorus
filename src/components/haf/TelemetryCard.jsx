import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Activity } from 'lucide-react';

function parseFooter(raw) {
  const kv = {};
  raw.replace(/\[\[\/?HAF_TELEMETRY\]\]/g, '').trim().split('\n').forEach(line => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^"|"$/g, '');
    if (key) kv[key] = val;
  });
  return kv;
}

export default function TelemetryCard({ raw }) {
  const [open, setOpen] = useState(false);
  const kv = parseFooter(raw);
  const gc = parseFloat(kv.GC);
  const color = gc >= 0.87 ? '#39FF14' : gc >= 0.58 ? '#FFA500' : '#FF6600';

  return (
    <div className="mt-3 border border-neon-cyan/20 rounded-sm bg-neon-bg/60 text-[10px] font-mono">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-2 px-2.5 py-1.5 text-neon-muted hover:text-neon-cyan">
        {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        <Activity className="w-3 h-3" />
        <span className="tracking-widest">HAF_TELEMETRY</span>
        <span className="ml-auto flex items-center gap-3">
          <span>{kv.pass_type?.toUpperCase()} · {kv.tier}</span>
          {!Number.isNaN(gc) && <span style={{ color }}>GC {gc.toFixed(2)}</span>}
          <span className="text-neon-cyan">→ {kv.next_action}</span>
        </span>
      </button>
      {open && (
        <div className="px-2.5 pb-2 grid grid-cols-2 gap-x-4 gap-y-0.5 text-neon-muted">
          {Object.entries(kv).map(([k, v]) => (
            <div key={k} className="flex gap-2 min-w-0">
              <span className="text-neon-cyan/70 shrink-0">{k}:</span>
              <span className="truncate text-neon-text/80" title={v}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}