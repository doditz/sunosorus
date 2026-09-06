import React from 'react';
import { formatTimestamp } from '@/lib/time-format';

export default function CouncilRotationPanel({ state, loading }) {
  const swaps = state?.rotation_log || [];
  return (
    <section aria-label="Council rotation" className="border-b border-border bg-card px-4 py-3 text-xs text-foreground">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
        <strong className="text-accent">HAF COUNCIL · DODITZ.AI LOCKED</strong>
        <span>{state ? `${state.round_index || 0} completed rounds` : 'Ready for the first round'}</span>
        <span>Rotate after 3 completed replies</span>
        {loading && <span role="status">Council working…</span>}
      </div>
      <p className="mt-1">{state?.context_profile?.summary || 'Context matching begins when you send a Round Table message.'}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(state?.lineup || []).map(id => <span key={id} className="rounded border border-border px-2 py-1">{id === 'DODITZ_AI' ? 'DODITZ.AI · moderator' : `${id} · ${state.seat_tenure?.[id] || 0}/3 rounds`}</span>)}
      </div>
      {state?.rotation_blocked && <p role="status" className="mt-2">{state.rotation_blocked}</p>}
      {swaps.length > 0 && <details className="mt-2">
        <summary className="cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Recorded swaps ({swaps.length}) · semantic fit is an AI estimate</summary>
        <ol className="max-h-48 space-y-2 overflow-y-auto pt-2">
          {[...swaps].reverse().map((s,i) => <li key={`${s.at}-${s.out}-${s.in}-${i}`} className="border-l border-border pl-3">
            <div>[{formatTimestamp(s.timestamp)}] After round {s.at}: {s.out} → {s.in} · {s.reason}</div>
            <p>{s.rationale}</p>
            {s.evidence && <p className="italic">Latest user direction: “{s.evidence}”</p>}
          </li>)}
        </ol>
      </details>}
    </section>
  );
}