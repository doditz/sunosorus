export const DEFAULT_AUTOMATION_SETTINGS = {
  enabled: true, threshold: 4, window_hours: 24, retrigger_interval: 4, auto_mode: 'quick',
  check_database: true, check_secret: true, check_deepseek_api: true, check_knowledge_pipe: true,
  check_internal_llm: true, check_external_llm: true, repair_knowledge_duplicates: true,
  repair_persona_duplicates: true, repair_user_settings: true, retention_count: 25, notify_admins: true
};

const bounded = (value, fallback, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : fallback));

export function normalizeAutomationSettings(value = {}) {
  const merged = { ...DEFAULT_AUTOMATION_SETTINGS, ...value };
  return {
    ...merged,
    threshold: bounded(merged.threshold, 4, 2, 100),
    window_hours: bounded(merged.window_hours, 24, 1, 720),
    retrigger_interval: bounded(merged.retrigger_interval, 4, 1, 100),
    retention_count: bounded(merged.retention_count, 25, 1, 100),
    auto_mode: merged.auto_mode === 'full' ? 'full' : 'quick'
  };
}

export async function getAutomationSettings(base44) {
  const rows = await base44.asServiceRole.entities.AutomationSettings.list('-updated_date', 1);
  return normalizeAutomationSettings(rows[0] || {});
}