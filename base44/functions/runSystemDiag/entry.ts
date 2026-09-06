import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { persistDiagnosticRun, runDiagnostics } from '../../shared/diagnostics.ts';
import { getAutomationSettings } from '../../shared/automationSettings.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Administrator required' }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const config = await getAutomationSettings(base44);
    const report = await runDiagnostics(base44, { mode: body.mode, trigger: 'manual', applyRepairs: true, config });
    const saved = await persistDiagnosticRun(base44, report, config.retention_count);
    for (const check of report.checks.filter(item => item.status === 'fail')) {
      await base44.functions.invoke('reportOperationalError', { source: 'diagnostic', operation: check.name, message: check.detail });
    }
    return Response.json(saved);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}