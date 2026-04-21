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
    const data = await base44.entities.SavedPrompt.list('-created_date', 100);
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
    <div className="flex-1 flex min-h-0">
      <div className="w-96 shrink-0 border-r border-zinc-800 overflow-y-auto">
        <div className="p-4 border-b border-zinc-800">
          <h2 className="text-white font-bold flex items-center gap-2"><Music className="w-4 h-4" /> Saved Prompts</h2>
          <p className="text-xs text-zinc-500 mt-1">{items.length} saved</p>
        </div>
        {loading ? (
          <div className="p-8 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-500" /></div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">No prompts saved yet.</div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {items.map(p => (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className={`w-full text-left p-3 hover:bg-zinc-900 transition-colors ${selected?.id === p.id ? 'bg-zinc-900' : ''}`}
              >
                <div className="text-sm text-zinc-200 font-medium truncate">{p.title}</div>
                <div className="text-[11px] text-zinc-500 flex items-center gap-2 mt-0.5">
                  {p.genre && <span>{p.genre}</span>}
                  {p.bpm && <span>· {p.bpm} BPM</span>}
                  {p.quebecois_mode && <span className="text-orange-400">· QC</span>}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {!selected ? (
          <div className="h-full flex items-center justify-center text-zinc-500 text-sm">Select a prompt to view</div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl text-white font-bold">{selected.title}</h3>
                <div className="text-xs text-zinc-500 mt-1">
                  {selected.genre} · {selected.bpm} BPM · {selected.model}
                  {selected.smas_enabled && ' · µSMAS'}
                  {selected.quebecois_mode && ' · Joual'}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => del(selected.id)} className="text-red-400 hover:text-red-300 hover:bg-red-950/30">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
              <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800">
                <span className="text-xs uppercase tracking-wider text-zinc-400">Style Prompt</span>
                <Button size="sm" variant="ghost" className="h-7 text-zinc-400" onClick={() => navigator.clipboard.writeText(selected.style_prompt)}>
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
              <pre className="p-4 text-sm text-orange-100 whitespace-pre-wrap font-mono">{selected.style_prompt}</pre>
            </div>

            {selected.lyrics && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
                <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800">
                  <span className="text-xs uppercase tracking-wider text-zinc-400">Lyrics</span>
                  <Button size="sm" variant="ghost" className="h-7 text-zinc-400" onClick={() => navigator.clipboard.writeText(selected.lyrics)}>
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <pre className="p-4 text-sm text-zinc-200 whitespace-pre-wrap">{selected.lyrics}</pre>
              </div>
            )}

            {selected.tags?.length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-wider text-zinc-400 mb-2">Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.tags.map((t, i) => (
                    <span key={i} className="text-xs px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300">{t}</span>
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