import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

const CATEGORIES = ['syntax', 'structure', 'lyrics', 'mix', 'style', 'persona', 'other'];

export default function MemoryRuleForm({ open, onOpenChange, rule, onSave }) {
  const [form, setForm] = useState({ rule: '', context: '', category: 'style', priority: 5 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        rule: rule?.rule || '',
        context: rule?.context || '',
        category: rule?.category || 'style',
        priority: rule?.priority || 5
      });
    }
  }, [open, rule]);

  const submit = async () => {
    if (!form.rule.trim()) return;
    setSaving(true);
    await onSave({ ...form, rule: form.rule.trim(), priority: Number(form.priority) });
    setSaving(false);
    onOpenChange(false);
  };

  const inputCls = "w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text focus:outline-none focus:border-neon-green";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-neon-surface border-neon-cyan/40 max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[11px] font-mono uppercase tracking-widest text-neon-cyan">
            {rule ? '◈ EDIT MEMORY RULE' : '◈ NEW MEMORY RULE'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-[10px] text-neon-muted font-mono uppercase tracking-wider block mb-1">› Rule (imperative form)</label>
            <textarea
              value={form.rule}
              onChange={e => setForm(f => ({ ...f, rule: e.target.value }))}
              rows={3}
              placeholder="e.g. Never exceed 140 BPM on ska tracks"
              className={inputCls + ' resize-none'}
            />
          </div>
          <div>
            <label className="text-[10px] text-neon-muted font-mono uppercase tracking-wider block mb-1">› Context (optional)</label>
            <input
              value={form.context}
              onChange={e => setForm(f => ({ ...f, context: e.target.value }))}
              placeholder="What triggered this rule"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] text-neon-muted font-mono uppercase tracking-wider block mb-1">› Category</label>
              <select
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className={inputCls}
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-neon-muted font-mono uppercase tracking-wider block mb-1">› Priority (1-10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.priority}
                onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="text-neon-muted hover:text-neon-text h-8 px-3 text-[10px] font-mono"
            >
              CANCEL
            </Button>
            <Button
              onClick={submit}
              disabled={!form.rule.trim() || saving}
              className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-8 px-4 text-[10px] font-mono"
            >
              {saving && <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />}
              {rule ? 'SAVE CHANGES' : 'ADD RULE'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}