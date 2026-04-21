import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { STRUCTURE_PRESETS, TAG_GROUPS } from '@/lib/haf-data';
import TagPicker from './TagPicker';

export default function AdvancedPanel({ structurePreset, onStructureChange, quebecois, onQuebecoisChange, mixTags, onToggleMixTag }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm text-zinc-300 hover:bg-zinc-800/50"
      >
        <span className="uppercase tracking-wider text-xs">Advanced Mix & Structure</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="p-4 space-y-4 border-t border-zinc-800">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-zinc-500 block mb-1.5">Structural Preset</label>
            <select
              value={structurePreset}
              onChange={e => onStructureChange(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200"
            >
              <option value="">— none —</option>
              {STRUCTURE_PRESETS.map(p => (
                <option key={p.id} value={p.value}>{p.label}: {p.value}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">Mix / Mastering Filters</div>
            <TagPicker group={TAG_GROUPS.mix} selected={mixTags} onToggle={onToggleMixTag} />
          </div>

          <label className="flex items-center justify-between p-3 rounded border border-orange-500/30 bg-orange-500/5 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-orange-200 flex items-center gap-2">
                ⚜ Québécois Identity (Joual)
              </div>
              <div className="text-[11px] text-zinc-400">Forces phonetic Joual + earned Sacres</div>
            </div>
            <button
              type="button"
              onClick={() => onQuebecoisChange(!quebecois)}
              className={`relative w-11 h-6 rounded-full transition-colors ${quebecois ? 'bg-orange-500' : 'bg-zinc-700'}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${quebecois ? 'translate-x-5' : ''}`} />
            </button>
          </label>
        </div>
      )}
    </div>
  );
}