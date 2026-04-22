import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { X, Save, Loader2 } from 'lucide-react';

const EMPTY = { title: '', genre: '', era: '', bpm: '', style_prompt: '', tags: '', notes: '' };

export default function StyleTemplateForm({ template, onSubmit, onCancel, saving }) {
  const [f, setF] = useState(EMPTY);

  useEffect(() => {
    if (template) {
      setF({
        title: template.title || '',
        genre: template.genre || '',
        era: template.era || '',
        bpm: template.bpm ?? '',
        style_prompt: template.style_prompt || '',
        tags: (template.tags || []).join(', '),
        notes: template.notes || ''
      });
    } else {
      setF(EMPTY);
    }
  }, [template]);

  const set = (k, v) => setF(s => ({ ...s, [k]: v }));

  const submit = () => {
    if (!f.title.trim() || !f.style_prompt.trim()) return;
    onSubmit({
      title: f.title.trim(),
      genre: f.genre.trim(),
      era: f.era.trim(),
      bpm: f.bpm === '' ? undefined : Number(f.bpm),
      style_prompt: f.style_prompt.trim().slice(0, 1000),
      tags: f.tags.split(',').map(t => t.trim()).filter(Boolean),
      notes: f.notes.trim()
    });
  };

  const input = "w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 focus:outline-none focus:border-neon-green";

  return (
    <div className="bg-neon-surface/60 border border-neon-green/60 rounded-sm p-4 space-y-3 neon-border-green">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-widest text-neon-green font-mono neon-glow-green">
          ⬡ {template ? 'EDIT TEMPLATE' : 'NEW STYLE TEMPLATE'}
        </div>
        <button onClick={onCancel} className="text-neon-muted hover:text-neon-burn">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input className={input} placeholder="Title *" value={f.title} onChange={e => set('title', e.target.value)} />
        <input className={input} placeholder="Genre (e.g. Surf Rock)" value={f.genre} onChange={e => set('genre', e.target.value)} />
        <input className={input} placeholder="Era (e.g. 60s, modern)" value={f.era} onChange={e => set('era', e.target.value)} />
        <input className={input} type="number" placeholder="BPM" value={f.bpm} onChange={e => set('bpm', e.target.value)} />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono">› Style Prompt *</label>
          <span className={`text-[10px] font-mono tabular-nums ${
            f.style_prompt.length > 1000 ? 'text-neon-burn' : 'text-neon-muted'
          }`}>
            {f.style_prompt.length} / 1000
          </span>
        </div>
        <textarea
          rows={4}
          className={input}
          placeholder="reverb-drenched surf guitar, tremolo picking, snare rimshots, vintage tape, 4/4, 130 BPM…"
          value={f.style_prompt}
          onChange={e => set('style_prompt', e.target.value)}
        />
      </div>

      <input className={input} placeholder="Tags (comma-separated)" value={f.tags} onChange={e => set('tags', e.target.value)} />
      <textarea rows={2} className={input} placeholder="Notes (optional)" value={f.notes} onChange={e => set('notes', e.target.value)} />

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} className="text-neon-muted hover:text-neon-text h-8 text-[10px] font-mono">CANCEL</Button>
        <Button
          onClick={submit}
          disabled={saving || !f.title.trim() || !f.style_prompt.trim()}
          className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-8 text-[10px] font-mono"
        >
          {saving ? <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> : <Save className="w-3 h-3 mr-1.5" />}
          {template ? 'UPDATE' : 'SAVE TEMPLATE'}
        </Button>
      </div>
    </div>
  );
}