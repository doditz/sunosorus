import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Activity, Loader2, Zap, AlertTriangle, Info, XCircle } from 'lucide-react';
import DiagCheckRow from '@/components/haf/DiagCheckRow';
import DiagnosticHistory from '@/components/haf/DiagnosticHistory';
import AutomationConfig from '@/components/haf/AutomationConfig';
import AdminNotificationPanel from '@/components/haf/AdminNotificationPanel';
import { reportOperationalError } from '@/lib/report-operational-error';

const SEVERITY_STYLE = {
  warn: { icon: AlertTriangle, cls: 'border-neon-warm/60 text-neon-warm' },
  info: { icon: Info, cls: 'border-neon-cyan/40 text-neon-cyan' },
  error: { icon: XCircle, cls: 'border-neon-danger text-red-400' }
};

export default function SystemDiag() {
  const [running, setRunning] = useState(null); // 'quick' | 'full' | null
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [focusRunId, setFocusRunId] = useState(null);

  const run = async (mode) => {
    setRunning(mode);
    setError(null);
    setReport(null);
    try {
      const res = await base44.functions.invoke('runSystemDiag', { mode });
      setReport(res.data);
      setHistoryRefresh(value => value + 1);
    } catch (e) {
      reportOperationalError('operation', `runSystemDiag:${mode}`, e);
      setError(e.response?.data?.error || e.message);
    }
    setRunning(null);
  };

  const dbChecks = report?.checks?.filter(c => c.layer === 'db') || [];
  const backendChecks = report?.checks?.filter(c => c.layer === 'backend') || [];
  const overallPass = report?.summary?.overall === 'PASS';

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40 flex-wrap">
        <Activity className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ SYSTEM DIAG · ON-DEMAND</span>
        <div className="ml-auto flex items-center gap-2">
          <Button
            onClick={() => run('quick')}
            disabled={!!running}
            className="bg-neon-cyan/10 hover:bg-neon-cyan/20 text-neon-cyan border border-neon-cyan h-8 px-3 text-[11px] font-mono tracking-wider"
          >
            {running === 'quick' ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Activity className="w-3.5 h-3.5 mr-1.5" />}
            RUN QUICK DIAG
          </Button>
          <Button
            onClick={() => run('full')}
            disabled={!!running}
            title="Adds live LLM round-trips on both pipes — uses credits/tokens"
            className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-8 px-3 text-[11px] font-mono tracking-wider"
          >
            {running === 'full' ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Zap className="w-3.5 h-3.5 mr-1.5" />}
            RUN FULL DIAG
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 scan-lines">
        <div className="max-w-5xl space-y-6">
          <AutomationConfig onSaved={() => setHistoryRefresh(value => value + 1)} />
          <AdminNotificationPanel refreshKey={historyRefresh} onRun={setFocusRunId} />
          {!report && !running && !error && (
            <div className="text-center py-20">
              <div className="text-6xl mb-4 neon-glow-cyan">⬢</div>
              <div className="text-neon-text text-sm font-mono tracking-wider">SYSTEM DIAGNOSTIC IDLE</div>
              <div className="text-neon-muted text-[11px] font-mono mt-3 tracking-wider max-w-lg mx-auto leading-relaxed">
                QUICK = real reads on every DB entity, secret presence, live DeepSeek API check, knowledge-pipe verification, and deterministic repairs.<br />
                FULL = quick + live LLM round-trips on the internal and external pipes (uses credits). Four matching errors in 24 hours trigger QUICK automatically.
              </div>
            </div>
          )}

          {running && (
            <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs gap-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              ▶ RUNNING {running.toUpperCase()} DIAG — LIVE CHECKS IN PROGRESS…
            </div>
          )}

          {error && (
            <div className="border border-neon-danger bg-neon-danger/10 rounded-sm p-4 font-mono text-xs text-red-400">
              ✗ DIAG EXECUTION FAILED: {error}
            </div>
          )}

          {report && (
            <>
              {/* Summary payload */}
              <div className={`border rounded-sm p-4 font-mono ${overallPass ? 'neon-border-green' : 'border-neon-danger bg-neon-danger/10'}`}>
                <div className={`text-lg font-bold tracking-[0.2em] ${overallPass ? 'text-neon-green neon-glow-green' : 'text-red-400'}`}>
                  {overallPass ? '◉ SYSTEM PASS' : '✗ SYSTEM FAIL'}
                </div>
                <div className="text-[11px] text-neon-muted mt-2 space-x-3">
                  <span>{report.summary.passed}/{report.summary.total_checks} CHECKS PASSED</span>
                  <span>· {report.summary.audit_warnings} AUDIT WARNING(S)</span>
                  <span>· {report.summary.repair_count} REPAIR(S)</span>
                  <span>· {report.trigger.replace('_', ' ').toUpperCase()}</span>
                  <span>· MODE {report.mode.toUpperCase()}</span>
                  <span>· {report.duration_ms}ms TOTAL</span>
                  <span>· {new Date(report.generated_at).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">◈ DATABASE LAYER ({dbChecks.length})</div>
                <div className="space-y-1.5">
                  {dbChecks.map((c, i) => <DiagCheckRow key={i} check={c} />)}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">◈ BACKEND / API LAYER ({backendChecks.length})</div>
                <div className="space-y-1.5">
                  {backendChecks.map((c, i) => <DiagCheckRow key={i} check={c} />)}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">◈ SAFE REPAIRS ({report.repairs.length})</div>
                <div className="space-y-1.5">
                  {report.repairs.map((repair, i) => (
                    <div key={i} className="border border-neon-green/40 bg-neon-green/5 px-3 py-2 rounded-sm font-mono text-[11px] text-neon-text">
                      {repair.name} · <span className="text-neon-green">{repair.status.toUpperCase()}</span> · {repair.changes} CHANGE(S)
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-widest text-neon-cyan font-mono mb-2">◈ AUDIT &amp; OPTIMIZATION FINDINGS ({report.audit.length})</div>
                <div className="space-y-1.5">
                  {report.audit.map((a, i) => {
                    const s = SEVERITY_STYLE[a.severity] || SEVERITY_STYLE.info;
                    const Icon = s.icon;
                    return (
                      <div key={i} className={`flex items-start gap-3 px-3 py-2 border rounded-sm font-mono text-[11px] bg-neon-surface/40 ${s.cls}`}>
                        <Icon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="text-neon-text">{a.finding}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <DiagnosticHistory refreshKey={historyRefresh} focusRunId={focusRunId} />
        </div>
      </div>
    </div>
  );
}