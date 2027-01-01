import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { History, RefreshCw, Loader2, Trash2, ChevronDown, ChevronRight, Download, Upload, Plus } from 'lucide-react';
import CopyBox from '@/components/haf/CopyBox';
import ConfirmDialog from '@/components/haf/ConfirmDialog';
import GenHistoryImport from '@/components/haf/GenHistoryImport';
import GenHistoryManualAdd from '@/components/haf/GenHistoryManualAdd';
import { serializeHMF } from '@/lib/hmf-format';
import { formatTimestamp } from '@/lib/time-format';

export default function GenerationHistory() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const me = await base44.auth.me().catch(() => null);
    const list = me
      ? await base44.entities.GenerationLog.filter({ created_by_id: me.id }, '-created_date', 200)
      : [];
    setLogs(list);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const remove = async (log) => {
    await base44.entities.GenerationLog.delete(log.id);
    load();
  };

  const deleteAll = async () => {
    const me = await base44.auth.me().catch(() => null);
    if (me?.id) {
      await base44.entities.GenerationLog.deleteMany({ created_by_id: me.id });
    }
    setConfirmDeleteAll(false);
    load();
  };

  const exportJSON = () => {
    const payload = logs.map(l => ({
      genre: l.genre || '',
      bpm: l.bpm || undefined,
      model: l.model || '',
      smas_enabled: l.smas_enabled || false,
      style_prompt: l.style_prompt || '',
      lyrics: l.lyrics || '',
      tags: l.tags || [],
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haf-generation-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportHMF = () => {
    const text = serializeHMF(logs);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haf-generation-history-${new Date().toISOString().slice(0, 10)}.hmf.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importRecords = async (records) => {
    await base44.entities.GenerationLog.bulkCreate(records);
    load();
  };

  const addManual = async (record) => {
    await base44.entities.GenerationLog.create(record);
    load();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
        <History className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ GENERATION HISTORY</span>
        <span className="text-[10px] font-mono text-neon-muted ml-2">{logs.length} ENTRIES · PRIVATE TO YOU</span>
        <div className="ml-auto flex items-center gap-1">
          <Button onClick={() => setManualOpen(true)} variant="ghost" className="text-neon-green hover:bg-neon-green/10 h-7 px-2 text-[10px] font-mono border border-neon-green/30">
            <Plus className="w-3 h-3 mr-1.5" /> ADD
          </Button>
          <Button onClick={() => setImportOpen(true)} variant="ghost" className="text-neon-cyan hover:bg-neon-cyan/10 h-7 px-2 text-[10px] font-mono border border-neon-cyan/30">
            <Upload className="w-3 h-3 mr-1.5" /> IMPORT
          </Button>
          <Button onClick={exportJSON} disabled={logs.length === 0} variant="ghost" className="text-neon-cyan hover:bg-neon-cyan/10 h-7 px-2 text-[10px] font-mono border border-neon-cyan/30">
            <Download className="w-3 h-3 mr-1.5" /> EXPORT JSON
          </Button>
          <Button onClick={exportHMF} disabled={logs.length === 0} variant="ghost" className="text-neon-cyan hover:bg-neon-cyan/10 h-7 px-2 text-[10px] font-mono border border-neon-cyan/30">
            <Download className="w-3 h-3 mr-1.5" /> EXPORT HMF
          </Button>
          <Button onClick={() => setConfirmDeleteAll(true)} disabled={logs.length === 0} variant="ghost" className="text-neon-danger hover:bg-neon-danger/10 h-7 px-2 text-[10px] font-mono border border-neon-danger/30">
            <Trash2 className="w-3 h-3 mr-1.5" /> DELETE ALL
          </Button>
          <Button onClick={load} variant="ghost" className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono">
            <RefreshCw className="w-3 h-3 mr-1.5" /> REFRESH
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 scan-lines">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> LOADING HISTORY…
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4 neon-glow-cyan">◉</div>
            <div className="text-neon-text text-sm font-mono tracking-wider">NO GENERATIONS LOGGED YET</div>
            <div className="text-neon-muted text-[11px] font-mono mt-2 tracking-widest">
              ─── Finalized prompts from Builder &amp; Chat land here automatically ───
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-w-4xl">
            {logs.map(log => {
              const isOpen = expanded === log.id;
              return (
                <div key={log.id} className="border border-neon-cyan/40 rounded-sm bg-neon-surface/40">
                  <div className="flex items-center gap-3 p-3">
                    <button
                      onClick={() => setExpanded(isOpen ? null : log.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-neon-cyan shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-neon-muted shrink-0" />}
                      <span className={`text-[9px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded-sm border shrink-0 ${
                        log.source === 'builder' ? 'border-neon-green/60 text-neon-green' : 'border-neon-cyan/60 text-neon-cyan'
                      }`}>
                        {log.source}
                      </span>
                      <span className="text-xs font-mono text-neon-text truncate">
                        {(log.genre || log.style_prompt || '').slice(0, 80)}
                      </span>
                      <span className="text-[10px] font-mono text-neon-muted shrink-0 ml-auto">
                        {log.bpm ? `${log.bpm} BPM · ` : ''}{log.model || '—'} · [{formatTimestamp(log.created_date)}]
                      </span>
                    </button>
                    <button
                      onClick={() => setConfirmDelete(log)}
                      className="h-7 w-7 flex items-center justify-center rounded-sm border border-transparent hover:border-neon-danger/60 text-neon-muted hover:text-neon-danger shrink-0"
                      title="Delete entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 space-y-3">
                      {log.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {log.tags.map((t, i) => (
                            <span key={i} className="text-[9px] font-mono text-neon-muted border border-neon-muted/40 rounded-sm px-1.5 py-0.5">{t}</span>
                          ))}
                        </div>
                      )}
                      <CopyBox label="STYLE PROMPT · SUNO" tone="green" content={log.style_prompt || ''} />
                      {log.lyrics && <CopyBox label="LYRICS · SUNO" tone="cyan" content={log.lyrics} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title="Delete History Entry?"
        description="This log entry will be permanently removed."
        confirmLabel="DELETE"
        onConfirm={() => confirmDelete && remove(confirmDelete)}
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onOpenChange={setConfirmDeleteAll}
        title="Delete ALL History?"
        description={`This will permanently remove all ${logs.length} generation log entries. This action cannot be undone.`}
        confirmLabel="DELETE ALL"
        onConfirm={deleteAll}
      />

      <GenHistoryImport open={importOpen} onOpenChange={setImportOpen} onImport={importRecords} />
      <GenHistoryManualAdd open={manualOpen} onOpenChange={setManualOpen} onAdd={addManual} />
    </div>
  );
}