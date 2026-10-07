import React, { useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/**
 * Manual add dialog: add a single GenerationLog entry by hand.
 */
export default function GenHistoryManualAdd({ open, onOpenChange, onAdd }) {
  const [genre, setGenre] = useState('');
  const [bpm, setBpm] = useState('');
  const [stylePrompt, setStylePrompt] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [tags, setTags] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => { setGenre(''); setBpm(''); setStylePrompt(''); setLyrics(''); setTags(''); setError(''); setBusy(false); };

  const submit = async () => {
    setError('');
    if (!stylePrompt.trim()) { setError('Style prompt is required.'); return; }
    const record = {
      source: 'builder',
      genre: genre.trim(),
      bpm: bpm ? Number(bpm) : undefined,
      model: 'manual',
      smas_enabled: false,
      style_prompt: stylePrompt,
      lyrics: lyrics,
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
    };
    setBusy(true);
    try {
      await onAdd(record);
      reset();
      onOpenChange(false);
    } catch (e) {
      setError(e.message || 'Failed to add entry.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls = "w-full bg-neon-surface border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/50 focus:outline-none focus:border-neon-green";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="bg-neon-bg border border-neon-cyan/40 max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-neon-cyan font-mono text-sm tracking-wider">◈ ADD GENERATION MANUALLY</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {error && <div className="text-[11px] font-mono text-neon-danger">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Genre</label>
              <input value={genre} onChange={e => setGenre(e.target.value)} placeholder="e.g. Trap, Ska-punk…" className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› BPM</label>
              <input value={bpm} onChange={e => setBpm(e.target.value)} type="number" placeholder="e.g. 140" className={inputCls} />
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Style Prompt *</label>
            <textarea value={stylePrompt} onChange={e => setStylePrompt(e.target.value)} rows={4} placeholder="Comma-separated Suno descriptors…" className={inputCls + ' resize-none'} />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Lyrics</label>
            <textarea value={lyrics} onChange={e => setLyrics(e.target.value)} rows={6} placeholder="[Verse] … [Chorus] …" className={inputCls + ' resize-none'} />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Tags (comma-separated)</label>
            <input value={tags} onChange={e => setTags(e.target.value)} placeholder="808, dark, vocal" className={inputCls} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="ghost" className="text-neon-muted h-8 text-[11px] font-mono">CANCEL</Button>
          <Button
            onClick={submit}
            disabled={busy}
            className="bg-neon-green/10 border border-neon-green text-neon-green hover:bg-neon-green/20 h-8 text-[11px] font-mono"
          >
            {busy ? <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> : <Plus className="w-3 h-3 mr-1.5" />}
            ADD ENTRY
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}