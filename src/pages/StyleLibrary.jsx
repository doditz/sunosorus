import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Library, Plus, Search, RefreshCw, Loader2, Star } from 'lucide-react';
import StyleTemplateCard from '@/components/haf/StyleTemplateCard';
import StyleTemplateForm from '@/components/haf/StyleTemplateForm';
import ConfirmDialog from '@/components/haf/ConfirmDialog';

const SORTS = [
  { id: 'recent', label: 'RECENT' },
  { id: 'used', label: 'MOST USED' },
  { id: 'title', label: 'A–Z' }
];

export default function StyleLibrary({ onLoadTemplate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState('recent');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    const me = await base44.auth.me().catch(() => null);
    const list = me
      ? await base44.entities.StyleTemplate.filter({ created_by: me.email }, '-created_date', 300)
      : [];
    setItems(list);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const genres = useMemo(() => {
    const set = new Set(items.map(i => i.genre).filter(Boolean));
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = items.filter(t => {
      if (favOnly && !t.favorite) return false;
      if (genreFilter && t.genre !== genreFilter) return false;
      if (!q) return true;
      const hay = [
        t.title, t.genre, t.era, t.style_prompt, t.notes,
        ...(t.tags || [])
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
    if (sort === 'title') out = [...out].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    else if (sort === 'used') out = [...out].sort((a, b) => (b.use_count || 0) - (a.use_count || 0));
    return out;
  }, [items, query, genreFilter, favOnly, sort]);

  const startNew = () => { setEditing(null); setShowForm(true); };
  const startEdit = (t) => { setEditing(t); setShowForm(true); };

  const submit = async (data) => {
    setSaving(true);
    try {
      if (editing) await base44.entities.StyleTemplate.update(editing.id, data);
      else await base44.entities.StyleTemplate.create(data);
      setShowForm(false);
      setEditing(null);
      load();
    } catch (e) { console.error(e); }
    setSaving(false);
  };

  const toggleFavorite = async (t) => {
    await base44.entities.StyleTemplate.update(t.id, { favorite: !t.favorite });
    setItems(xs => xs.map(x => x.id === t.id ? { ...x, favorite: !x.favorite } : x));
  };

  const remove = async (t) => {
    await base44.entities.StyleTemplate.delete(t.id);
    setItems(xs => xs.filter(x => x.id !== t.id));
  };

  const loadIntoBuilder = async (t) => {
    // bump use_count
    try {
      await base44.entities.StyleTemplate.update(t.id, { use_count: (t.use_count || 0) + 1 });
      setItems(xs => xs.map(x => x.id === t.id ? { ...x, use_count: (x.use_count || 0) + 1 } : x));
    } catch (e) { /* non-critical */ }
    onLoadTemplate?.(t);
  };

  const input = "bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-1.5 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 focus:outline-none focus:border-neon-green";

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40 flex-wrap">
        <Library className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ STYLE LIBRARY</span>
        <span className="text-[10px] font-mono text-neon-muted">
          {filtered.length} / {items.length}
        </span>

        <div className="ml-auto flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3 h-3 text-neon-muted absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="search title, genre, tags…"
              className={`${input} pl-7 w-60`}
            />
          </div>
          <select value={genreFilter} onChange={e => setGenreFilter(e.target.value)} className={input}>
            <option value="">ALL GENRES</option>
            {genres.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          <select value={sort} onChange={e => setSort(e.target.value)} className={input}>
            {SORTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <button
            onClick={() => setFavOnly(v => !v)}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-sm border text-[10px] font-mono ${
              favOnly
                ? 'bg-neon-warm/10 border-neon-warm text-neon-warm'
                : 'bg-neon-bg border-neon-muted text-neon-muted hover:border-neon-warm/50 hover:text-neon-warm'
            }`}
            title="Favorites only"
          >
            <Star className={`w-3 h-3 ${favOnly ? 'fill-current' : ''}`} /> FAV
          </button>
          <Button onClick={load} variant="ghost" className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono">
            <RefreshCw className="w-3 h-3 mr-1.5" /> REFRESH
          </Button>
          <Button
            onClick={startNew}
            className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-7 px-3 text-[10px] font-mono neon-border-green"
          >
            <Plus className="w-3 h-3 mr-1.5" /> NEW TEMPLATE
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 scan-lines">
        {showForm && (
          <div className="max-w-3xl mx-auto mb-4">
            <StyleTemplateForm
              template={editing}
              saving={saving}
              onSubmit={submit}
              onCancel={() => { setShowForm(false); setEditing(null); }}
            />
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> LOADING LIBRARY…
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4 neon-glow-cyan">⬡</div>
            <div className="text-neon-text text-sm font-mono tracking-wider">
              {items.length === 0 ? 'LIBRARY EMPTY' : 'NO MATCHES'}
            </div>
            <div className="text-neon-muted text-[11px] font-mono mt-2 tracking-widest">
              ─── {items.length === 0 ? 'Save genre templates to speed up prompt building' : 'Adjust search or filters'} ───
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 max-w-6xl mx-auto">
            {filtered.map(t => (
              <StyleTemplateCard
                key={t.id}
                template={t}
                onLoad={loadIntoBuilder}
                onEdit={startEdit}
                onDelete={(x) => setConfirmDelete(x)}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title="Delete Template?"
        description={confirmDelete ? `"${confirmDelete.title}" will be permanently removed.` : ''}
        confirmLabel="DELETE"
        onConfirm={() => { if (confirmDelete) remove(confirmDelete); setConfirmDelete(null); }}
      />
    </div>
  );
}