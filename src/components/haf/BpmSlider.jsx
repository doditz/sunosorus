import React from 'react';
import { bpmDescriptor } from '@/lib/haf-data';

export default function BpmSlider({ value, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono">◉ Tempo</label>
        <div className="text-right">
          <div className="text-2xl font-mono font-bold text-neon-green tabular-nums neon-glow-green">
            {value} <span className="text-xs text-neon-muted">BPM</span>
          </div>
          <div className="text-[10px] text-neon-cyan font-mono">▶ {bpmDescriptor(value)}</div>
        </div>
      </div>
      <input
        type="range"
        min={40}
        max={240}
        value={value}
        onChange={e => onChange(parseInt(e.target.value, 10))}
        className="w-full accent-neon-green"
        style={{ accentColor: '#39FF14' }}
      />
      <div className="flex justify-between text-[9px] text-neon-muted font-mono">
        <span>40</span><span>100</span><span>160</span><span>240</span>
      </div>
    </div>
  );
}