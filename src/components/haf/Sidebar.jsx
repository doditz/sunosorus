import React from 'react';
import { MessageSquare, Sliders, Bookmark, BookOpen, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { id: 'chat', label: 'Chat Assistant', icon: MessageSquare },
  { id: 'builder', label: 'Prompt Builder', icon: Sliders },
  { id: 'saved', label: 'Saved Prompts', icon: Bookmark },
  { id: 'guide', label: 'Reference Guide', icon: BookOpen },
];

export default function Sidebar({ active, onChange }) {
  return (
    <aside className="w-60 shrink-0 bg-zinc-950 border-r border-zinc-800 flex flex-col">
      <div className="p-4 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-sm tracking-wider">H.A.F.</div>
            <div className="text-zinc-500 text-[10px] uppercase">Compositor v5.5</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {NAV.map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded text-sm transition-colors',
                isActive
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              )}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="p-3 border-t border-zinc-800 text-[10px] text-zinc-600">
        NEURONAS µSMAS engine · Suno v5.5
      </div>
    </aside>
  );
}