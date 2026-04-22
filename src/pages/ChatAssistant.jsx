import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2, Users, Brain, Save, Download, Check, Square } from 'lucide-react';
import { MODELS } from '@/lib/haf-data';
import SessionHistory from '@/components/haf/SessionHistory';
import ContextMeter from '@/components/haf/ContextMeter';
import ChatMessage from '@/components/haf/ChatMessage';
import { streamBackendFunction } from '@/lib/sse-stream';

const GREETING = {
  role: 'assistant',
  content: "▶ NEURONAS ONLINE. Pose-moi n'importe quoi sur tes lyrics, ton mix, ou ta structure. On décortique ensemble."
};

export default function ChatAssistant() {
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState('gemini-3-1-pro');
  const [smas, setSmas] = useState(true);
  const [savedFlash, setSavedFlash] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef(null);
  const saveTimer = useRef(null);
  const abortRef = useRef(null);

  // --- Session management ---
  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    const me = await base44.auth.me().catch(() => null);
    const list = me
      ? await base44.entities.ChatSession.filter({ created_by: me.email }, '-updated_date', 100)
      : [];
    setSessions(list);
    setSessionsLoading(false);
    return list;
  }, []);

  useEffect(() => {
    (async () => {
      const list = await loadSessions();
      if (list.length > 0) {
        openSession(list[0]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSession = (s) => {
    setActiveId(s.id);
    setMessages(Array.isArray(s.messages) && s.messages.length > 0 ? s.messages : [GREETING]);
    if (s.model) setModel(s.model);
    if (typeof s.smas_enabled === 'boolean') setSmas(s.smas_enabled);
  };

  const newSession = () => {
    setActiveId(null);
    setMessages([GREETING]);
    setInput('');
  };

  const renameSession = async (id, title) => {
    await base44.entities.ChatSession.update(id, { title });
    loadSessions();
  };

  const deleteSession = async (id) => {
    await base44.entities.ChatSession.delete(id);
    if (id === activeId) newSession();
    loadSessions();
  };

  // --- Auto-save (debounced) ---
  const scheduleSave = useCallback((msgs) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      // only save sessions that have real user content beyond the greeting
      const hasUserMsg = msgs.some(m => m.role === 'user');
      if (!hasUserMsg) return;

      if (activeId) {
        await base44.entities.ChatSession.update(activeId, {
          messages: msgs, model, smas_enabled: smas
        });
      } else {
        const firstUser = msgs.find(m => m.role === 'user');
        const title = (firstUser?.content || 'New Session').slice(0, 60);
        const created = await base44.entities.ChatSession.create({
          title, model, smas_enabled: smas, messages: msgs
        });
        setActiveId(created.id);
      }
      loadSessions();
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1200);
    }, 800);
  }, [activeId, model, smas, loadSessions]);

  const saveNow = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const hasUserMsg = messages.some(m => m.role === 'user');
    if (!hasUserMsg) return;
    if (activeId) {
      await base44.entities.ChatSession.update(activeId, {
        messages, model, smas_enabled: smas
      });
    } else {
      const firstUser = messages.find(m => m.role === 'user');
      const title = (firstUser?.content || 'New Session').slice(0, 60);
      const created = await base44.entities.ChatSession.create({
        title, model, smas_enabled: smas, messages
      });
      setActiveId(created.id);
    }
    loadSessions();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  };

  const exportSession = () => {
    const active = sessions.find(s => s.id === activeId);
    const payload = {
      title: active?.title || 'Untitled',
      model, smas_enabled: smas,
      exported_at: new Date().toISOString(),
      messages
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haf-session-${(active?.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Auto-scroll ---
  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, loading]);

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setLoading(false);
  };

  // --- Send message (streaming) ---
  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', content: text, timestamp: new Date().toISOString() }];
    const isFirstUserMsg = !activeId && !messages.some(m => m.role === 'user');
    setMessages(next);
    setInput('');
    setLoading(true);
    if (isFirstUserMsg) scheduleSave(next);

    const prevAssistant = [...messages].reverse().find(m => m.role === 'assistant');
    if (prevAssistant && messages.some(m => m.role === 'user')) {
      base44.functions.invoke('recordMemory', {
        user_message: text,
        assistant_message: prevAssistant.content
      }).catch(() => {});
    }

    // Seed an empty assistant message and append deltas to it live.
    const placeholder = { role: 'assistant', content: '', timestamp: new Date().toISOString(), streaming: true };
    setMessages([...next, placeholder]);
    setStreaming(true);

    let buffer = '';
    const finalize = (content, opts = {}) => {
      const finalMsg = {
        role: 'assistant',
        content,
        timestamp: new Date().toISOString(),
        ...(opts.stopped ? { stopped: true } : {})
      };
      const updated = [...next, finalMsg];
      setMessages(updated);
      scheduleSave(updated);
      setStreaming(false);
      setLoading(false);
      abortRef.current = null;
    };

    abortRef.current = streamBackendFunction('chatStream', { messages: next, model, smas_enabled: smas }, {
      onDelta: (delta) => {
        buffer += delta;
        setMessages(msgs => {
          const copy = [...msgs];
          const last = copy[copy.length - 1];
          if (last?.streaming) copy[copy.length - 1] = { ...last, content: buffer };
          return copy;
        });
      },
      onDone: (content) => finalize(content || buffer || '(no response)'),
      onAbort: () => finalize(buffer + '\n\n⏹ STOPPED', { stopped: true }),
      onError: (err) => finalize(`✗ ERROR: ${err.message}`)
    });
  };

  const activeSession = sessions.find(s => s.id === activeId);
  const hasUserMsg = messages.some(m => m.role === 'user');

  return (
    <div className="flex-1 flex min-h-0 bg-neon-bg">
      <SessionHistory
        sessions={sessions}
        activeId={activeId}
        onSelect={(id) => {
          const s = sessions.find(x => x.id === id);
          if (s) openSession(s);
        }}
        onNew={newSession}
        onRename={renameSession}
        onDelete={deleteSession}
        loading={sessionsLoading}
      />

      <div className="flex-1 flex flex-col min-h-0">
        {/* Toolbar */}
        <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40 flex-wrap">
          <Brain className="w-4 h-4 text-neon-cyan" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-neon-cyan">◈ CHAT MODULE</span>
          {activeSession && (
            <span className="text-[10px] font-mono text-neon-text truncate max-w-[200px]">
              › {activeSession.title}
            </span>
          )}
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

          <div className="ml-auto flex items-center gap-3">
            <ContextMeter messages={messages} model={model} />
            <Button
              onClick={saveNow}
              disabled={!hasUserMsg}
              variant="ghost"
              className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono"
              title="Save session"
            >
              {savedFlash ? <Check className="w-3 h-3 mr-1.5 text-neon-green" /> : <Save className="w-3 h-3 mr-1.5" />}
              {savedFlash ? 'SAVED' : 'SAVE'}
            </Button>
            <Button
              onClick={exportSession}
              disabled={!hasUserMsg}
              variant="ghost"
              className="text-neon-cyan hover:text-neon-green h-7 px-2 text-[10px] font-mono"
              title="Export JSON"
            >
              <Download className="w-3 h-3 mr-1.5" /> EXPORT
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 scan-lines">
          {messages.map((m, i) => (
            <ChatMessage key={i} message={m} />
          ))}
          {streaming && !messages[messages.length - 1]?.content && (
            <div className="flex justify-start">
              <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm px-4 py-2.5 text-xs font-mono text-neon-cyan flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> ▶ NEURONAS THINKS…
              </div>
            </div>
          )}
        </div>

        {/* Input */}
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
            {streaming ? (
              <Button
                onClick={stop}
                className="bg-neon-burn/10 hover:bg-neon-burn/20 text-neon-burn border border-neon-burn h-auto font-mono px-4 neon-border-green"
                title="Stop generation"
              >
                <Square className="w-4 h-4 fill-current" />
              </Button>
            ) : (
              <Button
                onClick={send}
                disabled={loading || !input.trim()}
                className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-auto font-mono px-4"
              >
                <Send className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}