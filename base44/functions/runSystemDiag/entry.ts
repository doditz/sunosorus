import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// On-demand full-system diagnostic. NO simulation: every check is a real call
// against the real layer (DB / secrets / external API / internal pipe).
// mode: 'quick' (no LLM round-trips) | 'full' (adds live LLM pings on both pipes — costs credits/tokens)

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === 'full' ? 'full' : 'quick';
    const scope = body.scope || 'all'; // 'all' | 'llm' (skip DB + audit for targeted LLM pipe testing)
    const startedAt = Date.now();

    const timed = async (name, layer, fn) => {
      const t0 = Date.now();
      try {
        const detail = await fn();
        return { name, layer, status: 'pass', latency_ms: Date.now() - t0, detail: detail || 'OK' };
      } catch (e) {
        return { name, layer, status: 'fail', latency_ms: Date.now() - t0, detail: e.message };
      }
    };

    // ---------- DB LAYER: real read against every entity ----------
    const entityNames = ['ChatSession', 'MemoryRule', 'KnowledgeBase', 'GenerationLog', 'SavedPrompt', 'StyleTemplate', 'PromptFeedback', 'OptimizationSuggestion'];
    const dbChecks = scope === 'llm' ? [] : await Promise.all(entityNames.map(en =>
      timed(`DB · ${en}`, 'db', async () => {
        const rows = await base44.entities[en].list('-created_date', 1);
        return `reachable · sample read ok (${Array.isArray(rows) ? rows.length : 0} row)`;
      })
    ));

    // ---------- BACKEND LAYER ----------
    const backendChecks = [];

    backendChecks.push(await timed('SECRET · DEEEPSEEK_API_KEY', 'backend', async () => {
      const key = Deno.env.get('DEEEPSEEK_API_KEY');
      if (!key) throw new Error('secret is NOT set');
      return `set · ${key.length} chars`;
    }));

    backendChecks.push(await timed('EXTERNAL API · DeepSeek /models', 'backend', async () => {
      const key = Deno.env.get('DEEEPSEEK_API_KEY');
      if (!key) throw new Error('cannot test — secret missing');
      const r = await fetch('https://api.deepseek.com/v1/models', {
        headers: { 'Authorization': `Bearer ${key}` }
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const j = await r.json();
      const ids = (j.data || []).map(m => m.id).join(', ');
      return `HTTP 200 · models: ${ids || 'none listed'}`;
    }));

    backendChecks.push(await timed('PIPE · getKnowledge injection', 'backend', async () => {
      const res = await base44.functions.invoke('getKnowledge');
      const kb = res.data?.knowledge || '';
      if (!kb) throw new Error('getKnowledge returned empty knowledge — Suno v5.5 KB will NOT be injected');
      return `knowledge loaded · ${kb.length} chars`;
    }));

    // ---------- FULL MODE: live LLM round-trips on both pipes ----------
    if (mode === 'full') {
      backendChecks.push(await timed('LLM ROUND-TRIP · internal pipe (InvokeLLM)', 'backend', async () => {
        const out = await base44.integrations.Core.InvokeLLM({
          prompt: 'Reply with exactly the single word: PONG'
        });
        const text = typeof out === 'string' ? out : JSON.stringify(out);
        if (!/PONG/i.test(text)) throw new Error(`unexpected reply: ${text.slice(0, 120)}`);
        return 'live response verified (PONG)';
      }));

      backendChecks.push(await timed('LLM ROUND-TRIP · external pipe (DeepSeek chat)', 'backend', async () => {
        const key = Deno.env.get('DEEEPSEEK_API_KEY');
        if (!key) throw new Error('cannot test — secret missing');
        const r = await fetch('https://api.deepseek.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
          body: JSON.stringify({
            model: 'deepseek-v4-flash',
            messages: [{ role: 'user', content: 'Reply with exactly the single word: PONG' }],
            max_tokens: 256
          })
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
        const j = await r.json();
        const msg = j.choices?.[0]?.message || {};
        const text = (msg.content || '') + ' ' + (msg.reasoning_content || '');
        if (!/PONG/i.test(text)) throw new Error(`unexpected reply: ${text.slice(0, 120) || '(empty)'}`);
        return `live response verified (PONG) · usage: ${JSON.stringify(j.usage || {})}`;
      }));
    }

    // ---------- AUDIT / OPTIMIZATION: findings derived from real data ----------
    const audit = [];
    if (scope !== 'llm') {
    try {
      const activeRules = await base44.entities.MemoryRule.filter({ active: true }, '-priority', 100);
      if (activeRules.length > 20) {
        audit.push({ severity: 'warn', finding: `${activeRules.length} active memory rules but only the top 20 (by priority) are injected — ${activeRules.length - 20} rules are silently ignored. Deactivate or merge low-priority rules.` });
      } else {
        audit.push({ severity: 'info', finding: `${activeRules.length}/20 active memory rule slots used — all rules are being injected.` });
      }
      const inactive = await base44.entities.MemoryRule.filter({ active: false }, '-updated_date', 100);
      if (inactive.length > 0) audit.push({ severity: 'info', finding: `${inactive.length} inactive memory rule(s) stored (not injected).` });
    } catch (e) {
      audit.push({ severity: 'error', finding: `Memory rule audit failed: ${e.message}` });
    }

    try {
      const sessions = await base44.entities.ChatSession.list('-updated_date', 50);
      const bloated = sessions.filter(s => Array.isArray(s.messages) && s.messages.length > 60);
      if (bloated.length > 0) {
        audit.push({ severity: 'warn', finding: `${bloated.length} chat session(s) exceed 60 messages (largest: ${Math.max(...bloated.map(s => s.messages.length))}). Long histories inflate token cost per request — consider starting fresh sessions.` });
      } else {
        audit.push({ severity: 'info', finding: `No context bloat detected across ${sessions.length} most recent session(s).` });
      }
    } catch (e) {
      audit.push({ severity: 'error', finding: `Session audit failed: ${e.message}` });
    }

    try {
      const kbRows = await base44.entities.KnowledgeBase.list('-created_date', 100);
      const keys = kbRows.map(r => r.key);
      const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
      if (dupes.length > 0) {
        audit.push({ severity: 'warn', finding: `Duplicate KnowledgeBase key(s) found: ${[...new Set(dupes)].join(', ')} — injection may pick a stale copy.` });
      } else {
        audit.push({ severity: 'info', finding: `KnowledgeBase clean: ${kbRows.length} record(s), no duplicate keys.` });
      }
    } catch (e) {
      audit.push({ severity: 'error', finding: `KnowledgeBase audit failed: ${e.message}` });
    }
    }

    // ---------- SUMMARY PAYLOAD ----------
    const checks = [...dbChecks, ...backendChecks];
    const failed = checks.filter(c => c.status === 'fail').length;
    const warnings = audit.filter(a => a.severity === 'warn').length;

    return Response.json({
      summary: {
        total_checks: checks.length,
        passed: checks.length - failed,
        failed,
        audit_warnings: warnings,
        overall: failed === 0 ? 'PASS' : 'FAIL'
      },
      generated_at: new Date().toISOString(),
      mode,
      duration_ms: Date.now() - startedAt,
      checks,
      audit
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});