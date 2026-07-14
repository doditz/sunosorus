import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Trash2, Power, PowerOff, Brain, RefreshCw, Loader2, Plus, Pencil } from 'lucide-react';
import ConfirmDialog from '@/components/haf/ConfirmDialog';
import MemoryRuleForm from '@/components/haf/MemoryRuleForm';

const CAT_COLORS = {
  syntax: 'border-neon-green/60 text-neon-green',
  structure: 'border-neon-cyan/60 text-neon-cyan',
  lyrics: 'border-neon-warm/60 text-neon-warm',
  mix: 'border-neon-burn/60 text-neon-burn',
  style: 'border-neon-cyan/60 text-neon-cyan',
  persona: 'border-neon-green/60 text-neon-green',
  other: 'border-neon-muted text-neon-muted'
};

export default function MemoryBank() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);

  const load = async () => {
    setLoading(true);
    // Secured to current user only — entity RLS already enforces this server-side,
    // but filtering by created_by makes intent explicit.
    const me = await base44.auth.me().catch(() => null);
    const list = me
      ? await base44.entities.MemoryRule.filter({ created_by: me.email }, '-priority', 200)
      : [];
    setRules(list);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const toggle = async (r) => {
    await base44.entities.MemoryRule.update(r.id, { active: !r.active });
    load();
  };

  const remove = async (r) => {
    await base44.entities.MemoryRule.delete(r.id);
    load();
  };

  const saveRule = async (data) => {
    if (editingRule) {
      await base44.entities.MemoryRule.update(editingRule.id, data);
    } else {
      await base44.entities.MemoryRule.create({ ...data, active: true, source_excerpt: 'Manually added via Memory Bank' });
    }
    load();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
        <Brain className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ SPARSE MEMORY BANK</span>
        <span className="text-[10px] font-mono text-neon-muted ml-2">
          {rules.filter(r => r.active).length} ACTIVE / {rules.length} TOTAL
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            onClick={() => { setEditingRule(null); setFormOpen(true); }}
            variant="ghost"
            className="text-neon-green hover:text-neon-green h-7 px-2 text-[10px] font-mono border border-neon-green/40"
          >
            <Plus className="w-3 h-3 mr-1.5" /> ADD RULE
          </Button>
          <Button
            onClick={load}
            variant="ghost"
            className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono"
          >
            <RefreshCw className="w-3 h-3 mr-1.5" /> REFRESH
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 scan-lines">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> LOADING MEMORY…
          </div>
        ) : rules.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4 neon-glow-cyan">⬡</div>
            <div className="text-neon-text text-sm font-mono tracking-wider">MEMORY BANK EMPTY</div>
            <div className="text-neon-muted text-[11px] font-mono mt-2 tracking-widest">
              ─── Correct NEURONAS in Chat → rules auto-extracted ───
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-w-4xl">
            {rules.map(r => (
              <div
                key={r.id}
                className={`border rounded-sm p-3 bg-neon-surface/40 transition-opacity ${
                  r.active ? '' : 'opacity-40'
                } ${CAT_COLORS[r.category] || CAT_COLORS.other}`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <span className="text-[9px] font-mono uppercase tracking-widest opacity-80">
                      {r.category}
                    </span>
                    <span className="text-[10px] font-mono font-bold tabular-nums">
                      P{r.priority || 5}
                    </span>
                    {r.hit_count > 1 && (
                      <span className="text-[9px] font-mono text-neon-green">×{r.hit_count}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-mono text-neon-text leading-relaxed">
                      › {r.rule}
                    </div>
                    {r.context && (
                      <div className="text-[10px] font-mono text-neon-muted mt-1 italic">
                        {r.context}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => { setEditingRule(r); setFormOpen(true); }}
                      className="h-7 w-7 flex items-center justify-center rounded-sm border border-transparent hover:border-neon-green/40 text-neon-muted hover:text-neon-green"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggle(r)}
                      className="h-7 w-7 flex items-center justify-center rounded-sm border border-transparent hover:border-neon-cyan/40 text-neon-muted hover:text-neon-cyan"
                      title={r.active ? 'Deactivate' : 'Activate'}
                    >
                      {r.active ? <Power className="w-3.5 h-3.5" /> : <PowerOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(r)}
                      className="h-7 w-7 flex items-center justify-center rounded-sm border border-transparent hover:border-neon-danger/60 text-neon-muted hover:text-neon-danger"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <MemoryRuleForm
        open={formOpen}
        onOpenChange={setFormOpen}
        rule={editingRule}
        onSave={saveRule}
      />

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title="Delete Memory Rule?"
        description={confirmDelete ? `"${confirmDelete.rule}" will be permanently removed.` : ''}
        confirmLabel="DELETE"
        onConfirm={() => confirmDelete && remove(confirmDelete)}
      />
    </div>
  );
}