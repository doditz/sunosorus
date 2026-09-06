import React from 'react';

export default function AutomationToggle({ label, checked, onChange, detail }) {
  return (
    <label className="flex items-start gap-3 border border-neon-cyan/20 bg-neon-surface/30 p-2 rounded-sm cursor-pointer">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 accent-cyan-400" />
      <span><span className="block text-[11px] text-neon-text font-mono">{label}</span>{detail && <span className="block text-[9px] text-neon-muted font-mono mt-0.5">{detail}</span>}</span>
    </label>
  );
}