import React from 'react';

// GC ship-meter — displays the TS-recomputed (post-penalty) convergence score.
// Gates: >=0.87 SHIP (green) | >=0.58 SHIP_CAVEATS (amber) | <0.58 RECONVERGE (burn).
export default function ConvergenceBar({ telemetry }) {
  const gc = telemetry && typeof telemetry.GC_ts === 'number' ? telemetry.GC_ts
    : telemetry && typeof telemetry.GC === 'number' ? telemetry.GC : null;

  if (gc == null) {
    return (
      <div
        className="flex items-center gap-2 border border-neon-cyan/30 rounded-sm px-2 py-1 bg-neon-bg"
        title="Convergence score — appears after the council's first Round Table turn"
      >
        <span className="text-[9px] font-mono text-neon-muted tracking-widest">GC</span>
        <div className="w-20 h-1.5 bg-neon-surface rounded-sm overflow-hidden" />
        <span className="text-[10px] font-mono text-neon-muted">—</span>
        <span className="text-[9px] font-mono tracking-widest text-neon-muted animate-pulse-neon">AWAITING</span>
      </div>
    );
  }

  const pct = Math.round(gc * 100);
  const color = gc >= 0.87 ? '#39FF14' : gc >= 0.58 ? '#FFA500' : '#FF6600';
  const label = gc >= 0.87 ? 'SHIP' : gc >= 0.58 ? 'CAVEATS' : 'RECONV';
  const next = telemetry.next_action_ts || telemetry.next_action || '';

  return (
    <div
      className="flex items-center gap-2 border border-neon-cyan/30 rounded-sm px-2 py-1 bg-neon-bg"
      title={`GC ${gc.toFixed(2)} (TS recompute) · pass: ${telemetry.pass_type || '?'} · tier: ${telemetry.tier || '?'} · next: ${next}`}
    >
      <span className="text-[9px] font-mono text-neon-muted tracking-widest">GC</span>
      <div className="w-20 h-1.5 bg-neon-surface rounded-sm overflow-hidden">
        <div className="h-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] font-mono" style={{ color }}>{gc.toFixed(2)}</span>
      <span className="text-[9px] font-mono tracking-widest" style={{ color }}>{label}</span>
    </div>
  );
}