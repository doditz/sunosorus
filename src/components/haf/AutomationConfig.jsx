import React, { useEffect, useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import AutomationTriggerSettings from '@/components/haf/AutomationTriggerSettings';
import DiagnosticCheckSettings from '@/components/haf/DiagnosticCheckSettings';
import RepairSettings from '@/components/haf/RepairSettings';

const DEFAULTS = { enabled:true, threshold:4, window_hours:24, retrigger_interval:4, auto_mode:'quick', check_database:true, check_secret:true, check_deepseek_api:true, check_knowledge_pipe:true, check_internal_llm:true, check_external_llm:true, repair_knowledge_duplicates:true, repair_persona_duplicates:true, repair_user_settings:true, retention_count:25, notify_admins:true };

export default function AutomationConfig({ onSaved }) {
  const [record, setRecord] = useState(null), [value, setValue] = useState(DEFAULTS), [saving, setSaving] = useState(false), [status, setStatus] = useState('');
  useEffect(() => { base44.entities.AutomationSettings.list('-updated_date', 1).then(rows => { if (rows[0]) { setRecord(rows[0]); setValue({ ...DEFAULTS, ...rows[0] }); } }); }, []);
  const patch = update => setValue(current => ({ ...current, ...update }));
  const save = async () => {
    setSaving(true); setStatus('');
    try {
      const payload = Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, value[key]]));
      const saved = record ? await base44.entities.AutomationSettings.update(record.id, payload) : await base44.entities.AutomationSettings.create(payload);
      const runs = await base44.entities.DiagnosticRun.list('-created_date', 100);
      const expired = runs.slice(Math.min(100, Math.max(1, payload.retention_count))).map(run => run.id);
      if (expired.length) await base44.entities.DiagnosticRun.deleteMany({ id: { $in: expired } });
      setRecord(saved); setStatus('SAVED'); onSaved?.(payload);
    } catch (error) { setStatus(error.message || 'SAVE FAILED'); }
    setSaving(false);
  };
  return <section className="border border-neon-cyan/30 bg-neon-surface/30 p-4 rounded-sm space-y-4"><div className="flex items-center"><h2 className="text-[11px] text-neon-cyan font-mono tracking-widest">◈ AUTOMATION CONTROL</h2><span className="ml-auto text-[10px] text-neon-green font-mono">{status}</span></div><div className="grid lg:grid-cols-3 gap-4"><AutomationTriggerSettings value={value} set={patch} /><DiagnosticCheckSettings value={value} set={patch} /><RepairSettings value={value} set={patch} /></div><Button onClick={save} disabled={saving} className="h-8 border border-neon-green bg-neon-green/10 text-neon-green hover:bg-neon-green/20">{saving ? <Loader2 className="animate-spin" /> : <Save />}SAVE AUTOMATION SETTINGS</Button></section>;
}