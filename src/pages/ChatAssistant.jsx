import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2, Users, Brain } from 'lucide-react';
import { MODELS } from '@/lib/haf-data';

export default function ChatAssistant() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "▶ NEURONAS ONLINE. Pose-moi n'importe quoi sur tes lyrics, ton mix, ou ta structure. On décortique ensemble." }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState('gemini-3-1-pro');
  const [smas, setSmas] = useState(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, loading]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setLoading(true);
    // Record any correction the user just made against the previous assistant turn (fire-and-forget)
    const prevAssistant = [...messages].reverse().find(m => m.role === 'assistant');
    if (prevAssistant && messages.some(m => m.role === 'user')) {
      base44.functions.invoke('recordMemory', {
        user_message: text,
        assistant_message: prevAssistant.content
      }).catch(() => {});
    }

    try {
      const res = await base44.functions.invoke('chatStream', { messages: next, model, smas_enabled: smas });
      const content = res.data?.content || '(no response)';
      setMessages(m => [...m, { role: 'assistant', content }]);
    } catch (e) {
      setMessages(m => [...m, { role: 'assistant', content: `✗ ERROR: ${e.message}` }]);
    }
    setLoading(false);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-neon-bg">
      <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
        <Brain className="w-4 h-4 text-neon-cyan" />
        <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ CHAT MODULE</span>
        <div className="h-4 w-px bg-neon-cyan/30 mx-1" />
        <select
          value={model}
          onChange={e => setModel(e.target.value)}
          className="bg-neon-bg border border-neon-cyan/30 rounded-sm px-2 py-1 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
        >
          {MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <button
          onClick={() => setSmas(!smas)}
          className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
            smas
              ? 'bg-neon-green/10 border-neon-green text-neon-green neon-glow-green'
              : 'bg-neon-bg border-neon-muted text-neon-muted'
          }`}
        >
          <Users className="w-3 h-3" /> µSMAS
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 scan-lines">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[75%] rounded-sm px-4 py-2.5 text-sm font-mono whitespace-pre-wrap border ${
              m.role === 'user'
                ? 'bg-neon-warm/10 border-neon-warm/60 text-neon-warm'
                : 'bg-neon-surface/60 border-neon-cyan/40 text-neon-text'
            }`}>
              {m.role === 'assistant' && <div className="text-[9px] text-neon-cyan mb-1 tracking-widest">▶ NEURONAS</div>}
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm px-4 py-2.5 text-xs font-mono text-neon-cyan flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> ▶ NEURONAS THINKS…
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-neon-cyan/30 p-3 bg-neon-surface/40">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="› Transmit query… (Shift+Enter for newline)"
            rows={2}
            className="flex-1 bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 resize-none focus:outline-none focus:border-neon-green"
          />
          <Button
            onClick={send}
            disabled={loading || !input.trim()}
            className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-auto font-mono px-4"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}