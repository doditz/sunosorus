import React from 'react';
import CopyBox from './CopyBox';
import TelemetryCard from './TelemetryCard';
import { formatTimestamp } from '@/lib/time-format';

const TEL_RE = /\[\[HAF_TELEMETRY\]\][\s\S]*?\[\[\/HAF_TELEMETRY\]\]/;

/**
 * Parses an assistant message and renders:
 *  - prose text as-is (whitespace preserved)
 *  - ```fenced blocks``` as real copy-paste CopyBox components
 *  - <<<SUNO:style>>>...<<<END>>> and <<<SUNO:lyrics>>>...<<<END>>> as labeled CopyBoxes
 */
function parseBlocks(text = '') {
  const parts = [];
  let i = 0;

  // Regex that captures Suno-tagged, fenced blocks, and <think> reasoning blocks.
  const re = /<<<SUNO:(style|lyrics)>>>([\s\S]*?)<<<END>>>|```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```|<think>([\s\S]*?)(?:<\/think>|$)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > i) {
      parts.push({ type: 'text', content: text.slice(i, m.index) });
    }
    if (m[1]) {
      // SUNO-tagged block
      const kind = m[1].toLowerCase();
      parts.push({
        type: 'box',
        kind,
        label: kind === 'style' ? 'STYLE PROMPT · SUNO' : 'LYRICS · SUNO',
        tone: kind === 'style' ? 'green' : 'cyan',
        content: m[2].trim(),
      });
    } else if (m[5] !== undefined) {
      // Think block
      parts.push({ type: 'think', content: m[5].trim() });
    } else {
      // Generic fenced block
      const lang = (m[3] || '').toLowerCase();
      const body = m[4];
      let label = lang ? lang.toUpperCase() : 'CODE';
      let tone = 'cyan';
      if (/style/.test(lang)) { label = 'STYLE PROMPT'; tone = 'green'; }
      else if (/lyric/.test(lang)) { label = 'LYRICS'; tone = 'cyan'; }
      parts.push({ type: 'box', label, tone, content: body.replace(/\n$/, '') });
    }
    i = re.lastIndex;
  }
  if (i < text.length) parts.push({ type: 'text', content: text.slice(i) });
  if (parts.length === 0) parts.push({ type: 'text', content: text });
  return parts;
}

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const ts = formatTimestamp(message.timestamp);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-sm px-4 py-2.5 text-sm font-mono whitespace-pre-wrap border bg-neon-warm/10 border-neon-warm/60 text-neon-warm">
          {ts && <div className="text-[9px] text-neon-warm/60 mb-1 tracking-widest">[{ts}]</div>}
          {message.content}
        </div>
      </div>
    );
  }

  const raw = message.content || '';
  const telMatch = raw.match(TEL_RE);
  const parts = parseBlocks(telMatch ? raw.replace(TEL_RE, '').trim() : raw);

  return (
    <div className="flex justify-start">
      <div className="max-w-[85%] min-w-0 overflow-hidden rounded-sm px-4 py-2.5 text-sm font-mono border bg-neon-surface/60 border-neon-cyan/40 text-neon-text">
        <div className="text-[9px] text-neon-cyan mb-1 tracking-widest">▶ NEURONAS{ts ? ` · [${ts}]` : ''}</div>
        {parts.map((p, i) => {
          if (p.type === 'text') {
            return <div key={i} className="whitespace-pre-wrap break-words">{p.content}</div>;
          }
          if (p.type === 'think') {
            return (
              <div key={i} className="my-3 pl-3 border-l border-neon-muted/40 text-neon-muted italic text-xs whitespace-pre-wrap break-words">
                <div className="text-[9px] uppercase tracking-widest mb-1 text-neon-muted/70">▶ DeepSeek Reasoning</div>
                {p.content}
              </div>
            );
          }
          return <CopyBox key={i} label={p.label} tone={p.tone} content={p.content} />;
        })}
        {telMatch && <TelemetryCard raw={telMatch[0]} />}
      </div>
    </div>
  );
}