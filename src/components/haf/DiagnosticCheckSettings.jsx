import React from 'react';
import AutomationToggle from '@/components/haf/AutomationToggle';

const CHECKS = [
  ['check_database', 'Database entities'], ['check_secret', 'DeepSeek secret'],
  ['check_deepseek_api', 'DeepSeek API'], ['check_knowledge_pipe', 'Knowledge pipe'],
  ['check_internal_llm', 'Internal LLM round-trip'], ['check_external_llm', 'External LLM round-trip']
];

export default function DiagnosticCheckSettings({ value, set }) {
  return <div className="grid grid-cols-2 gap-2">{CHECKS.map(([key, label]) => <AutomationToggle key={key} label={label} checked={value[key]} onChange={checked => set({ [key]: checked })} detail={key.includes('llm') ? 'Runs only in FULL mode.' : undefined} />)}</div>;
}