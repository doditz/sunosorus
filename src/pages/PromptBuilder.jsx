import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Zap, Loader2 } from 'lucide-react';
import { GENRE_SUGGESTIONS, TAG_GROUPS } from '@/lib/haf-data';
import EngineConfig from '@/components/haf/EngineConfig';
import BpmSlider from '@/components/haf/BpmSlider';
import TagPicker from '@/components/haf/TagPicker';
import AdvancedPanel from '@/components/haf/AdvancedPanel';
import OutputPane from '@/components/haf/OutputPane';

function Panel({ title, children }) {
  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-4 space-y-3">
      {title && (
        <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◈ {title}</div>
      )}
      {children}
    </div>
  );
}

export default function PromptBuilder({ preset }) {
  const [model, setModel] = useState('gemini_3_1_pro');
  const [smas, setSmas] = useState(true);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [genre, setGenre] = useState('');
  const [bpm, setBpm] = useState(128);
  const [theme, setTheme] = useState('');
  const [lyricsDraft, setLyricsDraft] = useState('');
  const [tagState, setTagState] = useState({ tempo: [], vocals: [], instruments: [] });
  const [mixTags, setMixTags] = useState([]);
  const [structurePreset, setStructurePreset] = useState('');
  const [quebecois, setQuebecois] = useState(false);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [resultKey, setResultKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [presetBanner, setPresetBanner] = useState(null);

  // Hydrate builder from a Style Library template when one is passed in.
  useEffect(() => {
    if (!preset?.template) return;
    const t = preset.template;
    if (t.genre) setGenre(t.genre);
    if (typeof t.bpm === 'number') setBpm(t.bpm);
    // Merge template tags into the "instruments" tag bucket (free-form tags).
    if (Array.isArray(t.tags) && t.tags.length) {
      setTagState(s => ({
        ...s,
        instruments: Array.from(new Set([...(s.instruments || []), ...t.tags]))
      }));
    }
    // Seed the result pane with the template's style_prompt so the user can
    // compose on top of it (lyrics stay empty until they compose).
    setResult({
      lyrics: '',
      style_prompt: t.style_prompt || '',
      corrections_applied: []
    });
    setResultKey(k => k + 1);
    setPresetBanner(t.title);
    const timer = setTimeout(() => setPresetBanner(null), 4000);
    return () => clearTimeout(timer);
  }, [preset?._ts]);

  const toggleTag = (group, tag) => {
    setTagState(s => ({
      ...s,
      [group]: s[group].includes(tag) ? s[group].filter(t => t !== tag) : [...s[group], tag]
    }));
  };

  const toggleMix = (tag) => {
    setMixTags(m => m.includes(tag) ? m.filter(t => t !== tag) : [...m, tag]);
  };

  const allTags = [...tagState.tempo, ...tagState.vocals, ...tagState.instruments, ...mixTags];

  const compose = async () => {
    setLoading(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke('generatePrompt', {
        model, smas_enabled: smas, memory_enabled: memoryEnabled, generation_history_enabled: true, quebecois,
        genre, bpm, theme, lyrics_draft: lyricsDraft,
        structure_preset: structurePreset,
        tags: allTags
      });
      if (res.data?.result) {
        setResult(res.data.result);
        setResultKey(k => k + 1);
        // Auto-log every finalized generation to the private per-user history.
        if (res.data.result.style_prompt) {
          base44.entities.GenerationLog.create({
            source: 'builder',
            genre, bpm, model, smas_enabled: smas, tags: allTags,
            style_prompt: res.data.result.style_prompt,
            lyrics: res.data.result.lyrics || ''
          }).catch(() => {});
        }
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const save = async ({ lyrics, style_prompt } = {}) => {
    if (!result) return;
    setSaving(true);
    try {
      await base44.entities.SavedPrompt.create({
        title: (theme || genre || 'Untitled').slice(0, 60),
        genre, bpm,
        lyrics: lyrics ?? result.lyrics,
        style_prompt: style_prompt ?? result.style_prompt,
        structure_preset: structurePreset,
        quebecois_mode: quebecois,
        smas_enabled: smas,
        model,
        tags: allTags
      });
    } catch (e) { console.error(e); }
    setSaving(false);
  };

  const rate = async (rating, { final_lyrics, final_style_prompt } = {}) => {
    if (!result) return;
    try {
      await base44.functions.invoke('recordPromptFeedback', {
        genre, bpm, model, smas_enabled: smas, tags: allTags,
        original_lyrics: result.lyrics,
        original_style_prompt: result.style_prompt,
        final_lyrics: final_lyrics ?? result.lyrics,
        final_style_prompt: final_style_prompt ?? result.style_prompt,
        sparse_corrections_count: (result.corrections_applied || []).length,
        rating
      });
    } catch (e) { console.error(e); }
  };

  const inputCls = "w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 focus:outline-none focus:border-neon-green";

  return (
    <div className="flex-1 flex min-h-0">
      {/* Left pane — controls */}
      <div className="w-[480px] shrink-0 border-r border-neon-cyan/30 overflow-y-auto p-4 space-y-4 bg-neon-bg">
        {presetBanner && (
          <div className="bg-neon-green/10 border border-neon-green/60 rounded-sm px-3 py-2 text-[11px] font-mono text-neon-green neon-glow-green">
            ⬡ TEMPLATE LOADED · {presetBanner}
          </div>
        )}
        <EngineConfig model={model} onModelChange={setModel} smas={smas} onSmasChange={setSmas} memoryEnabled={memoryEnabled} onMemoryChange={setMemoryEnabled} />

        <Panel title="MACRO INPUTS">
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Genre &amp; Style</label>
            <input
              list="genres"
              value={genre}
              onChange={e => setGenre(e.target.value)}
              placeholder="e.g. Ska-punk, Djent progressive metal…"
              className={inputCls}
            />
            <datalist id="genres">
              {GENRE_SUGGESTIONS.map(g => <option key={g} value={g} />)}
            </datalist>
          </div>
          <BpmSlider value={bpm} onChange={setBpm} />
        </Panel>

        <Panel title="INTENT">
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Theme / Intention</label>
            <input
              value={theme}
              onChange={e => setTheme(e.target.value)}
              placeholder="What the song is about…"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-widest text-neon-muted font-mono block mb-1">› Lyric Draft (optional)</label>
            <textarea
              value={lyricsDraft}
              onChange={e => setLyricsDraft(e.target.value)}
              rows={4}
              placeholder="Paste existing lines the engine should refine…"
              className={inputCls}
            />
          </div>
        </Panel>

        <Panel title={TAG_GROUPS.tempo.label}>
          <TagPicker group={TAG_GROUPS.tempo} selected={tagState.tempo} onToggle={(t) => toggleTag('tempo', t)} />
        </Panel>

        <Panel title={TAG_GROUPS.vocals.label}>
          <TagPicker group={TAG_GROUPS.vocals} selected={tagState.vocals} onToggle={(t) => toggleTag('vocals', t)} />
        </Panel>

        <Panel title={TAG_GROUPS.instruments.label}>
          <TagPicker group={TAG_GROUPS.instruments} selected={tagState.instruments} onToggle={(t) => toggleTag('instruments', t)} />
        </Panel>

        <AdvancedPanel
          structurePreset={structurePreset}
          onStructureChange={setStructurePreset}
          quebecois={quebecois}
          onQuebecoisChange={setQuebecois}
          mixTags={mixTags}
          onToggleMixTag={toggleMix}
        />

        <Button
          onClick={compose}
          disabled={loading}
          className="w-full bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-12 text-sm font-mono font-bold tracking-[0.25em] uppercase neon-border-green"
        >
          {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Zap className="w-5 h-5 mr-2" />}
          ▶ COMPOSE
        </Button>
      </div>

      {/* Right pane — output */}
      <OutputPane loading={loading} result={result} resultKey={resultKey} onSave={save} saving={saving} onRate={rate} />
    </div>
  );
}