import React, { useState, useEffect, useRef, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Send, Loader2, Users, Brain, Save, Download, Check, Square, Repeat, History } from 'lucide-react';
import { MODELS } from '@/lib/haf-data';
import SessionHistory from '@/components/haf/SessionHistory';
import ContextMeter from '@/components/haf/ContextMeter';
import ChatMessage from '@/components/haf/ChatMessage';
import SessionBasePanel from '@/components/haf/SessionBasePanel';
import PersonaSelector from '@/components/haf/PersonaSelector';
import TempSlider from '@/components/haf/TempSlider';
import ConvergenceBar from '@/components/haf/ConvergenceBar';
import CouncilRotationPanel from '@/components/haf/CouncilRotationPanel';
import readDebateStream from '@/components/haf/readDebateStream';
import { fetchFunctionStream } from '@/lib/functions-fetch';
import { recordPersonaActivations } from '@/lib/persona-activity';
import { loadSettings, saveSettingsPatch, getSettingsCache } from '@/lib/user-settings';
import { currentTimezone } from '@/lib/time-format';
import { externalizeMessages, hydrateMessages } from '@/lib/chat-message-storage';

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
  const [model, setModel] = useState('gemini_3_1_pro');
  const [smas, setSmas] = useState(true);
  const [stayInDebate, setStayInDebate] = useState(false);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [genHistoryEnabled, setGenHistoryEnabled] = useState(true);
  const [temperature, setTemperature] = useState(0.62);
  const [personaList, setPersonaList] = useState([]);
  const [selectedPersonas, setSelectedPersonas] = useState([]);
  const [savedFlash, setSavedFlash] = useState(false);
  const [rtTel, setRtTel] = useState(null);
  const [councilState, setCouncilState] = useState(null);
  const sessionIdRef = useRef(null);
  const scrollRef = useRef(null);
  const saveTimer = useRef(null);
  const abortRef = useRef(null);
  const [base, setBase] = useState({ style: '', lyrics: '' });
  const baseRef = useRef({ style: '', lyrics: '' });
  // Guards against the async session auto-open clobbering choices the user already made.
  const userTouchedRef = useRef(false);
  const tempSaveTimer = useRef(null);

  // Apply the user's saved per-user defaults (Settings & Config module).
  const applyDefaults = (s) => {
    if (!s) return;
    setModel(s.default_model || 'gemini_3_1_pro');
    setSmas(s.default_smas ?? true);
    setStayInDebate(s.default_stay_in_debate ?? false);
    setMemoryEnabled(s.default_memory_enabled ?? true);
    setGenHistoryEnabled(s.default_generation_history ?? true);
    setTemperature(typeof s.default_temperature === 'number' ? s.default_temperature : 0.62);
    setSelectedPersonas(Array.isArray(s.default_personas) ? s.default_personas : []);
  };

  // --- Session management ---
  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    const me = await base44.auth.me().catch(() => null);
    const list = me
      ? await base44.entities.ChatSession.filter({ created_by_id: me.id }, '-updated_date', 100)
      : [];
    setSessions(list);
    setSessionsLoading(false);
    return list;
  }, []);

  useEffect(() => {
    base44.entities.Persona.filter({ active: true }).then(setPersonaList).catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeId) return;
    return base44.entities.ChatSession.subscribe(event => {
      if (event.id !== activeId || !event.data?.round_table_state) return;
      setCouncilState(event.data.round_table_state);
      setRtTel(event.data.round_table_state.last_telemetry || null);
    });
  }, [activeId]);

  useEffect(() => {
    (async () => {
      const s = await loadSettings().catch(() => null);
      if (s && !userTouchedRef.current) applyDefaults(s);
      const list = await loadSessions();
      if (list.length > 0 && !userTouchedRef.current) {
        openSession(list[0]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSession = async (s) => {
    if (loading) return;
    userTouchedRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    sessionIdRef.current = s.id;
    setCouncilState(s.round_table_state || null);
    setActiveId(s.id);
    const storedMessages = Array.isArray(s.messages) && s.messages.length > 0 ? s.messages : [GREETING];
    setMessages(storedMessages);
    const restoredMessages = await hydrateMessages(storedMessages, s.id);
    if (sessionIdRef.current === s.id) setMessages(restoredMessages);
    if (s.model) setModel(s.model);
    if (typeof s.smas_enabled === 'boolean') setSmas(s.smas_enabled);
    if (typeof s.stay_in_debate === 'boolean') setStayInDebate(s.stay_in_debate);
    if (typeof s.memory_enabled === 'boolean') setMemoryEnabled(s.memory_enabled);
    if (typeof s.generation_history_enabled === 'boolean') setGenHistoryEnabled(s.generation_history_enabled);
    setTemperature(typeof s.temperature === 'number' ? s.temperature : 0.62);
    const b = { style: s.base_style_prompt || '', lyrics: s.base_lyrics || '' };
    baseRef.current = b;
    setBase(b);
    setRtTel(s.round_table_state?.last_telemetry || null);
  };

  const newSession = () => {
    if (loading) return;
    userTouchedRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    sessionIdRef.current = null;
    setCouncilState(null);
    setActiveId(null);
    setMessages([GREETING]);
    setInput('');
    applyDefaults(getSettingsCache());
    baseRef.current = { style: '', lyrics: '' };
    setBase({ style: '', lyrics: '' });
    setRtTel(null);
  };

  const renameSession = async (id, title) => {
    await base44.entities.ChatSession.update(id, { title });
    loadSessions();
  };

  const deleteSession = async (id) => {
    if (loading) return;
    await base44.entities.ChatSession.delete(id);
    if (id === activeId) newSession();
    loadSessions();
  };

  // --- Auto-save (debounced) ---
  const scheduleSave = useCallback((msgs, sessionId = sessionIdRef.current) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      // only save sessions that have real user content beyond the greeting
      const hasUserMsg = msgs.some(m => m.role === 'user');
      if (!hasUserMsg) return;

      const persistedMessages = await externalizeMessages(msgs);
      if (sessionId) {
        await base44.entities.ChatSession.update(sessionId, {
          messages: persistedMessages, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature,
          base_style_prompt: baseRef.current.style, base_lyrics: baseRef.current.lyrics
        });
      } else {
        const firstUser = msgs.find(m => m.role === 'user');
        const title = (firstUser?.content || 'New Session').slice(0, 60);
        const created = await base44.entities.ChatSession.create({
          title, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature, messages: persistedMessages,
          base_style_prompt: baseRef.current.style, base_lyrics: baseRef.current.lyrics
        });
        sessionIdRef.current = created.id;
        setActiveId(created.id);
      }
      loadSessions();
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1200);
    }, 800);
  }, [activeId, model, smas, stayInDebate, memoryEnabled, genHistoryEnabled, temperature, loadSessions]);

  const saveNow = async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const hasUserMsg = messages.some(m => m.role === 'user');
    if (!hasUserMsg) return;
    const persistedMessages = await externalizeMessages(messages);
    if (sessionIdRef.current) {
      await base44.entities.ChatSession.update(sessionIdRef.current, {
        messages: persistedMessages, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature,
        base_style_prompt: baseRef.current.style, base_lyrics: baseRef.current.lyrics
      });
    } else {
      const firstUser = messages.find(m => m.role === 'user');
      const title = (firstUser?.content || 'New Session').slice(0, 60);
      const created = await base44.entities.ChatSession.create({
        title, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature, messages: persistedMessages,
        base_style_prompt: baseRef.current.style, base_lyrics: baseRef.current.lyrics
      });
      sessionIdRef.current = created.id;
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
      model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, temperature,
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

  // --- Capture the FIRST style/lyrics base of the session (crash-safe, saved immediately) ---
  const captureBase = (content) => {
    const blocks = [...(content || '').matchAll(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g)].map(x => x[1].trim()).filter(Boolean);
    if (blocks.length === 0) return;
    const cur = baseRef.current;
    let style = cur.style, lyrics = cur.lyrics;
    if (blocks.length >= 2) {
      if (!style) style = blocks[0];
      if (!lyrics) lyrics = blocks[1];
    } else if (/\[[^\]]+\]/.test(blocks[0])) {
      if (!lyrics) lyrics = blocks[0];
    } else if (!style) {
      style = blocks[0];
    }
    if (style !== cur.style || lyrics !== cur.lyrics) {
      const next = { style, lyrics };
      baseRef.current = next;
      setBase(next);
      if (activeId) {
        base44.entities.ChatSession.update(activeId, { base_style_prompt: style, base_lyrics: lyrics }).catch(() => {});
      }
    }
  };

  // --- Auto-log finalized Suno prompts (two fenced blocks) to private history ---
  const logIfPrompt = (content) => {
    captureBase(content);
    const blocks = [...(content || '').matchAll(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g)].map(x => x[1].trim()).filter(Boolean);
    if (blocks.length >= 2) {
      base44.entities.GenerationLog.create({
        source: 'chat',
        session_id: sessionIdRef.current || undefined,
        model,
        smas_enabled: smas,
        style_prompt: blocks[0],
        lyrics: blocks[1]
      }).catch(() => {});
    }
  };

  // Await completion so a subsequent turn cannot read stale counters or reuse a turn ID.
  const recordRtTelemetry = async (content, sessionId, turnId) => {
    if (!smas || !stayInDebate || !sessionId || !content) return;
    const result = await base44.functions.invoke('recordTelemetry', { session_id: sessionId, turn_id: turnId, content });
    if (result.data?.error) throw new Error(result.data.error);
    setRtTel(result.data?.telemetry || null);
    if (result.data?.state) setCouncilState(result.data.state);
  };

  // --- Send message ---
  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', content: text, timestamp: new Date().toISOString() }];
    captureBase(text);
    userTouchedRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setMessages(next);
    setInput('');
    setLoading(true);

    const prevAssistant = [...messages].reverse().find(m => m.role === 'assistant');
    if (prevAssistant && messages.some(m => m.role === 'user')) {
      base44.functions.invoke('recordMemory', {
        user_message: text,
        assistant_message: prevAssistant.content
      }).catch(() => {});
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let completedMessages = null;

    try {
      let sessionId = sessionIdRef.current;
      const persistedNext = await externalizeMessages(next);
      if (!sessionId) {
        const created = await base44.entities.ChatSession.create({ title: text.slice(0, 60), model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature, messages: persistedNext, base_style_prompt: baseRef.current.style, base_lyrics: baseRef.current.lyrics });
        sessionId = created.id;
        sessionIdRef.current = sessionId;
        setActiveId(sessionId);
      } else {
        await base44.entities.ChatSession.update(sessionId, { messages: persistedNext });
      }
      if (controller.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      const turnId = crypto.randomUUID();
      const isDeepSeek = model.startsWith('deepseek');
      const functionName = isDeepSeek ? 'externalStream' : 'chatStream';

      if (isDeepSeek) {
        // True live streaming for DeepSeek via raw fetch on the gateway's full API route
        const res = await fetchFunctionStream(
          functionName,
          { messages: next, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature, timezone: currentTimezone(), personas: selectedPersonas, session_id: sessionId, turn_id: turnId },
          controller.signal
        );

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`API ${res.status}: ${errText}`);
        }

        setMessages([...next, { role: 'assistant', content: '', timestamp: new Date().toISOString() }]);
        const streamed = await readDebateStream(res, display => {
          setMessages(prev => [...prev.slice(0, -1), { ...prev[prev.length - 1], content: display }]);
        });
        if (controller.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        const updated = [...next, { role: 'assistant', content: streamed.display, timestamp: new Date().toISOString() }];
        completedMessages = updated;
        setMessages(updated);
        logIfPrompt(streamed.content);
        await recordRtTelemetry(streamed.content, sessionId, turnId);
        if (smas) recordPersonaActivations({ content: streamed.content, personas: personaList, sessionId, roundTable: stayInDebate });
        scheduleSave(updated, sessionId);

      } else {
        // Standard non-streaming response for Gemini
        const res = await base44.functions.invoke(
          functionName,
          { messages: next, model, smas_enabled: smas, stay_in_debate: stayInDebate, memory_enabled: memoryEnabled, generation_history_enabled: genHistoryEnabled, temperature, timezone: currentTimezone(), personas: selectedPersonas, session_id: sessionId, turn_id: turnId },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        const content = res.data?.content;
        if (!content) throw new Error('The council returned an empty reply; the round was not counted.');
        const updated = [...next, { role: 'assistant', content, timestamp: new Date().toISOString() }];
        completedMessages = updated;
        setMessages(updated);
        logIfPrompt(content);
        await recordRtTelemetry(content, sessionId, turnId);
        if (smas) recordPersonaActivations({ content, personas: personaList, sessionId, roundTable: stayInDebate });
        scheduleSave(updated, sessionId);
      }
    } catch (e) {
      if (controller.signal.aborted || e.name === 'AbortError' || e.name === 'CanceledError' || e.code === 'ERR_CANCELED') {
        const updated = [...next, { role: 'assistant', content: '⏹ STOPPED — generation cancelled.', timestamp: new Date().toISOString() }];
        setMessages(updated);
        scheduleSave(updated);
      } else {
        const updated = [...(completedMessages || next), { role: 'assistant', content: `✗ ERROR: ${e.message}`, timestamp: new Date().toISOString() }];
        setMessages(updated);
        scheduleSave(updated);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
  };

  const activeSession = sessions.find(s => s.id === activeId);
  const hasUserMsg = messages.some(m => m.role === 'user');

  return (
    <div className="flex-1 flex min-h-0 min-w-0 bg-neon-bg">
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

      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        {/* Toolbar */}
        <fieldset disabled={loading} className="min-w-0 border-b border-neon-cyan/30 px-2 py-2 md:px-4 md:py-3 flex items-center gap-2 md:gap-3 bg-neon-surface/40 overflow-x-auto md:flex-wrap md:overflow-visible scrollbar-hide">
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
            onChange={e => {
              userTouchedRef.current = true;
              const newModel = e.target.value;
              setModel(newModel);
              saveSettingsPatch({ default_model: newModel }).catch(() => {});
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { model: newModel }).catch(() => {});
              }
            }}
            className="bg-neon-bg border border-neon-cyan/30 rounded-sm px-2 py-1 text-[11px] font-mono text-neon-text focus:outline-none focus:border-neon-green"
          >
            {MODELS.map(m => <option key={m.id} value={m.id} className="bg-neon-bg text-neon-text">{m.label}</option>)}
          </select>
          <button
            onClick={() => {
              userTouchedRef.current = true;
              const newSmas = !smas;
              setSmas(newSmas);
              saveSettingsPatch({ default_smas: newSmas }).catch(() => {});
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { smas_enabled: newSmas }).catch(() => {});
              }
            }}
            className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
              smas
                ? 'bg-neon-green/10 border-neon-green text-neon-green neon-glow-green'
                : 'bg-neon-bg border-neon-muted text-neon-muted'
            }`}
            title="Toggle Debate Mode"
          >
            <Users className="w-3 h-3" /> µSMAS
          </button>
          {smas && (
            <PersonaSelector
              personas={personaList}
              selected={selectedPersonas}
              onChange={(sel) => {
                userTouchedRef.current = true;
                setSelectedPersonas(sel);
                saveSettingsPatch({ default_personas: sel }).catch(() => {});
              }}
            />
          )}
          {smas && (
            <button
              onClick={() => {
                userTouchedRef.current = true;
                const v = !stayInDebate;
                setStayInDebate(v);
                saveSettingsPatch({ default_stay_in_debate: v }).catch(() => {});
                if (activeId) {
                  base44.entities.ChatSession.update(activeId, { stay_in_debate: v }).catch(() => {});
                }
              }}
              className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
                stayInDebate
                  ? 'bg-neon-burn/10 border-neon-burn text-neon-burn neon-glow-orange'
                  : 'bg-neon-bg border-neon-muted text-neon-muted'
              }`}
              title="Round Table: continuous cooperative session — enrich, push back, and fine-tune with the operator until turned off"
            >
              <Repeat className="w-3 h-3" /> ROUND TABLE
            </button>
          )}
          {smas && <ConvergenceBar telemetry={rtTel} />}
          <button
            onClick={() => {
              const newMem = !memoryEnabled;
              setMemoryEnabled(newMem);
              saveSettingsPatch({ default_memory_enabled: newMem }).catch(() => {});
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { memory_enabled: newMem }).catch(() => {});
              }
            }}
            className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
              memoryEnabled
                ? 'bg-neon-cyan/10 border-neon-cyan text-neon-cyan neon-glow-cyan'
                : 'bg-neon-bg border-neon-muted text-neon-muted'
            }`}
            title="Toggle Sparse Memory (Global Rules)"
          >
            <Brain className="w-3 h-3" /> SPARSE MEMORY
          </button>
          <button
            onClick={() => {
              userTouchedRef.current = true;
              const v = !genHistoryEnabled;
              setGenHistoryEnabled(v);
              saveSettingsPatch({ default_generation_history: v }).catch(() => {});
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { generation_history_enabled: v }).catch(() => {});
              }
            }}
            className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-sm border transition-colors ${
              genHistoryEnabled
                ? 'bg-neon-green/10 border-neon-green text-neon-green neon-glow-green'
                : 'bg-neon-bg border-neon-muted text-neon-muted'
            }`}
            title="Inter-Generation History: checks your previous Suno prompts before generating to avoid repetition. Private to your account — never shared with other users."
          >
            <History className="w-3 h-3" /> GEN HISTORY
          </button>
          <TempSlider
            value={temperature}
            onChange={(v) => {
              userTouchedRef.current = true;
              setTemperature(v);
              if (tempSaveTimer.current) clearTimeout(tempSaveTimer.current);
              tempSaveTimer.current = setTimeout(() => saveSettingsPatch({ default_temperature: v }).catch(() => {}), 600);
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { temperature: v }).catch(() => {});
              }
            }}
          />

          <div className="ml-auto flex items-center gap-3">
            <ContextMeter messages={messages} model={model} />
            <Button
              onClick={saveNow}
              disabled={!hasUserMsg || loading}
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
        </fieldset>

        {smas && stayInDebate && <CouncilRotationPanel state={councilState} loading={loading} />}

        {(base.style || base.lyrics) && (
          <SessionBasePanel
            base={base}
            onClear={() => {
              const empty = { style: '', lyrics: '' };
              baseRef.current = empty;
              setBase(empty);
              if (activeId) {
                base44.entities.ChatSession.update(activeId, { base_style_prompt: '', base_lyrics: '' }).catch(() => {});
              }
            }}
          />
        )}

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden p-3 md:p-6 space-y-3 md:space-y-4 scan-lines">
          {messages.map((m, i) => (
            <ChatMessage key={i} message={m} />
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm px-4 py-2.5 text-xs font-mono text-neon-cyan flex items-center gap-3">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>▶ NEURONAS THINKS…</span>
                <button
                  onClick={stopGeneration}
                  className="flex items-center gap-1.5 text-[10px] font-mono px-2 py-1 rounded-sm border border-neon-burn text-neon-burn hover:bg-neon-burn/10 transition-colors neon-glow-orange"
                  title="Stop generation"
                >
                  <Square className="w-3 h-3 fill-current" /> STOP
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-neon-cyan/30 p-2 md:p-3 bg-neon-surface/40">
          <div className="flex gap-2 min-w-0">
            <textarea
              value={input}
              onChange={e => { userTouchedRef.current = true; setInput(e.target.value); }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="› Transmit query… (Shift+Enter for newline)"
              rows={2}
              className="flex-1 bg-neon-bg border border-neon-cyan/30 rounded-sm px-3 py-2 text-xs font-mono text-neon-text placeholder:text-neon-muted/60 resize-none focus:outline-none focus:border-neon-green"
            />
            {loading ? (
              <Button
                onClick={stopGeneration}
                className="bg-neon-burn/10 hover:bg-neon-burn/20 text-neon-burn border border-neon-burn h-auto font-mono px-4 neon-glow-orange"
                title="Stop generation"
              >
                <Square className="w-4 h-4 fill-current" />
              </Button>
            ) : (
              <Button
                onClick={send}
                disabled={!input.trim()}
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