import React from 'react';
import { Thermometer } from 'lucide-react';

export default function TempSlider({ value, onChange }) {
  return (
    <div
      className="flex items-center gap-2 px-2.5 py-1 rounded-sm border border-neon-warm/50 bg-neon-bg"
      title="DeepSeek sampling temperature — 0.00 deterministic, 1.50 wild. Default 0.62."
    >
      <Thermometer className="w-3 h-3 text-neon-warm" />
      <input
        type="range"
        min="0"
        max="1.5"
        step="0.01"
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-20 h-1 accent-[#FFA500] cursor-pointer"
      />
      <span className="text-[10px] font-mono text-neon-warm w-8 text-right">{value.toFixed(2)}</span>
    </div>
  );
}