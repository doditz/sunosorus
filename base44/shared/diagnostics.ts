import { secrets } from 'base44:runtime';
import { applySafeRepairs } from './diagnosticRepairs.ts';

const ENTITY_NAMES = ['ChatSession', 'MemoryRule', 'KnowledgeBase', 'GenerationLog', 'SavedPrompt', 'StyleTemplate', 'PromptFeedback', 'OptimizationSuggestion', 'Persona', 'PersonaActivation', 'UserSettings', 'DiagnosticRun', 'OperationalError', 'AutomationSettings', 'AdminNotification'];

export function normalizeOperationalError(source, operation, message) {
  const clean = String(message || 'Unknown error').toLowerCase()
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '<id>')
    .replace(/\b\d{3,}\b/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
  return `${source}:${operation || 'unknown'}:${clean}`;
}

async function timed(name, layer, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    return { name, layer, status: 'pass', latency_ms: Date.now() - started, detail: detail || 'OK' };
  } catch (error) {
    return { name, layer, status: 'fail', latency_ms: Date.now() - started, detail: error.message };
  }
}

export async function runDiagnostics(base44, options = {}) {
  const startedAt = Date.now();
  const mode = options.mode === 'full' ? 'full' : 'quick';
  const trigger = options.trigger === 'recurrent_error' ? 'recurrent_error' : 'manual';
  const config = options.config || {};
  const db = base44.asServiceRole.entities;
  const checks = [];
  if (config.check_database !== false) {
    checks.push(...await Promise.all(ENTITY_NAMES.map(name => timed(`DB · ${name}`, 'db', async () => {
      const rows = await db[name].list('-created_date', 1);
      return `reachable · sample read ok (${rows.length} row)`;
    }))));
  }

  let availableModels = [];
  if (config.check_secret !== false) checks.push(await timed('SECRET · DEEEPSEEK_API_KEY', 'backend', async () => {
    if (!secrets.get('DEEEPSEEK_API_KEY')) throw new Error('secret is NOT set');
    return 'set';
  }));
  if (config.check_deepseek_api !== false) checks.push(await timed('EXTERNAL API · DeepSeek /models', 'backend', async () => {
    const key = secrets.get('DEEEPSEEK_API_KEY');
    if (!key) throw new Error('cannot test — secret missing');
    const response = await fetch('https://api.deepseek.com/v1/models', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
    const data = await response.json();
    availableModels = (data.data || []).map(model => model.id);
    return `HTTP 200 · models: ${availableModels.join(', ') || 'none listed'}`;
  }));
  if (config.check_knowledge_pipe !== false) checks.push(await timed('PIPE · getKnowledge injection', 'backend', async () => {
    const response = await base44.functions.invoke('getKnowledge');
    const knowledge = response.data?.knowledge || '';
    if (!knowledge) throw new Error('getKnowledge returned empty knowledge');
    return `knowledge loaded · ${knowledge.length} chars`;
  }));

  if (mode === 'full' && config.check_internal_llm !== false) checks.push(await timed('LLM ROUND-TRIP · internal pipe', 'backend', async () => {
    const output = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt: 'Reply with exactly the single word: PONG' });
    const text = typeof output === 'string' ? output : JSON.stringify(output);
    if (!/PONG/i.test(text)) throw new Error(`unexpected reply: ${text.slice(0, 120)}`);
    return 'live response verified (PONG)';
  }));
  if (mode === 'full' && config.check_external_llm !== false) checks.push(await timed('LLM ROUND-TRIP · external pipe', 'backend', async () => {
    const key = secrets.get('DEEEPSEEK_API_KEY');
    if (!key) throw new Error('cannot test — secret missing');
    const model = availableModels[0] || 'deepseek-flash';
    const response = await fetch('https://api.deepseek.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with exactly the single word: PONG' }], max_tokens: 64 }), signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || '';
    if (!/PONG/i.test(text)) throw new Error(`unexpected reply: ${text.slice(0, 120) || '(empty)'}`);
    return `live response verified (${model})`;
  }));

  const audit = [];
  const activeRules = await db.MemoryRule.filter({ active: true }, '-priority', 100);
  audit.push(activeRules.length > 20 ? { severity: 'warn', finding: `${activeRules.length} active memory rules; only the top 20 are injected.` } : { severity: 'info', finding: `${activeRules.length}/20 active memory rule slots used.` });
  const sessions = await db.ChatSession.list('-updated_date', 50);
  const bloated = sessions.filter(session => Array.isArray(session.messages) && session.messages.length > 60);
  audit.push(bloated.length ? { severity: 'warn', finding: `${bloated.length} chat session(s) exceed 60 messages and inflate request cost.` } : { severity: 'info', finding: `No context bloat detected across ${sessions.length} recent session(s).` });
  const repairs = options.applyRepairs === false ? [] : await applySafeRepairs(base44, config);
  const failed = checks.filter(check => check.status === 'fail').length;
  const summary = { total_checks: checks.length, passed: checks.length - failed, failed, audit_warnings: audit.filter(item => item.severity === 'warn').length, repair_count: repairs.filter(item => item.status === 'repaired').reduce((sum, item) => sum + item.changes, 0), overall: failed === 0 ? 'PASS' : 'FAIL' };
  return { summary, generated_at: new Date().toISOString(), trigger, mode, duration_ms: Date.now() - startedAt, checks, audit, repairs, config_snapshot: config };
}

export async function persistDiagnosticRun(base44, report, retentionCount = 25) {
  const db = base44.asServiceRole.entities;
  const record = await db.DiagnosticRun.create({
    trigger: report.trigger, mode: report.mode, overall: report.summary.overall,
    generated_at: report.generated_at, duration_ms: report.duration_ms, summary: report.summary,
    checks: report.checks, audit: report.audit, repairs: report.repairs, config_snapshot: report.config_snapshot
  });
  const keep = Math.min(100, Math.max(1, Number(retentionCount) || 25));
  const history = await db.DiagnosticRun.list('-created_date', 100);
  const expiredIds = history.slice(keep).map(item => item.id);
  if (expiredIds.length) await db.DiagnosticRun.deleteMany({ id: { $in: expiredIds } });
  return { ...report, id: record.id };
}