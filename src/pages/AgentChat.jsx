import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2, Plus, Bot } from 'lucide-react';
import AgentMessageBubble from '@/components/haf/AgentMessageBubble';

export default function AgentChat() {
  const [conversations, setConversations] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const loggedRef = useRef(new Set());
  const logTimerRef = useRef(null);

  // Auto-log finalized Suno prompts (two fenced code blocks) into the user's GenerationLog.
  // Debounced so we only log once the streamed message has settled.
  const scheduleAutoLog = (msgs) => {
    if (logTimerRef.current) clearTimeout(logTimerRef.current);
    logTimerRef.current = setTimeout(() => {
      const last = [...(msgs || [])].reverse().find(m => m.role === 'assistant' && m.content);
      if (!last) return;
      const key = last.id || `${last.content.length}:${last.content.slice(0, 80)}`;
      if (loggedRef.current.has(key)) return;
      const blocks = [...last.content.matchAll(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g)].map(x => x[1].trim()).filter(Boolean);
      if (blocks.length >= 2) {
        loggedRef.current.add(key);
        base44.entities.GenerationLog.create({
          source: 'agent',
          model: 'suno_composer',
          style_prompt: blocks[0],
          lyrics: blocks[1]
        }).catch(() => {});
      }
    }, 1500);
  };

  useEffect(() => {
    (async () => {
      const list = await base44.agents.listConversations({ agent_name: 'suno_composer' });
      setConversations(list || []);
    })();
  }, []);

  useEffect(() => {
    if (!conversation?.id) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
      setMessages(data.messages || []);
      scheduleAutoLog(data.messages);
      const last = data.messages?.[data.messages.length - 1];
      if (last?.role === 'assistant' && last.content) setSending(false);
    });
    return () => unsubscribe();
  }, [conversation?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, sending]);

  const openConversation = async (id) => {
    const conv = await base44.agents.getConversation(id);
    // Mark historical messages as already logged so reopening a session doesn't duplicate rows.
    (conv.messages || []).forEach(m => {
      if (m.role === 'assistant' && m.content) {
        loggedRef.current.add(m.id || `${m.content.length}:${m.content.slice(0, 80)}`);
      }
    });
    setConversation(conv);
    setMessages(conv.messages || []);
  };

  const newConversation = () => {
    setConversation(null);
    setMessages([]);
    setInput('');
  };

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setSending(true);
    setMessages(prev => [...prev, { role: 'user', content: text }]);

    let conv = conversation;
    if (!conv) {
      conv = await base44.agents.createConversation({
        agent_name: 'suno_composer',
        metadata: { name: text.slice(0, 60), description: 'Suno composer session' }
      });
      setConversation(conv);
      setConversations(prev => [conv, ...prev]);
    }
    await base44.agents.addMessage(conv, { role: 'user', content: text });
  };

  return (
    <div className="flex-1 flex min-h-0 bg-neon-bg">
      {/* Conversation list */}
      <div className="w-56 shrink-0 border-r border-neon-cyan/30 flex flex-col bg-neon-surface/20">
        <div className="p-2 border-b border-neon-cyan/20">
          <button
            onClick={newConversation}
            className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-mono text-neon-green border border-neon-green/50 rounded-sm hover:bg-neon-green/10"
          >
            <Plus className="w-3 h-3" /> NEW SESSION
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map(c => (
            <button
              key={c.id}
              onClick={() => openConversation(c.id)}
              className={`w-full text-left px-3 py-2 text-[10px] font-mono rounded-sm border truncate ${
                conversation?.id === c.id
                  ? 'border-neon-cyan/60 text-neon-cyan bg-neon-surface'
                  : 'border-transparent text-neon-muted hover:text-neon-cyan hover:border-neon-cyan/30'
              }`}
            >
              {c.metadata?.name || 'Untitled'}
            </button>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="border-b border-neon-cyan/30 px-4 py-3 flex items-center gap-3 bg-neon-surface/40">
          <Bot className="w-4 h-4 text-neon-green" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-neon-green">◈ COMPOSER AGENT · SUNO v5.5</span>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4 scan-lines">
          {messages.length === 0 && !sending && (
            <div className="text-xs font-mono text-neon-muted text-center mt-12">
              ▶ Start a session. The agent will interview you about your song concept,<br />
              push back like a real collaborator, and craft an optimized Suno v5.5 prompt.
            </div>
          )}
          {messages.map((m, i) => <AgentMessageBubble key={i} message={m} />)}
          {sending && (
            <div className="flex justify-start">
              <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm px-4 py-2.5 text-xs font-mono text-neon-cyan flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> AGENT THINKS…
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
              placeholder="› Describe your song idea… (Shift+Enter for newline)"
              rows={2}
              className="flex-1 bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 resize-none focus:outline-none focus:border-neon-green"
            />
            <Button
              onClick={send}
              disabled={!input.trim() || sending}
              className="bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-auto font-mono px-4"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}