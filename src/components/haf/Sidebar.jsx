import React, { useState } from 'react';
import { MessageSquare, Sliders, Bookmark, BookOpen, Zap, Brain, BarChart3, Library, History, Activity, Bot, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';

const NAV = [
  { id: 'chat', label: 'CHAT ASSISTANT', icon: MessageSquare, sym: '▶' },
  { id: 'agent', label: 'COMPOSER AGENT', icon: Bot, sym: '◆' },
  { id: 'builder', label: 'PROMPT BUILDER', icon: Sliders, sym: '◈' },
  { id: 'library', label: 'STYLE LIBRARY', icon: Library, sym: '⬡' },
  { id: 'dashboard', label: 'DASHBOARD', icon: BarChart3, sym: '◎' },
  { id: 'memory', label: 'MEMORY BANK', icon: Brain, sym: '⬢' },
  { id: 'saved', label: 'SAVED PROMPTS', icon: Bookmark, sym: '◉' },
  { id: 'history', label: 'HISTORY', icon: History, sym: '◎' },
  { id: 'guide', label: 'REFERENCE GUIDE', icon: BookOpen, sym: '⬡' },
  { id: 'diag', label: 'SYSTEM DIAG', icon: Activity, sym: '⬢' },
  { id: 'settings', label: 'SETTINGS', icon: Settings, sym: '◈' },
];

export default function Sidebar({ active, onChange }) {
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuth();

  return (
    <aside className={cn(
      'shrink-0 bg-neon-bg border-r border-neon-cyan/30 flex flex-col scan-lines transition-all duration-200',
      collapsed ? 'w-12' : 'w-64'
    )}>
      <div className={cn('border-b border-neon-cyan/30', collapsed ? 'p-2' : 'p-4')}>
        <div className={cn('flex items-center', collapsed ? 'justify-center' : 'gap-3')}>
          <div className="w-9 h-9 shrink-0 rounded-sm bg-neon-surface border border-neon-green flex items-center justify-center neon-border-green">
            <Zap className="w-4 h-4 text-neon-green" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-neon-green font-mono font-bold text-sm tracking-[0.2em] neon-glow-green">H.A.F.</div>
              <div className="text-neon-muted text-[10px] font-mono uppercase tracking-widest">Compositor v5.5</div>
            </div>
          )}
        </div>
      </div>

      <div className={cn('py-2 border-b border-neon-cyan/20 flex items-center', collapsed ? 'justify-center px-1' : 'justify-between px-4')}>
        {!collapsed && <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider">◈ Modules</div>}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1 text-neon-muted hover:text-neon-cyan rounded-sm hover:bg-neon-surface/50 transition-colors"
          title={collapsed ? 'Expand menu' : 'Collapse menu'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      <nav className={cn('flex-1 space-y-1', collapsed ? 'p-1.5' : 'p-2')}>
        {NAV.filter(item => item.id !== 'diag' || user?.role === 'admin').map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              title={item.label}
              className={cn(
                'w-full flex items-center rounded-sm text-xs font-mono tracking-wider transition-all border',
                collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5',
                isActive
                  ? 'bg-neon-surface text-neon-green border-neon-green/60 neon-glow-green'
                  : 'text-neon-muted hover:text-neon-cyan border-transparent hover:border-neon-cyan/30 hover:bg-neon-surface/50'
              )}
            >
              {!collapsed && <span className={cn('text-[10px]', isActive ? 'text-neon-green' : 'text-neon-muted')}>{item.sym}</span>}
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && item.label}
            </button>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="p-3 border-t border-neon-cyan/30 space-y-1">
          <div className="flex items-center gap-2 text-[10px] font-mono text-neon-cyan">
            <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse-neon"></span>
            NEURONAS µSMAS · ONLINE
          </div>
          <div className="text-[9px] font-mono text-neon-muted">SUNO v5.5 · QUANTUM LINK</div>
        </div>
      )}
      {collapsed && (
        <div className="p-2 border-t border-neon-cyan/30 flex justify-center">
          <span className="w-1.5 h-1.5 rounded-full bg-neon-green animate-pulse-neon" title="NEURONAS µSMAS · ONLINE"></span>
        </div>
      )}
    </aside>
  );
}