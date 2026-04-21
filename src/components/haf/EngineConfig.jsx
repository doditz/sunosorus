import React from 'react';
import { MODELS } from '@/lib/haf-data';
import { Brain, Users } from 'lucide-react';

export default function EngineConfig({ model, onModelChange, smas, onSmasChange }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
        <Brain className="w-3.5 h-3.5" /> Engine Configuration
      </div>
      <div>
        <label className="text-[11px] text-zinc-500 block mb-1">Model</label>
        <select
          value={model}
          onChange={e => onModelChange(e.target.value)}
          className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200"
        >
          {MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      <label className="flex items-center justify-between cursor-pointer select-none">
        <span className="flex items-center gap-2 text-sm text-zinc-300">
          <Users className="w-4 h-4 text-orange-400" />
          NEURONAS µSMAS Debate
        </span>
        <button
          type="button"
          onClick={() => onSmasChange(!smas)}
          className={`relative w-11 h-6 rounded-full transition-colors ${smas ? 'bg-orange-500' : 'bg-zinc-700'}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${smas ? 'translate-x-5' : ''}`} />
        </button>
      </label>
    </div>
  );
}