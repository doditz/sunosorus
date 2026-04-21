import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Copy, Save, Loader2, Check } from 'lucide-react';
import FeedbackBar from './FeedbackBar';

function CopyBtn({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="text-neon-muted hover:text-neon-cyan h-7 px-2 rounded-sm border border-transparent hover:border-neon-cyan/40 transition-colors"
      onClick={() => {
        navigator.clipboard.writeText(text || '');
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="w-3.5 h-3.5 text-neon-ok" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function OutputPane({ loading, result, onSave, saving, onRate }) {
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-neon-cyan font-mono text-sm tracking-widest">
        <Loader2 className="w-5 h-5 animate-spin mr-3 text-neon-green" />
        <span className="neon-glow-cyan">▶ NEURONAS COMPOSING…</span>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex-1 flex items-center justify-center text-center p-8 scan-lines">
        <div>
          <div className="text-neon-green text-7xl mb-4 font-mono animate-pulse-neon neon-glow-green">⚡</div>
          <div className="text-neon-text text-sm font-mono tracking-wider">
            AWAITING COMPOSITION DIRECTIVE
          </div>
          <div className="text-neon-muted text-[11px] font-mono mt-2 tracking-widest">
            ─── CONFIGURE PARAMETERS · INITIATE COMPOSE ───
          </div>
        </div>
      </div>
    );
  }

  const { lyrics, style_prompt, persona_notes, corrections_applied } = result;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4 scan-lines">
      {corrections_applied && corrections_applied.length > 0 && (
        <div className="bg-neon-surface/60 border border-neon-green/60 rounded-sm p-4 neon-border-green">
          <div className="text-[10px] uppercase tracking-widest text-neon-green font-mono mb-2 neon-glow-green">
            ⬢ SPARSE MEMORY · AUTO-CORRECTIONS APPLIED ({corrections_applied.length})
          </div>
          <ul className="space-y-1 text-[11px] font-mono text-neon-text">
            {corrections_applied.map((c, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-neon-green">›</span><span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="bg-neon-surface/60 border border-neon-cyan/50 rounded-sm neon-border-cyan">
        <div className="flex items-center justify-between px-4 py-2 border-b border-neon-cyan/30">
          <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◈ STYLE PROMPT</div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-mono tabular-nums ${
              style_prompt?.length > 1000 ? 'text-neon-burn' : 'text-neon-muted'
            }`}>
              {style_prompt?.length || 0} / 1000
            </span>
            <CopyBtn text={style_prompt} />
          </div>
        </div>
        <pre className="p-4 text-sm text-neon-green whitespace-pre-wrap font-mono neon-glow-green">{style_prompt}</pre>
      </div>

      <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm">
        <div className="flex items-center justify-between px-4 py-2 border-b border-neon-cyan/30">
          <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono">◉ LYRICS</div>
          <CopyBtn text={lyrics} />
        </div>
        <pre className="p-4 text-sm text-neon-text whitespace-pre-wrap font-mono leading-relaxed">{lyrics}</pre>
      </div>

      {persona_notes && (
        <div className="bg-neon-surface/60 border border-neon-burn/40 rounded-sm p-4">
          <div className="text-[10px] uppercase tracking-widest text-neon-burn font-mono mb-3 neon-glow-orange">
            ⬡ µSMAS PERSONA DEBATE LOG
          </div>
          <div className="space-y-2 text-xs font-mono">
            {persona_notes.batisseur && (
              <div className="border-l-2 border-neon-cyan pl-3">
                <span className="text-neon-cyan font-semibold">› LE BÂTISSEUR:</span>{' '}
                <span className="text-neon-text">{persona_notes.batisseur}</span>
              </div>
            )}
            {persona_notes.langue && (
              <div className="border-l-2 border-neon-warm pl-3">
                <span className="text-neon-warm font-semibold">› LA LANGUE:</span>{' '}
                <span className="text-neon-text">{persona_notes.langue}</span>
              </div>
            )}
            {persona_notes.frequence && (
              <div className="border-l-2 border-neon-green pl-3">
                <span className="text-neon-green font-semibold">› LA FRÉQUENCE:</span>{' '}
                <span className="text-neon-text">{persona_notes.frequence}</span>
              </div>
            )}
            {persona_notes.doditz && (
              <div className="border-l-2 border-neon-burn pl-3">
                <span className="text-neon-burn font-semibold">› DODITZ.AI:</span>{' '}
                <span className="text-neon-text">{persona_notes.doditz}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {onRate && <FeedbackBar onRate={onRate} />}

      <Button
        onClick={onSave}
        disabled={saving}
        className="w-full bg-neon-warm/20 hover:bg-neon-warm/30 text-neon-warm border border-neon-warm font-mono tracking-widest uppercase text-xs h-11 neon-border-green"
        style={{ boxShadow: '0 0 12px rgba(255, 165, 0, 0.3)' }}
      >
        {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
        ◉ COMMIT TO ARCHIVE
      </Button>
    </div>
  );
}