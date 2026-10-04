import React from 'react';
import { MessageSquare, Sliders, Bookmark, BookOpen, Brain, BarChart3, Library, History, Activity, Bot, Settings, MoreHorizontal, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';

const PRIMARY = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'agent', label: 'Agent', icon: Bot },
  { id: 'builder', label: 'Build', icon: Sliders },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'settings', label: 'Config', icon: Settings },
];

const SECONDARY = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'history', label: 'History', icon: History },
  { id: 'guide', label: 'Guide', icon: BookOpen },
  { id: 'diag', label: 'Diag', icon: Activity },
];

export default function MobileNav({ active, onChange }) {
  const { user } = useAuth();
  const [showMore, setShowMore] = React.useState(false);

  const secondary = SECONDARY.filter(item => item.id !== 'diag' || user?.role === 'admin');

  // If the active module is in secondary, swap it into the visible bar (replace Config)
  const visible = [...PRIMARY];
  const activeSecondary = secondary.find(s => s.id === active);
  if (activeSecondary) visible[4] = activeSecondary;

  return (
    <>
      {showMore && (
        <div className="fixed inset-0 z-50 bg-black/70" onClick={() => setShowMore(false)}>
          <div
            className="absolute bottom-0 left-0 right-0 bg-neon-bg border-t border-neon-cyan/30 p-3 grid grid-cols-3 gap-2"
            onClick={e => e.stopPropagation()}
          >
            {[...PRIMARY, ...secondary].map(item => {
              const Icon = item.icon;
              const isActive = active === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { onChange(item.id); setShowMore(false); }}
                  className={cn(
                    'flex flex-col items-center gap-1 py-3 rounded-sm border text-[10px] font-mono uppercase tracking-wider transition-colors',
                    isActive
                      ? 'bg-neon-surface text-neon-green border-neon-green/60 neon-glow-green'
                      : 'text-neon-muted border-neon-cyan/20 hover:text-neon-cyan'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <nav className="shrink-0 bg-neon-bg border-t border-neon-cyan/30 flex items-center justify-around px-1 py-1 safe-area-pb">
        {visible.map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1 rounded-sm transition-colors',
                isActive ? 'text-neon-green neon-glow-green' : 'text-neon-muted'
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] font-mono uppercase">{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setShowMore(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-sm text-neon-muted"
        >
          <MoreHorizontal className="w-4 h-4" />
          <span className="text-[9px] font-mono uppercase">More</span>
        </button>
      </nav>
    </>
  );
}