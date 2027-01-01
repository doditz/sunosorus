import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Trash2, Copy, Music, Loader2 } from 'lucide-react';

export default function SavedPrompts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const load = async () => {
    setLoading(true);
    const me = await base44.auth.me().catch(() => null);
    const data = me
      ? await base44.entities.SavedPrompt.filter({ created_by_id: me.id }, '-created_date', 100)
      : [];
    setItems(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const del = async (id) => {
    await base44.entities.SavedPrompt.delete(id);
    if (selected?.id === id) setSelected(null);
    load();
  };

  return (
    <div className="flex-1 flex min-h-0 bg-neon-bg">
      <div className="w-96 shrink-0 border-r border-neon-cyan/30 overflow-y-auto">
        <div className="p-4 border-b border-neon-cyan/30">
          <h2 className="text-neon-cyan font-mono font-bold flex items-center gap-2 tracking-widest neon-glow-cyan">
            <Music className="w-4 h-4" /> ◉ ARCHIVE
          </h2>
          <p className="text-[10px] text-neon-muted mt-1 font-mono tracking-wider">{items.length} COMPOSITIONS STORED</p>
        </div>
        {loading ? (
          <div className="p-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-neon-cyan" /></div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs font-mono text-neon-muted tracking-widest">─── EMPTY ARCHIVE ───</div>
        ) : (
          <div className="divide-y divide-neon-cyan/20">
            {items.map(p => (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className={`w-full text-left p-3 transition-colors border-l-2 ${
                  selected?.id === p.id
                    ? 'bg-neon-surface/60 border-l-neon-green'
                    : 'border-l-transparent hover:bg-neon-surface/30 hover:border-l-neon-cyan/40'
                }`}
              >
                <div className="text-sm text-neon-text font-mono truncate">{p.title}</div>
                <div className="text-[10px] text-neon-muted flex items-center gap-2 mt-0.5 font-mono tracking-wider">
                  {p.genre && <span>{p.genre}</span>}
                  {p.bpm && <span className="text-neon-green">· {p.bpm} BPM</span>}
                  {p.quebecois_mode && <span className="text-neon-burn">· QC</span>}
                  {p.smas_enabled && <span className="text-neon-cyan">· µSMAS</span>}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto scan-lines">
        {!selected ? (
          <div className="h-full flex items-center justify-center text-xs font-mono text-neon-muted tracking-widest">
            ─── SELECT COMPOSITION TO DECODE ───
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl text-neon-green font-mono font-bold neon-glow-green">{selected.title}</h3>
                <div className="text-[10px] text-neon-muted mt-1 font-mono tracking-wider">
                  {selected.genre} · {selected.bpm} BPM · {selected.model}
                  {selected.smas_enabled && <span className="text-neon-cyan"> · µSMAS</span>}
                  {selected.quebecois_mode && <span className="text-neon-burn"> · JOUAL</span>}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => del(selected.id)}
                className="text-neon-danger hover:text-red-400 hover:bg-neon-danger/10 border border-transparent hover:border-neon-danger/40"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="bg-neon-surface/60 border border-neon-cyan/50 rounded-sm neon-border-cyan">
              <div className="flex items-center justify-between px-4 py-2 border-b border-neon-cyan/30">
                <span className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◈ STYLE PROMPT</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-neon-muted hover:text-neon-cyan"
                  onClick={() => navigator.clipboard.writeText(selected.style_prompt)}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
              <pre className="p-4 text-sm text-neon-green whitespace-pre-wrap font-mono neon-glow-green">{selected.style_prompt}</pre>
            </div>

            {selected.lyrics && (
              <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm">
                <div className="flex items-center justify-between px-4 py-2 border-b border-neon-cyan/30">
                  <span className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◉ LYRICS</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-neon-muted hover:text-neon-cyan"
                    onClick={() => navigator.clipboard.writeText(selected.lyrics)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <pre className="p-4 text-sm text-neon-text whitespace-pre-wrap font-mono leading-relaxed">{selected.lyrics}</pre>
              </div>
            )}

            {selected.tags?.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-widest text-neon-muted font-mono mb-2">› TAGS</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.tags.map((t, i) => (
                    <span key={i} className="text-[11px] font-mono px-2 py-0.5 rounded-sm bg-neon-surface/60 border border-neon-cyan/30 text-neon-cyan">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}