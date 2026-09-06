import React from 'react';
import AutomationToggle from '@/components/haf/AutomationToggle';

const Field = ({ label, value, min, max, onChange }) => <label className="text-[10px] text-neon-muted font-mono">{label}<input type="number" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} className="mt-1 w-full h-8 bg-neon-bg border border-neon-cyan/30 px-2 text-neon-text" /></label>;

export default function AutomationTriggerSettings({ value, set }) {
  return (
    <div className="space-y-2">
      <AutomationToggle label="Automation enabled" checked={value.enabled} onChange={enabled => set({ enabled })} detail="Allow recurrent errors to launch diagnostics." />
      <div className="grid grid-cols-3 gap-2">
        <Field label="ERROR THRESHOLD" value={value.threshold} min={2} max={100} onChange={threshold => set({ threshold })} />
        <Field label="WINDOW HOURS" value={value.window_hours} min={1} max={720} onChange={window_hours => set({ window_hours })} />
        <Field label="RETRIGGER EVERY" value={value.retrigger_interval} min={1} max={100} onChange={retrigger_interval => set({ retrigger_interval })} />
      </div>
      <label className="block text-[10px] text-neon-muted font-mono">AUTOMATIC MODE<select value={value.auto_mode} onChange={e => set({ auto_mode: e.target.value })} className="mt-1 w-full h-8 bg-neon-bg border border-neon-cyan/30 px-2 text-neon-text"><option value="quick">QUICK</option><option value="full">FULL · USES CREDITS</option></select></label>
      <AutomationToggle label="Notify admins in app" checked={value.notify_admins} onChange={notify_admins => set({ notify_admins })} />
    </div>
  );
}