import React from 'react';

export default function DiagnosticHistoryFilters({ filters, setFilters }) {
  const set = update => setFilters(current => ({ ...current, ...update }));
  return <div className="grid grid-cols-3 gap-2 mb-2">{[['overall','ALL RESULTS',['ALL','PASS','FAIL']],['trigger','ALL TRIGGERS',['ALL','manual','recurrent_error']],['mode','ALL MODES',['ALL','quick','full']]].map(([key,label,options]) => <select key={key} aria-label={label} value={filters[key]} onChange={e => set({ [key]: e.target.value })} className="h-8 bg-neon-bg border border-neon-cyan/30 px-2 text-[10px] text-neon-text font-mono">{options.map(option => <option key={option} value={option}>{option.replace('_',' ').toUpperCase()}</option>)}</select>)}</div>;
}