import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Zap, Loader2 } from 'lucide-react';
import { GENRE_SUGGESTIONS, TAG_GROUPS } from '@/lib/haf-data';
import EngineConfig from '@/components/haf/EngineConfig';
import BpmSlider from '@/components/haf/BpmSlider';
import TagPicker from '@/components/haf/TagPicker';
import AdvancedPanel from '@/components/haf/AdvancedPanel';
import OutputPane from '@/components/haf/OutputPane';

export default function PromptBuilder() {
  const [model, setModel] = useState('gemini-3-1-pro');
  const [smas, setSmas] = useState(true);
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
  const [saving, setSaving] = useState(false);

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
        model, smas_enabled: smas, quebecois,
        genre, bpm, theme, lyrics_draft: lyricsDraft,
        structure_preset: structurePreset,
        tags: allTags
      });
      if (res.data?.result) setResult(res.data.result);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await base44.entities.SavedPrompt.create({
        title: (theme || genre || 'Untitled').slice(0, 60),
        genre, bpm,
        lyrics: result.lyrics,
        style_prompt: result.style_prompt,
        structure_preset: structurePreset,
        quebecois_mode: quebecois,
        smas_enabled: smas,
        model,
        tags: allTags
      });
    } catch (e) { console.error(e); }
    setSaving(false);
  };

  return (
    <div className="flex-1 flex min-h-0">
      {/* Left pane — controls */}
      <div className="w-[480px] shrink-0 border-r border-zinc-800 overflow-y-auto p-4 space-y-4">
        <EngineConfig model={model} onModelChange={setModel} smas={smas} onSmasChange={setSmas} />

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-zinc-500 block mb-1">Genre & Style</label>
            <input
              list="genres"
              value={genre}
              onChange={e => setGenre(e.target.value)}
              placeholder="e.g. Ska-punk, Djent progressive metal…"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
            />
            <datalist id="genres">
              {GENRE_SUGGESTIONS.map(g => <option key={g} value={g} />)}
            </datalist>
          </div>
          <BpmSlider value={bpm} onChange={setBpm} />
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
          <div>
            <label className="text-[11px] uppercase tracking-wider text-zinc-500 block mb-1">Theme / Intention</label>
            <input
              value={theme}
              onChange={e => setTheme(e.target.value)}
              placeholder="What the song is about…"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
            />
          </div>
          <div>
            <label className="text-[11px] uppercase tracking-wider text-zinc-500 block mb-1">Lyric Draft (optional)</label>
            <textarea
              value={lyricsDraft}
              onChange={e => setLyricsDraft(e.target.value)}
              rows={4}
              placeholder="Paste existing lines the engine should refine…"
              className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
            />
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-400 mb-3">{TAG_GROUPS.tempo.label}</div>
          <TagPicker group={TAG_GROUPS.tempo} selected={tagState.tempo} onToggle={(t) => toggleTag('tempo', t)} />
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-400 mb-3">{TAG_GROUPS.vocals.label}</div>
          <TagPicker group={TAG_GROUPS.vocals} selected={tagState.vocals} onToggle={(t) => toggleTag('vocals', t)} />
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-400 mb-3">{TAG_GROUPS.instruments.label}</div>
          <TagPicker group={TAG_GROUPS.instruments} selected={tagState.instruments} onToggle={(t) => toggleTag('instruments', t)} />
        </div>

        <AdvancedPanel
          structurePreset={structurePreset}
          onStructureChange={setStructurePreset}
          quebecois={quebecois}
          onQuebecoisChange={setQuebecois}
          mixTags={mixTags}
          onToggleMixTag={toggleMix}
        />

        <Button onClick={compose} disabled={loading} className="w-full bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-700 hover:to-orange-600 h-12 text-base font-bold tracking-wide">
          {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Zap className="w-5 h-5 mr-2" />}
          COMPOSE
        </Button>
      </div>

      {/* Right pane — output */}
      <OutputPane loading={loading} result={result} onSave={save} saving={saving} />
    </div>
  );
}