import React from 'react';
import { Plus, X } from 'lucide-react';

export default function TagPicker({ group, selected, onToggle }) {
  return (
    <div className="space-y-3">
      {Object.entries(group.sections).map(([section, items]) => (
        <div key={section}>
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">{section}</div>
          <div className="flex flex-wrap gap-1.5">
            {items.map(tag => {
              const isOn = selected.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => onToggle(tag)}
                  className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors ${
                    isOn
                      ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {isOn ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}