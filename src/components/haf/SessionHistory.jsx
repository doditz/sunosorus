import React, { useState } from 'react';
import { Plus, MessageSquare, Pencil, Trash2, Check, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';
import ConfirmDialog from './ConfirmDialog';
import { formatTimestamp } from '@/lib/time-format';

export default function SessionHistory({ sessions, activeId, onSelect, onNew, onRename, onDelete, loading }) {
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(isMobile);

  const startEdit = (s) => {
    setEditingId(s.id);
    setEditValue(s.title);
  };

  const commitEdit = async () => {
    if (editingId && editValue.trim()) {
      await onRename(editingId, editValue.trim());
    }
    setEditingId(null);
  };

  // Mobile: floating button when collapsed, drawer overlay when expanded
  if (isMobile) {
    if (collapsed) {
      return (
        <button
          onClick={() => setCollapsed(false)}
          className="fixed top-2 left-2 z-30 p-2 rounded-sm border border-neon-cyan/40 bg-neon-surface/90 text-neon-cyan shadow-lg"
          title="Session history"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      );
    }
    return (
      <div className="fixed inset-0 z-50 bg-black/60" onClick={() => setCollapsed(true)}>
        <div
          className="absolute left-0 top-0 bottom-0 w-72 max-w-[85%] bg-neon-bg border-r border-neon-cyan/30 flex flex-col min-h-0"
          onClick={e => e.stopPropagation()}
        >
          <div className="p-3 border-b border-neon-cyan/30 flex items-center justify-between">
            <button
              onClick={onNew}
              className="flex items-center gap-2 px-3 py-2 rounded-sm text-[11px] font-mono tracking-wider border border-neon-green text-neon-green bg-neon-green/10 hover:bg-neon-green/20 neon-border-green"
            >
              <Plus className="w-3.5 h-3.5" /> NEW
            </button>
            <button
              onClick={() => setCollapsed(true)}
              className="p-1 text-neon-muted hover:text-neon-cyan rounded-sm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-3 py-2 text-[10px] font-mono text-neon-muted uppercase tracking-wider border-b border-neon-cyan/20">
            ◈ HISTORY ({sessions.length})
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loading && <div className="text-[10px] font-mono text-neon-muted p-2">LOADING…</div>}
            {!loading && sessions.length === 0 && (
              <div className="text-[10px] font-mono text-neon-muted p-2">No sessions yet.</div>
            )}
            {sessions.map(s => {
              const isActive = s.id === activeId;
              const isEditing = s.id === editingId;
              return (
                <div
                  key={s.id}
                  className={cn(
                    'group rounded-sm border transition-all',
                    isActive
                      ? 'bg-neon-surface border-neon-green/60 neon-glow-green'
                      : 'border-transparent hover:border-neon-cyan/30 hover:bg-neon-surface/40'
                  )}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 p-1.5">
                      <input
                        autoFocus
                        value={editValue}
                        onChange={e => setEditValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 bg-neon-bg border border-neon-cyan/40 rounded-sm px-2 py-1 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
                      />
                      <button onClick={commitEdit} className="p-1 text-neon-green hover:bg-neon-green/20 rounded-sm">
                        <Check className="w-3 h-3" />
                      </button>
                      <button onClick={() => setEditingId(null)} className="p-1 text-neon-muted hover:bg-neon-bg rounded-sm">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 p-1.5">
                      <button
                        onClick={() => { onSelect(s.id); setCollapsed(true); }}
                        className={cn(
                          'flex-1 min-w-0 flex items-center gap-2 text-left px-2 py-1 text-[11px] font-mono truncate',
                          isActive ? 'text-neon-green' : 'text-neon-text'
                        )}
                      >
                        <MessageSquare className="w-3 h-3 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{s.title || 'Untitled'}</span>
                          {s.updated_date && (
                            <span className="block text-[9px] text-neon-muted">[{formatTimestamp(s.updated_date)}]</span>
                          )}
                        </span>
                      </button>
                      <button
                        onClick={() => startEdit(s)}
                        className="p-1 text-neon-muted hover:text-neon-cyan"
                        title="Rename"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="p-1 text-neon-muted hover:text-neon-burn"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <ConfirmDialog
            open={!!confirmDeleteId}
            onOpenChange={(o) => !o && setConfirmDeleteId(null)}
            title="Delete Session?"
            description="This will permanently remove the session and all its messages. This action cannot be undone."
            confirmLabel="DELETE"
            onConfirm={() => { onDelete(confirmDeleteId); setConfirmDeleteId(null); }}
          />
        </div>
      </div>
    );
  }

  if (collapsed) {
    return (
      <div className="w-10 shrink-0 border-r border-neon-cyan/30 bg-neon-bg flex flex-col items-center min-h-0 py-2 gap-2">
        <button
          onClick={() => setCollapsed(false)}
          className="p-1.5 text-neon-muted hover:text-neon-cyan rounded-sm hover:bg-neon-surface/50 transition-colors"
          title="Expand session history"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
        <button
          onClick={onNew}
          className="p-1.5 text-neon-green rounded-sm border border-neon-green/50 bg-neon-green/10 hover:bg-neon-green/20 transition-colors"
          title="New session"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <div className="flex-1 flex items-center justify-center">
          <span className="text-[9px] font-mono text-neon-muted uppercase tracking-widest [writing-mode:vertical-rl]">
            HISTORY ({sessions.length})
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-60 shrink-0 border-r border-neon-cyan/30 bg-neon-bg flex flex-col min-h-0">
      <div className="p-3 border-b border-neon-cyan/30">
        <button
          onClick={onNew}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-sm text-[11px] font-mono tracking-wider border border-neon-green text-neon-green bg-neon-green/10 hover:bg-neon-green/20 neon-border-green"
        >
          <Plus className="w-3.5 h-3.5" /> NEW SESSION
        </button>
      </div>

      <div className="px-3 py-2 text-[10px] font-mono text-neon-muted uppercase tracking-wider border-b border-neon-cyan/20 flex items-center justify-between">
        <span>◈ HISTORY ({sessions.length})</span>
        <button
          onClick={() => setCollapsed(true)}
          className="p-0.5 text-neon-muted hover:text-neon-cyan rounded-sm transition-colors"
          title="Collapse session history"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loading && <div className="text-[10px] font-mono text-neon-muted p-2">LOADING…</div>}
        {!loading && sessions.length === 0 && (
          <div className="text-[10px] font-mono text-neon-muted p-2">No sessions yet.</div>
        )}
        {sessions.map(s => {
          const isActive = s.id === activeId;
          const isEditing = s.id === editingId;
          return (
            <div
              key={s.id}
              className={cn(
                'group rounded-sm border transition-all',
                isActive
                  ? 'bg-neon-surface border-neon-green/60 neon-glow-green'
                  : 'border-transparent hover:border-neon-cyan/30 hover:bg-neon-surface/40'
              )}
            >
              {isEditing ? (
                <div className="flex items-center gap-1 p-1.5">
                  <input
                    autoFocus
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') commitEdit();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="flex-1 bg-neon-bg border border-neon-cyan/40 rounded-sm px-2 py-1 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
                  />
                  <button onClick={commitEdit} className="p-1 text-neon-green hover:bg-neon-green/20 rounded-sm">
                    <Check className="w-3 h-3" />
                  </button>
                  <button onClick={() => setEditingId(null)} className="p-1 text-neon-muted hover:bg-neon-bg rounded-sm">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 p-1.5">
                  <button
                    onClick={() => onSelect(s.id)}
                    className={cn(
                      'flex-1 min-w-0 flex items-center gap-2 text-left px-2 py-1 text-[11px] font-mono truncate',
                      isActive ? 'text-neon-green' : 'text-neon-text'
                    )}
                  >
                    <MessageSquare className="w-3 h-3 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{s.title || 'Untitled'}</span>
                      {s.updated_date && (
                        <span className="block text-[9px] text-neon-muted">[{formatTimestamp(s.updated_date)}]</span>
                      )}
                    </span>
                  </button>
                  <button
                    onClick={() => startEdit(s)}
                    className="p-1 text-neon-muted hover:text-neon-cyan opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Rename"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(s.id)}
                    className="p-1 text-neon-muted hover:text-neon-burn opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
        title="Delete Session?"
        description="This will permanently remove the session and all its messages. This action cannot be undone."
        confirmLabel="DELETE"
        onConfirm={() => { onDelete(confirmDeleteId); setConfirmDeleteId(null); }}
      />
    </div>
  );
}