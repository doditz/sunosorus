import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { normalizeOperationalError, persistDiagnosticRun, runDiagnostics } from '../../shared/diagnostics.ts';
import { getAutomationSettings } from '../../shared/automationSettings.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Diagnostics, service-role repairs and admin notifications are admin-only.
    if (user.role !== 'admin') return Response.json({ error: 'Administrator required' }, { status: 403 });
    const body = await req.json();
    const source = ['frontend', 'operation', 'diagnostic'].includes(body.source) ? body.source : 'operation';
    const operation = String(body.operation || 'unknown').slice(0, 120);
    const message = String(body.message || 'Unknown error').slice(0, 500);
    const fingerprint = normalizeOperationalError(source, operation, message);
    const config = await getAutomationSettings(base44);
    const created = await base44.asServiceRole.entities.OperationalError.create({ fingerprint, source, operation, message, triggered_diagnostic: false });
    const since = new Date(Date.now() - config.window_hours * 60 * 60 * 1000).toISOString();
    const matches = await base44.asServiceRole.entities.OperationalError.filter({ fingerprint, created_date: { $gte: since } }, '-created_date', 100);
    const overThreshold = matches.length - config.threshold;
    const shouldTrigger = config.enabled && overThreshold >= 0 && overThreshold % config.retrigger_interval === 0;
    let diagnosticRunId = null;
    if (shouldTrigger) {
      const report = await runDiagnostics(base44, { mode: config.auto_mode, trigger: 'recurrent_error', applyRepairs: true, config });
      const saved = await persistDiagnosticRun(base44, report, config.retention_count);
      diagnosticRunId = saved.id;
      await base44.asServiceRole.entities.OperationalError.update(created.id, { triggered_diagnostic: true });
      if (config.notify_admins) {
        const admins = await base44.asServiceRole.entities.User.filter({ role: 'admin' }, '-created_date', 100);
        if (admins.length) await base44.asServiceRole.entities.AdminNotification.bulkCreate(admins.map(admin => ({
          recipient_user_id: admin.id, title: 'AUTOMATIC DIAGNOSTIC STARTED',
          message: `${matches.length} matching errors triggered a ${config.auto_mode.toUpperCase()} diagnostic: ${operation}`,
          type: 'automation_triggered', diagnostic_run_id: saved.id, fingerprint, read: false, occurred_at: report.generated_at
        })));
      }
    }
    return Response.json({ recorded: true, occurrences_in_window: matches.length, diagnostic_triggered: shouldTrigger, diagnostic_run_id: diagnosticRunId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}