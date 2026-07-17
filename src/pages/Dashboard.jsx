import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { BarChart3, Sparkles, Loader2, RefreshCw } from 'lucide-react';
import StatsGrid from '@/components/haf/StatsGrid';
import PerformanceTable from '@/components/haf/PerformanceTable';
import SuggestionCard from '@/components/haf/SuggestionCard';
import PersonaActivityBoard from '@/components/haf/PersonaActivityBoard';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const load = async (runAgent = false) => {
    if (runAgent) setAnalyzing(true); else setLoading(true);
    try {
      const res = await base44.functions.invoke('analyzePerformance', { generate_suggestions: runAgent });
      if (res.data?.success) {
        setStats(res.data.stats);
        setSuggestions(res.data.suggestions || []);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
    setAnalyzing(false);
  };

  useEffect(() => { load(false); }, []);

  const accept = async (id) => {
    await base44.functions.invoke('applySuggestion', { suggestion_id: id, action: 'accept' });
    setSuggestions(s => s.filter(x => x.id !== id));
  };
  const reject = async (id) => {
    await base44.functions.invoke('applySuggestion', { suggestion_id: id, action: 'reject' });
    setSuggestions(s => s.filter(x => x.id !== id));
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
        <BarChart3 className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ PERFORMANCE DASHBOARD</span>
        <div className="ml-auto flex gap-2">
          <Button
            onClick={() => load(false)}
            variant="ghost"
            className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono"
          >
            <RefreshCw className="w-3 h-3 mr-1.5" /> REFRESH
          </Button>
          <Button
            onClick={() => load(true)}
            disabled={analyzing}
            className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-7 px-3 text-[10px] font-mono neon-border-green"
          >
            {analyzing ? <Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> : <Sparkles className="w-3 h-3 mr-1.5" />}
            {analyzing ? 'ANALYZING…' : 'RUN OPTIMIZER AGENT'}
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6 scan-lines">
        <PersonaActivityBoard />
        {loading ? (
          <div className="flex items-center justify-center py-20 text-neon-cyan font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> LOADING TELEMETRY…
          </div>
        ) : !stats || stats.total === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4 neon-glow-cyan">◎</div>
            <div className="text-neon-text text-sm font-mono tracking-wider">NO FEEDBACK YET</div>
            <div className="text-neon-muted text-[11px] font-mono mt-2 tracking-widest">
              ─── Rate generated prompts in the Builder to populate the dashboard ───
            </div>
          </div>
        ) : (
          <>
            <StatsGrid stats={stats} />

            {suggestions.length > 0 && (
              <div className="space-y-3">
                <div className="text-[10px] font-mono uppercase tracking-widest text-neon-green neon-glow-green">
                  ⬡ PENDING OPTIMIZATIONS ({suggestions.length})
                </div>
                {suggestions.map(s => (
                  <SuggestionCard key={s.id} suggestion={s} onAccept={accept} onReject={reject} />
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <PerformanceTable title="BY GENRE" rows={stats.by_genre} keyLabel="GENRE" />
              <PerformanceTable title="BY MODEL" rows={stats.by_model} keyLabel="MODEL" />
            </div>
            <PerformanceTable title="TOP PARAMETER TAGS" rows={stats.by_tag} keyLabel="TAG" />
          </>
        )}
      </div>
    </div>
  );
}