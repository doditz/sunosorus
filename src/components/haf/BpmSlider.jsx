import React from 'react';
import { bpmDescriptor } from '@/lib/haf-data';

export default function BpmSlider({ value, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label className="text-xs uppercase tracking-wider text-zinc-400">Tempo</label>
        <div className="text-right">
          <div className="text-2xl font-bold text-white tabular-nums">{value} <span className="text-xs text-zinc-500">BPM</span></div>
          <div className="text-[11px] text-orange-400">{bpmDescriptor(value)}</div>
        </div>
      </div>
      <input
        type="range"
        min={40}
        max={240}
        value={value}
        onChange={e => onChange(parseInt(e.target.value, 10))}
        className="w-full accent-orange-500"
      />
      <div className="flex justify-between text-[10px] text-zinc-600">
        <span>40</span><span>100</span><span>160</span><span>240</span>
      </div>
    </div>
  );
}