import React from 'react';

export default function PerformanceTable({ title, rows, keyLabel = 'KEY' }) {
  if (!rows || rows.length === 0) return null;
  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-4">
      <div className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan mb-3">◈ {title}</div>
      <table className="w-full text-xs font-mono">
        <thead>
          <tr className="text-[9px] text-neon-muted uppercase tracking-wider border-b border-neon-cyan/20">
            <th className="text-left py-1.5">{keyLabel}</th>
            <th className="text-right py-1.5">RUNS</th>
            <th className="text-right py-1.5">SUCCESS</th>
            <th className="text-right py-1.5">AVG OVERRIDE</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 12).map(r => {
            let tone = 'text-neon-green';
            if (r.success_rate < 70) tone = 'text-neon-warm';
            if (r.success_rate < 40) tone = 'text-neon-burn';
            return (
              <tr key={r.key} className="border-b border-neon-cyan/10 last:border-0">
                <td className="py-1.5 text-neon-text truncate max-w-[200px]">{r.key}</td>
                <td className="py-1.5 text-right text-neon-muted">{r.count}</td>
                <td className={`py-1.5 text-right font-bold ${tone}`}>{r.success_rate}%</td>
                <td className="py-1.5 text-right text-neon-muted">{r.avg_override}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}