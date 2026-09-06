import React from 'react';
import AutomationToggle from '@/components/haf/AutomationToggle';

const REPAIRS = [
  ['repair_knowledge_duplicates', 'Remove duplicate knowledge keys'],
  ['repair_persona_duplicates', 'Remove duplicate persona IDs'],
  ['repair_user_settings', 'Normalize invalid user settings']
];

export default function RepairSettings({ value, set }) {
  return <div className="space-y-2">{REPAIRS.map(([key, label]) => <AutomationToggle key={key} label={label} checked={value[key]} onChange={checked => set({ [key]: checked })} />)}<label className="block text-[10px] text-neon-muted font-mono">HISTORY RETENTION<input type="number" min="1" max="100" value={value.retention_count} onChange={e => set({ retention_count: Number(e.target.value) })} className="mt-1 w-full h-8 bg-neon-bg border border-neon-cyan/30 px-2 text-neon-text" /></label></div>;
}