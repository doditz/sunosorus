import React, { useRef, useState } from 'react';
import { MODELS } from '@/lib/haf-data';
import TempSlider from './TempSlider';
import PersonaSelector from './PersonaSelector';
import { TIMEZONES } from '@/lib/time-format';

const Toggle = ({ label, desc, value, onChange }) => (
  <button
    onClick={() => onChange(!value)}
    className={`w-full flex items-center justify-between px-3 py-2 rounded-sm border text-left transition-colors ${
      value ? 'border-neon-green/60 bg-neon-green/10' : 'border-neon-muted/40 bg-neon-bg'
    }`}
  >
    <span>
      <span className={`block text-[11px] font-mono ${value ? 'text-neon-green' : 'text-neon-muted'}`}>{label}</span>
      <span className="block text-[9px] font-mono text-neon-muted">{desc}</span>
    </span>
    <span className={`text-[10px] font-mono ${value ? 'text-neon-green' : 'text-neon-muted'}`}>{value ? 'ON' : 'OFF'}</span>
  </button>
);

export default function DefaultsForm({ settings, personas, onSave }) {
  const s = settings || {};
  const [temp, setTemp] = useState(typeof s.default_temperature === 'number' ? s.default_temperature : 0.62);
  const tempTimer = useRef(null);

  return (
    <div className="space-y-3">
      <div>
        <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider mb-1">Default model</div>
        <select
          value={s.default_model || 'gemini_3_1_pro'}
          onChange={e => onSave({ default_model: e.target.value })}
          className="w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-2 py-1.5 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
        >
          {MODELS.map(m => <option key={m.id} value={m.id} className="bg-neon-bg">{m.label}</option>)}
        </select>
      </div>

      <div>
        <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider mb-1">Timestamp timezone</div>
        <select
          value={s.timezone || 'America/Toronto'}
          onChange={e => onSave({ timezone: e.target.value })}
          className="w-full bg-neon-bg border border-neon-cyan/30 rounded-sm px-2 py-1.5 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
        >
          {TIMEZONES.map(t => <option key={t.id} value={t.id} className="bg-neon-bg">{t.label}</option>)}
        </select>
      </div>

      <Toggle label="µSMAS DEBATE" desc="Band council debate mode on by default in new sessions" value={s.default_smas ?? true} onChange={v => onSave({ default_smas: v })} />
      <Toggle label="ROUND TABLE" desc="Continuous cooperative debate across messages by default" value={s.default_stay_in_debate ?? false} onChange={v => onSave({ default_stay_in_debate: v })} />
      <Toggle label="SPARSE MEMORY" desc="Apply learned hard rules by default" value={s.default_memory_enabled ?? true} onChange={v => onSave({ default_memory_enabled: v })} />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider">Default temperature · limit 0.00–1.50 (DeepSeek pipeline)</div>
        <TempSlider
          value={temp}
          onChange={v => {
            setTemp(v);
            if (tempTimer.current) clearTimeout(tempTimer.current);
            tempTimer.current = setTimeout(() => onSave({ default_temperature: v }), 500);
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-[10px] font-mono text-neon-muted uppercase tracking-wider">Default council lineup · empty = AUTO selection</div>
        <PersonaSelector
          personas={personas.filter(p => p.active)}
          selected={Array.isArray(s.default_personas) ? s.default_personas : []}
          onChange={v => onSave({ default_personas: v })}
        />
      </div>
    </div>
  );
}