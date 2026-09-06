import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { normalizeOperationalError, persistDiagnosticRun, runDiagnostics } from '../../shared/diagnostics.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    const source = ['frontend', 'operation', 'diagnostic'].includes(body.source) ? body.source : 'operation';
    const operation = String(body.operation || 'unknown').slice(0, 120);
    const message = String(body.message || 'Unknown error').slice(0, 500);
    const fingerprint = normalizeOperationalError(source, operation, message);
    const created = await base44.asServiceRole.entities.OperationalError.create({ fingerprint, source, operation, message, triggered_diagnostic: false });
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const matches = await base44.asServiceRole.entities.OperationalError.filter({ fingerprint, created_date: { $gte: since } }, '-created_date', 100);
    const shouldTrigger = matches.length >= 4 && matches.length % 4 === 0;
    let diagnosticRunId = null;
    if (shouldTrigger) {
      const report = await runDiagnostics(base44, { mode: 'quick', trigger: 'recurrent_error', applyRepairs: true });
      const saved = await persistDiagnosticRun(base44, report);
      diagnosticRunId = saved.id;
      await base44.asServiceRole.entities.OperationalError.update(created.id, { triggered_diagnostic: true });
    }
    return Response.json({ recorded: true, occurrences_24h: matches.length, diagnostic_triggered: shouldTrigger, diagnostic_run_id: diagnosticRunId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}