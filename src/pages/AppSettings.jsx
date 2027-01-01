import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Settings, Loader2, Check, Sliders, Users } from 'lucide-react';
import SettingsSection from '@/components/haf/SettingsSection';
import DefaultsForm from '@/components/haf/DefaultsForm';
import PersonaRosterConfig from '@/components/haf/PersonaRosterConfig';
import { loadSettings, saveSettingsPatch } from '@/lib/user-settings';
import { useAuth } from '@/lib/AuthContext';

export default function AppSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [personas, setPersonas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    Promise.all([
      loadSettings().catch(() => null),
      base44.entities.Persona.list('-priority', 100).catch(() => [])
    ]).then(([s, p]) => {
      setSettings(s);
      setPersonas(p);
      setLoading(false);
    });
  }, []);

  const save = async (patch) => {
    const next = await saveSettingsPatch(patch);
    setSettings(next);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  };

  const togglePersona = async (p) => {
    await base44.entities.Persona.update(p.id, { active: !p.active });
    setPersonas(list => list.map(x => x.id === p.id ? { ...x, active: !p.active } : x));
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
        <Settings className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ SETTINGS &amp; CONFIG</span>
        <span className="text-[9px] font-mono text-neon-muted">— saved per user, applied to every new session until changed</span>
        {savedFlash && (
          <span className="ml-auto flex items-center gap-1 text-[10px] font-mono text-neon-green neon-glow-green">
            <Check className="w-3 h-3" /> SAVED
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4 scan-lines max-w-3xl">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> LOADING CONFIG…
          </div>
        ) : (
          <>
            <SettingsSection title="⬢ CHAT & DEBATE DEFAULTS" icon={Sliders}>
              <DefaultsForm settings={settings} personas={personas} onSave={save} />
            </SettingsSection>
            {user?.role === 'admin' && (
              <SettingsSection title="⬢ PERSONA ROSTER (ADMIN)" icon={Users} defaultOpen={false}>
                <PersonaRosterConfig personas={personas} onToggle={togglePersona} />
              </SettingsSection>
            )}
          </>
        )}
      </div>
    </div>
  );
}