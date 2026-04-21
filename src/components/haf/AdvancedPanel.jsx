import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { STRUCTURE_PRESETS, TAG_GROUPS } from '@/lib/haf-data';
import TagPicker from './TagPicker';

export default function AdvancedPanel({ structurePreset, onStructureChange, quebecois, onQuebecoisChange, mixTags, onToggleMixTag }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-xs font-mono tracking-widest text-neon-cyan hover:bg-neon-cyan/5"
      >
        <span className="uppercase">⬡ Advanced Mix & Structure</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="p-4 space-y-4 border-t border-neon-cyan/30">
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1.5">› Structural Preset</label>
            <select
              value={structurePreset}
              onChange={e => onStructureChange(e.target.value)}
              className="w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text focus:outline-none focus:border-neon-green"
            >
              <option value="">— none —</option>
              {STRUCTURE_PRESETS.map(p => (
                <option key={p.id} value={p.value}>{p.label}: {p.value}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-widest text-neon-muted font-mono mb-1.5">› Mix / Mastering Filters</div>
            <TagPicker group={TAG_GROUPS.mix} selected={mixTags} onToggle={onToggleMixTag} />
          </div>

          <label className="flex items-center justify-between p-3 rounded-sm border border-neon-burn/50 bg-neon-burn/5 cursor-pointer">
            <div>
              <div className="text-xs font-mono font-semibold text-neon-burn flex items-center gap-2 neon-glow-orange">
                ⚜ QUÉBÉCOIS IDENTITY (JOUAL)
              </div>
              <div className="text-[10px] font-mono text-neon-muted mt-0.5">Forces phonetic Joual + earned Sacres</div>
            </div>
            <button
              type="button"
              onClick={() => onQuebecoisChange(!quebecois)}
              className={`relative w-11 h-5 rounded-full border transition-colors ${
                quebecois ? 'bg-neon-burn/20 border-neon-burn' : 'bg-neon-bg border-neon-muted'
              }`}
            >
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full transition-all ${
                quebecois ? 'translate-x-5 bg-neon-burn neon-glow-orange' : 'bg-neon-muted'
              }`} />
            </button>
          </label>
        </div>
      )}
    </div>
  );
}