import React from 'react';
import { Plus, X } from 'lucide-react';

export default function TagPicker({ group, selected, onToggle }) {
  return (
    <div className="space-y-3">
      {Object.entries(group.sections).map(([section, items]) => (
        <div key={section}>
          <div className="text-[10px] uppercase tracking-widest text-neon-muted font-mono mb-1.5">› {section}</div>
          <div className="flex flex-wrap gap-1.5">
            {items.map(tag => {
              const isOn = selected.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => onToggle(tag)}
                  className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded-sm border transition-all ${
                    isOn
                      ? 'bg-neon-green/10 border-neon-green text-neon-green neon-glow-green'
                      : 'bg-neon-surface/40 border-neon-cyan/20 text-neon-muted hover:border-neon-cyan/60 hover:text-neon-cyan'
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