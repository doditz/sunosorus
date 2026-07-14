import React from 'react';
import { MessageSquare, Sliders, Bookmark, BookOpen, Zap, Brain, BarChart3, Library, History, Activity, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { id: 'chat', label: 'CHAT ASSISTANT', icon: MessageSquare, sym: '▶' },
  { id: 'agent', label: 'COMPOSER AGENT', icon: Bot, sym: '◆' },
  { id: 'builder', label: 'PROMPT BUILDER', icon: Sliders, sym: '◈' },
  { id: 'library', label: 'STYLE LIBRARY', icon: Library, sym: '⬡' },
  { id: 'dashboard', label: 'DASHBOARD', icon: BarChart3, sym: '◎' },
  { id: 'memory', label: 'MEMORY BANK', icon: Brain, sym: '⬢' },
  { id: 'saved', label: 'SAVED PROMPTS', icon: Bookmark, sym: '◉' },
  { id: 'history', label: 'GENERATION HISTORY', icon: History, sym: '◎' },
  { id: 'guide', label: 'REFERENCE GUIDE', icon: BookOpen, sym: '⬡' },
  { id: 'diag', label: 'SYSTEM DIAG', icon: Activity, sym: '⬢' },
];

export default function Sidebar({ active, onChange }) {
  return (
    <aside className="w-64 shrink-0 bg-neon-bg border-r border-neon-cyan/30 flex flex-col scan-lines">
      <div className="p-4 border-b border-neon-cyan/30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-sm bg-neon-surface border border-neon-green flex items-center justify-center neon-border-green">
            <Zap className="w-4 h-4 text-neon-green" />
          </div>
          <div>
            <div className="text-neon-green font-mono font-bold text-sm tracking-[0.2em] neon-glow-green">H.A.F.</div>
            <div className="text-neon-muted text-[10px] font-mono uppercase tracking-widest">Compositor v5.5</div>
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-b border-neon-cyan/20">
        <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider">◈ Modules</div>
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
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-xs font-mono tracking-wider transition-all border',
                isActive
                  ? 'bg-neon-surface text-neon-green border-neon-green/60 neon-glow-green'
                  : 'text-neon-muted hover:text-neon-cyan border-transparent hover:border-neon-cyan/30 hover:bg-neon-surface/50'
              )}
            >
              <span className={cn('text-[10px]', isActive ? 'text-neon-green' : 'text-neon-muted')}>{item.sym}</span>
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-neon-cyan/30 space-y-1">
        <div className="flex items-center gap-2 text-[10px] font-mono text-neon-cyan">
          <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse-neon"></span>
          NEURONAS µSMAS · ONLINE
        </div>
        <div className="text-[9px] font-mono text-neon-muted">SUNO v5.5 · QUANTUM LINK</div>
      </div>
    </aside>
  );
}