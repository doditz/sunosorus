import React, { useState, useRef } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const EXAMPLE = '[{"genre":"trap","bpm":140,"style_prompt":"dark 808s, ...","lyrics":"[Verse] ...","tags":["808","dark"]}]';

/**
 * Import dialog: accepts a JSON array of GenerationLog-shaped objects.
 * LLM-compatible format — same structure the model sees in the history block.
 */
export default function GenHistoryImport({ open, onOpenChange, onImport }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const reset = () => { setText(''); setError(''); setBusy(false); };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setText(String(reader.result || '')); setError(''); };
    reader.readAsText(file);
  };

  const doImport = async () => {
    setError('');
    let arr;
    try {
      const parsed = JSON.parse(text);
      arr = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      setError('Invalid JSON. Paste a JSON array of generation objects.');
      return;
    }

    const records = arr
      .filter(r => r && typeof r.style_prompt === 'string' && r.style_prompt.trim())
      .map(r => ({
        source: 'builder',
        genre: typeof r.genre === 'string' ? r.genre : '',
        bpm: typeof r.bpm === 'number' ? r.bpm : undefined,
        model: typeof r.model === 'string' ? r.model : 'manual',
        smas_enabled: typeof r.smas_enabled === 'boolean' ? r.smas_enabled : false,
        style_prompt: r.style_prompt,
        lyrics: typeof r.lyrics === 'string' ? r.lyrics : '',
        tags: Array.isArray(r.tags) ? r.tags : [],
      }));

    if (records.length === 0) {
      setError('No valid entries found. Each entry needs at least a "style_prompt" string.');
      return;
    }

    setBusy(true);
    try {
      await onImport(records);
      reset();
      onOpenChange(false);
    } catch (e) {
      setError(e.message || 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="bg-neon-bg border border-neon-cyan/40 max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-neon-cyan font-mono text-sm tracking-wider">◈ IMPORT GENERATIONS</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="text-[11px] font-mono text-neon-muted leading-relaxed">
            Paste a JSON array (or load a file). Each entry needs at minimum a <span className="text-neon-green">"style_prompt"</span> string.
            Optional fields: <span className="text-neon-cyan">genre, bpm, model, smas_enabled, lyrics, tags</span>.
            <br />Example: <code className="text-neon-warm">{EXAMPLE}</code>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFile}
            className="hidden"
          />
          <div className="flex gap-2">
            <Button
              onClick={() => fileRef.current?.click()}
              variant="outline"
              className="text-neon-cyan border-neon-cyan/40 hover:bg-neon-cyan/10 h-8 text-[11px] font-mono"
            >
              <Upload className="w-3 h-3 mr-1.5" /> LOAD JSON FILE
            </Button>
          </div>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={10}
            placeholder={EXAMPLE}
            className="w-full bg-neon-surface border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/50 focus:outline-none focus:border-neon-green resize-none"
          />
          {error && <div className="text-[11px] font-mono text-neon-danger">{error}</div>}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)} variant="ghost" className="text-neon-muted h-8 text-[11px] font-mono">CANCEL</Button>
          <Button
            onClick={doImport}
            disabled={busy || !text.trim()}
            className="bg-neon-green/10 border border-neon-green text-neon-green hover:bg-neon-green/20 h-8 text-[11px] font-mono"
          >
            {busy ? <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> : <Upload className="w-3 h-3 mr-1.5" />}
            IMPORT
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}