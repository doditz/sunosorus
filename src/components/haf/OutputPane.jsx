import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Copy, Save, Loader2, Check } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

function CopyBtn({ text }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      className="text-zinc-400 hover:text-white h-7 px-2"
      onClick={() => {
        navigator.clipboard.writeText(text || '');
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
    </Button>
  );
}

export default function OutputPane({ loading, result, onSave, saving }) {
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-500">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> NEURONAS composing…
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex-1 flex items-center justify-center text-center p-8">
        <div>
          <div className="text-zinc-600 text-6xl mb-4">⚡</div>
          <div className="text-zinc-400 text-sm">Configure parameters on the left and hit <span className="text-orange-400 font-semibold">Compose</span>.</div>
          <div className="text-zinc-600 text-xs mt-2">Your Suno v5.5 prompt will materialize here.</div>
        </div>
      </div>
    );
  }

  const { lyrics, style_prompt, persona_notes } = result;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
        <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Style Prompt</div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-500 tabular-nums">{style_prompt?.length || 0} / 1000</span>
            <CopyBtn text={style_prompt} />
          </div>
        </div>
        <pre className="p-4 text-sm text-orange-100 whitespace-pre-wrap font-mono">{style_prompt}</pre>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg">
        <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Lyrics</div>
          <CopyBtn text={lyrics} />
        </div>
        <pre className="p-4 text-sm text-zinc-200 whitespace-pre-wrap">{lyrics}</pre>
      </div>

      {persona_notes && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div className="text-xs uppercase tracking-wider text-zinc-400 mb-2">µSMAS Persona Notes</div>
          <div className="space-y-2 text-xs">
            {persona_notes.batisseur && <div><span className="text-orange-400 font-semibold">LE BÂTISSEUR:</span> <span className="text-zinc-300">{persona_notes.batisseur}</span></div>}
            {persona_notes.langue && <div><span className="text-orange-400 font-semibold">LA LANGUE:</span> <span className="text-zinc-300">{persona_notes.langue}</span></div>}
            {persona_notes.frequence && <div><span className="text-orange-400 font-semibold">LA FRÉQUENCE:</span> <span className="text-zinc-300">{persona_notes.frequence}</span></div>}
            {persona_notes.doditz && <div><span className="text-orange-400 font-semibold">DODITZ.AI:</span> <span className="text-zinc-300">{persona_notes.doditz}</span></div>}
          </div>
        </div>
      )}

      <Button onClick={onSave} disabled={saving} className="w-full bg-orange-600 hover:bg-orange-700">
        {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
        Save Prompt
      </Button>
    </div>
  );
}