import React from 'react';
import { MODELS } from '@/lib/haf-data';
import { Brain, Users } from 'lucide-react';

export default function EngineConfig({ model, onModelChange, smas, onSmasChange, memoryEnabled, onMemoryChange }) {
  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-4 space-y-3 neon-border-cyan">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-neon-cyan font-mono">
        <Brain className="w-3.5 h-3.5" /> ◈ ENGINE CONFIGURATION
      </div>
      <div>
        <label className="text-[10px] text-neon-muted font-mono uppercase tracking-wider block mb-1">› Model</label>
        <select
          value={model}
          onChange={e => onModelChange(e.target.value)}
          className="w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text focus:outline-none focus:border-neon-green"
        >
          {MODELS.map(m => <option key={m.id} value={m.id} className="bg-neon-bg text-neon-text">{m.label}</option>)}
        </select>
      </div>
      <label className="flex items-center justify-between cursor-pointer select-none pt-1">
        <span className="flex items-center gap-2 text-xs font-mono text-neon-text">
          <Users className={`w-4 h-4 ${smas ? 'text-neon-green' : 'text-neon-muted'}`} />
          NEURONAS µSMAS DEBATE
        </span>
        <button
          type="button"
          onClick={() => onSmasChange(!smas)}
          className={`relative w-11 h-5 rounded-full border transition-colors ${
            smas ? 'bg-neon-green/20 border-neon-green' : 'bg-neon-bg border-neon-muted'
          }`}
        >
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all ${
            smas ? 'translate-x-5 bg-neon-green neon-glow-green' : 'bg-neon-muted'
          }`} />
        </button>
      </label>
      <label className="flex items-center justify-between cursor-pointer select-none pt-1">
        <span className="flex items-center gap-2 text-xs font-mono text-neon-text">
          <Brain className={`w-4 h-4 ${memoryEnabled ? 'text-neon-cyan' : 'text-neon-muted'}`} />
          SPARSE MEMORY
        </span>
        <button
          type="button"
          onClick={() => onMemoryChange(!memoryEnabled)}
          className={`relative w-11 h-5 rounded-full border transition-colors ${
            memoryEnabled ? 'bg-neon-cyan/20 border-neon-cyan' : 'bg-neon-bg border-neon-muted'
          }`}
        >
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all ${
            memoryEnabled ? 'translate-x-5 bg-neon-cyan neon-glow-cyan' : 'bg-neon-muted'
          }`} />
        </button>
      </label>
    </div>
  );
}