import React from 'react';
import { BookOpen, Zap, Users } from 'lucide-react';

function Section({ title, children }) {
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
      <h3 className="text-white font-bold mb-3">{title}</h3>
      <div className="text-sm text-zinc-300 space-y-2">{children}</div>
    </section>
  );
}

export default function ReferenceGuide() {
  return (
    <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <BookOpen className="w-6 h-6 text-orange-400" />
          <h1 className="text-2xl font-bold text-white">Reference Guide</h1>
        </div>
        <p className="text-zinc-400 text-sm">Rulesets and cheat-sheets for the Suno H.A.F. Compositor v5.5.</p>

        <Section title="Suno v5.5 Hard Constraints">
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Style prompt:</strong> ≤ 1000 chars, comma-separated descriptors, no full sentences.</li>
            <li><strong>Lyrics:</strong> use <code className="bg-zinc-950 px-1 rounded">[Section]</code> tags — e.g. <code className="bg-zinc-950 px-1 rounded">[Verse]</code>, <code className="bg-zinc-950 px-1 rounded">[Chorus]</code>, <code className="bg-zinc-950 px-1 rounded">[Bridge]</code>, <code className="bg-zinc-950 px-1 rounded">[Breakdown]</code>.</li>
            <li>No artist names. No copyrighted references. No URLs.</li>
          </ul>
        </Section>

        <Section title={<span className="flex items-center gap-2"><Users className="w-4 h-4 text-orange-400" /> NEURONAS µSMAS — The 4 Personas</span>}>
          <ul className="space-y-1.5">
            <li><strong className="text-orange-300">DODITZ.AI</strong> — Orchestrator. Synthesizes the final output.</li>
            <li><strong className="text-orange-300">LE BÂTISSEUR</strong> — Locks the math: BPM, time signature, structure.</li>
            <li><strong className="text-orange-300">LA LANGUE</strong> — Drafts linguistics: syllable count, rhyme, phonetics.</li>
            <li><strong className="text-orange-300">LA FRÉQUENCE</strong> — Corrects physics: frequency balance, instrument swaps.</li>
          </ul>
          <p className="text-zinc-400 text-xs mt-2">Anti-drag-racing sequence: Bâtisseur → Langue → Fréquence → DODITZ synthesizes.</p>
        </Section>

        <Section title={<span className="flex items-center gap-2"><Zap className="w-4 h-4 text-orange-400" /> Swap Logic Engine</span>}>
          <p>The engine auto-substitutes commercial instruments with esoteric ones based on genre:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Punk / Ska / Hardcore + trombone → <strong>sousaphone / serpent baroque</strong></li>
            <li>Metal + acoustic guitar → <strong>8-string baritone</strong></li>
            <li>Always prefer specific over generic (e.g. "Telecaster" over "electric guitar")</li>
          </ul>
        </Section>

        <Section title="Québécois Identity Toggle">
          <p>When enabled, lyrics are forced into authentic Joual:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Phonetic spelling: <em>pis</em> (not <em>puis</em>), <em>tsé</em> (not <em>tu sais</em>), <em>chu</em> (not <em>je suis</em>).</li>
            <li>Earned Sacres only, contextual: <em>tabarnak, câlisse, ostie, criss</em>.</li>
            <li>Register: street-level, working-class, poetic grit.</li>
          </ul>
        </Section>

        <Section title="BPM Range Descriptors">
          <ul className="list-disc list-inside space-y-1 font-mono text-xs">
            <li>&lt; 70 — Slow Ballad / Ambient / Doom</li>
            <li>70–89 — Downtempo / Hip-hop / Reggae</li>
            <li>90–109 — Mid-tempo Rock / Pop</li>
            <li>110–129 — Upbeat Pop / Indie</li>
            <li>130–149 — Punk Rock / Ska-punk / EDM</li>
            <li>150–179 — Hardcore / D-beat / Drum & Bass</li>
            <li>≥ 180 — Blast Beats / Speed Metal / Gabber</li>
          </ul>
        </Section>
      </div>
    </div>
  );
}