import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function SettingsSection({ title, icon: Icon, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-neon-cyan/30 rounded-sm bg-neon-surface/30">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-[10px] font-mono uppercase tracking-widest text-neon-cyan hover:bg-neon-surface/50 transition-colors"
      >
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {title}
        <span className="ml-auto">{open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}</span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}