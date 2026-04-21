import React from 'react';
import { BookOpen, Zap, Users } from 'lucide-react';

function Section({ title, accent = 'cyan', children }) {
  const borderCls = {
    cyan: 'border-neon-cyan/40',
    green: 'border-neon-green/40',
    burn: 'border-neon-burn/40',
  }[accent];
  return (
    <section className={`bg-neon-surface/60 border ${borderCls} rounded-sm p-5`}>
      <h3 className="text-neon-cyan font-mono font-bold mb-3 tracking-widest text-sm uppercase">▶ {title}</h3>
      <div className="text-sm text-neon-text space-y-2 font-mono">{children}</div>
    </section>
  );
}

export default function ReferenceGuide() {
  return (
    <div className="flex-1 overflow-y-auto p-8 bg-neon-bg scan-lines">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <BookOpen className="w-6 h-6 text-neon-green" />
          <h1 className="text-2xl font-mono font-bold text-neon-green tracking-widest neon-glow-green">⬡ REFERENCE GUIDE</h1>
        </div>
        <p className="text-neon-muted text-xs font-mono tracking-wider">
          ═══ RULESETS &amp; CHEAT-SHEETS · SUNO H.A.F. COMPOSITOR v5.5 ═══
        </p>

        <Section title="Suno v5.5 Hard Constraints">
          <ul className="list-none space-y-1.5">
            <li>› <strong className="text-neon-green">Style prompt:</strong> ≤ 1000 chars, comma-separated descriptors, no full sentences.</li>
            <li>› <strong className="text-neon-green">Lyrics:</strong> use <code className="bg-neon-bg px-1 rounded-sm text-neon-cyan">[Section]</code> tags — e.g. <code className="bg-neon-bg px-1 rounded-sm text-neon-cyan">[Verse]</code>, <code className="bg-neon-bg px-1 rounded-sm text-neon-cyan">[Chorus]</code>, <code className="bg-neon-bg px-1 rounded-sm text-neon-cyan">[Bridge]</code>, <code className="bg-neon-bg px-1 rounded-sm text-neon-cyan">[Breakdown]</code>.</li>
            <li>› No artist names. No copyrighted references. No URLs.</li>
          </ul>
        </Section>

        <Section title={<span className="flex items-center gap-2"><Users className="w-4 h-4" /> NEURONAS µSMAS — The 4 Personas</span>}>
          <ul className="space-y-1.5 list-none">
            <li>› <strong className="text-neon-burn neon-glow-orange">DODITZ.AI</strong> — Orchestrator. Synthesizes the final output.</li>
            <li>› <strong className="text-neon-cyan">LE BÂTISSEUR</strong> — Locks the math: BPM, time signature, structure.</li>
            <li>› <strong className="text-neon-warm">LA LANGUE</strong> — Drafts linguistics: syllable count, rhyme, phonetics.</li>
            <li>› <strong className="text-neon-green">LA FRÉQUENCE</strong> — Corrects physics: frequency balance, instrument swaps.</li>
          </ul>
          <p className="text-neon-muted text-[11px] mt-3 tracking-wider">
            ─── ANTI-DRAG-RACING SEQUENCE: Bâtisseur → Langue → Fréquence → DODITZ synthesizes ───
          </p>
        </Section>

        <Section title={<span className="flex items-center gap-2"><Zap className="w-4 h-4" /> Swap Logic Engine</span>} accent="green">
          <p>The engine auto-substitutes commercial instruments with esoteric ones based on genre:</p>
          <ul className="list-none space-y-1">
            <li>› Punk / Ska / Hardcore + trombone → <strong className="text-neon-green">sousaphone / serpent baroque</strong></li>
            <li>› Metal + acoustic guitar → <strong className="text-neon-green">8-string baritone</strong></li>
            <li>› Always prefer specific over generic (e.g. "Telecaster" over "electric guitar")</li>
          </ul>
        </Section>

        <Section title="Québécois Identity Toggle" accent="burn">
          <p>When enabled, lyrics are forced into authentic Joual:</p>
          <ul className="list-none space-y-1">
            <li>› Phonetic spelling: <em className="text-neon-burn">pis</em> (not <em>puis</em>), <em className="text-neon-burn">tsé</em> (not <em>tu sais</em>), <em className="text-neon-burn">chu</em> (not <em>je suis</em>).</li>
            <li>› Earned Sacres only, contextual: <em className="text-neon-burn">tabarnak, câlisse, ostie, criss</em>.</li>
            <li>› Register: street-level, working-class, poetic grit.</li>
          </ul>
        </Section>

        <Section title="BPM Range Descriptors">
          <ul className="list-none space-y-1 text-xs">
            <li><span className="text-neon-cyan">&lt; 70</span>      — Slow Ballad / Ambient / Doom</li>
            <li><span className="text-neon-cyan">70–89</span>    — Downtempo / Hip-hop / Reggae</li>
            <li><span className="text-neon-cyan">90–109</span>   — Mid-tempo Rock / Pop</li>
            <li><span className="text-neon-cyan">110–129</span>  — Upbeat Pop / Indie</li>
            <li><span className="text-neon-green">130–149</span>  — Punk Rock / Ska-punk / EDM</li>
            <li><span className="text-neon-warm">150–179</span>  — Hardcore / D-beat / Drum &amp; Bass</li>
            <li><span className="text-neon-burn">≥ 180</span>    — Blast Beats / Speed Metal / Gabber</li>
          </ul>
        </Section>
      </div>
    </div>
  );
}