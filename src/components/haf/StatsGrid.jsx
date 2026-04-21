import React from 'react';

function Stat({ label, value, tone = 'cyan' }) {
  const toneMap = {
    cyan: 'text-neon-cyan neon-glow-cyan',
    green: 'text-neon-green neon-glow-green',
    warm: 'text-neon-warm',
    burn: 'text-neon-burn neon-glow-orange',
    muted: 'text-neon-muted'
  };
  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-4">
      <div className="text-[9px] font-mono uppercase tracking-widest text-neon-muted">{label}</div>
      <div className={`text-2xl font-mono font-bold mt-1 ${toneMap[tone]}`}>{value}</div>
    </div>
  );
}

export default function StatsGrid({ stats }) {
  const successRate = stats.total
    ? Math.round(((stats.accepted + stats.tweaked * 0.5) / stats.total) * 100)
    : 0;

  let tone = 'green';
  if (successRate < 70) tone = 'warm';
  if (successRate < 40) tone = 'burn';

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      <Stat label="SUCCESS RATE" value={`${successRate}%`} tone={tone} />
      <Stat label="TOTAL RUNS" value={stats.total} tone="cyan" />
      <Stat label="ACCEPTED" value={stats.accepted} tone="green" />
      <Stat label="TWEAKED" value={stats.tweaked} tone="warm" />
      <Stat label="REJECTED" value={stats.rejected} tone="burn" />
    </div>
  );
}