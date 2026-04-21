import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2, Users, Brain, Search } from 'lucide-react';
import { MODELS } from '@/lib/haf-data';

export default function ChatAssistant() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Bienvenue dans le Compositor. Pose-moi n'importe quoi sur tes lyrics, ton mix, ou ta structure. On décortique ensemble." }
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
    try {
      const res = await base44.functions.invoke('chatStream', { messages: next, model, smas_enabled: smas });
      const content = res.data?.content || '(no response)';
      setMessages(m => [...m, { role: 'assistant', content }]);
    } catch (e) {
      setMessages(m => [...m, { role: 'assistant', content: `Erreur: ${e.message}` }]);
    }
    setLoading(false);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="border-b border-zinc-800 p-3 flex items-center gap-3 bg-zinc-950">
        <Brain className="w-4 h-4 text-orange-400" />
        <select
          value={model}
          onChange={e => setModel(e.target.value)}
          className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-zinc-200"
        >
          {MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <button
          onClick={() => setSmas(!smas)}
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border transition-colors ${
            smas ? 'bg-orange-500/20 border-orange-500/60 text-orange-200' : 'bg-zinc-900 border-zinc-800 text-zinc-400'
          }`}
        >
          <Users className="w-3 h-3" /> µSMAS
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[75%] rounded-lg px-4 py-2.5 text-sm whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-orange-600 text-white'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-200'
            }`}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2.5 text-sm text-zinc-400 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> NEURONAS thinks…
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-zinc-800 p-3 bg-zinc-950">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask about lyrics, mix, structure… (Shift+Enter for newline)"
            rows={2}
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
          />
          <Button onClick={send} disabled={loading || !input.trim()} className="bg-orange-600 hover:bg-orange-700 h-auto">
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}