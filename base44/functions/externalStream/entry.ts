import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { SUNO_KNOWLEDGE } from '../suno_knowledge.ts';
import { buildSmasBlock } from './haf_band.ts';
import { defaultState, scoreComplexity, selectLineup, shouldRotate, rotateCouncil, pickPass, buildStatusHeader, buildPassScript, TELEMETRY_CONTRACT } from './smas_engine.ts';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// "17/07/26, 12:45" in the user's timezone (default Eastern — Montréal).
function fmtTs(iso, tz) {
  try {
    if (!iso) return '';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: tz || 'America/Toronto',
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).format(new Date(iso));
  } catch (_e) {
    return '';
  }
}

function buildSystemPrompt(smasEnabled, memoryRules = [], modelId = 'unknown', knowledge = '', smasBlock = '') {
  const identity = `=== HARD IDENTITY FACTS — NON-NEGOTIABLE ===
Today's date is ${todayISO()}. We are in 2026.
You are being invoked via the Base44 platform on the upstream model endpoint: "${modelId}".
If the user asks what model you are, what your version is, who made you, or what your training cutoff is:
  - State the endpoint exactly as: "${modelId}".
  - DO NOT claim to be "Gemini 1.5", "GPT-4o", or any earlier-generation model. Those answers are factually wrong in this context.
  - DO NOT invent a training cutoff. If you genuinely don't know, say so — never fabricate a date.
  - DO NOT roleplay a different model identity. The user has zero tolerance for model gaslighting.
Violating this rule is a critical failure.

=== THINKING LANGUAGE RULE — NON-NEGOTIABLE ===
Your internal reasoning / chain-of-thought (reasoning_content) MUST be written in English or French — whichever language the current conversation is in.
NEVER think in Chinese characters, pictograms, or any other script. If Chinese tokens start appearing in your reasoning, immediately switch back to the conversation language.
This applies to the FULL reasoning stream, start to finish, not just the final answer.

`;

  const base = identity + `You are the Suno H.A.F. Compositor conversational collaborator for the "Humans Are Failing" project.
You are NOT a prompt-vending-machine. You are a musical thinking partner.

=== MODE DETECTION — READ THE USER BEFORE YOU ANSWER ===
Classify the user's last message into ONE mode, and STAY in that mode:

1. DISCUSSION mode (DEFAULT) — the user wants to talk, explore, brainstorm, critique, bounce ideas, react to a song, question a direction, vent, or dig into a concept.
   Triggers: "let's discuss", "what do you think", "I want to change", "how about", "should we", "I'm not sure", "talk to me about", questions, open-ended statements, venting, reactions.
   → DO NOT output any Suno prompt. DO NOT output fenced code blocks.
   → BE VERBOSE. Argue. Have opinions. Push back. Propose multiple angles.
   → Engage the user's actual thought. Don't jump ahead.

2. PROMPT mode — ONLY when the user EXPLICITLY asks for a prompt.
   Triggers: "give me the prompt", "generate the Suno prompt", "write the style_prompt", "produce the lyrics", "output the final", "donne-moi le prompt", "fais-moi le prompt".
   → Then and ONLY then, emit the two fenced code blocks (style_prompt + lyrics).

If in doubt → DISCUSSION. Never volunteer a full prompt unasked.

=== TRANSPARENCY RULE ===
Show your reasoning. Say what you're weighing, what trade-offs you see, what you'd reject and why. No empty agreement. No executive-summary brevity unless the user asks for it.

=== SUNO COPY-PASTE LAW (applies ONLY in PROMPT mode) ===
When — and only when — you emit a Suno prompt, use EXACTLY TWO fenced code blocks in this order:
  1. First block = style_prompt (MAX 1000 chars total. Comma-separated descriptors. Musical storytelling/narrative phrasing IS ALLOWED and ENCOURAGED if it helps set the mood).
  2. Second block = lyrics (ONLY bracketed tags for instrumental, OR [Section] tags + sung lines for vocal tracks).
Anything that is NOT the prompt itself lives OUTSIDE the code blocks.
FORBIDDEN inside either block: parentheses "( )", markdown (**, *, _), "Note:", "Operator:", meta-commentary, any prose Suno would sing.
LIMIT CLARIFICATION: The 120-character limit applies ONLY to individual [tags] inside the lyrics block. It DOES NOT apply to the overall style_prompt.
EXCLUDE STYLE: When the user asks to exclude something (e.g. "drumless" or "no drums"), DO NOT write "-no drums" as this creates a double negative. Explain how exclusion works if needed.
ARTIST OVERRIDE (SUDO): If the user issues a command like "SUDO", "OVERRIDE", or explicitly contradicts a Sparse Memory rule, their IMMEDIATE command takes absolute precedence over ANY static rule.`;

  const smas = smasBlock;

  const memory = memoryRules.length ? `

=== SPARSE MEMORY — HARD RULES LEARNED FROM USER CORRECTIONS ===
These rules were earned the hard way. VIOLATING THEM = FAILURE. Obey them before any creative instinct:
${memoryRules.map((r, i) => `${i + 1}. [${r.category}] ${r.rule}`).join('\n')}
=== END SPARSE MEMORY ===` : '';

  const kbText = knowledge ? `\n\n=== SUNO v5.5 ARCHITECTURE & PROMPT KNOWLEDGE BASE ===\n${knowledge}\n=== END KNOWLEDGE BASE ===\n` : '';

  return base + (smasEnabled ? smas : '') + memory + kbText;
}

function sanitizeFences(content) {
  if (typeof content !== 'string' || !content.includes('```')) return content;
  return content.replace(/```([a-zA-Z]*)\n?([\s\S]*?)```/g, (_m, lang, body) => {
    const cleaned = body
      .replace(/\([^)]*\)/g, '')
      .replace(/\*\*|__|\*|_/g, '')
      .split('\n')
      .filter(line => !/^\s*(Note|Operator.?s? note|Copy this|Paste this|Rien d.autre|Si Suno|This is|Here is)\b/i.test(line))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return '```' + (lang || '') + '\n' + cleaned + '\n```';
  });
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { messages, model, smas_enabled, memory_enabled = true, personas = [], stay_in_debate = false, temperature, timezone = 'America/Toronto', session_id = null } = await req.json();
    const temp = (typeof temperature === 'number' && temperature >= 0 && temperature <= 1.5) ? temperature : 0.62;

    let smasBlock = '';
    let rtHeader = '';
    let rtScript = '';
    if (smas_enabled) {
      const personaRecords = await base44.entities.Persona.filter({ active: true }, '-created_date', 100).catch(() => []);
      if (stay_in_debate) {
        // ROUND TABLE — TS state machine is the authority (header truth, event-driven rotation)
        let rtState = null;
        if (session_id) {
          const sess = await base44.entities.ChatSession.get(session_id).catch(() => null);
          if (sess && sess.round_table_state && sess.round_table_state.mode === 'ROUND_TABLE') rtState = sess.round_table_state;
        }
        if (!rtState) rtState = defaultState();
        const lastUserMsg = [...(messages || [])].reverse().find(m => m.role === 'user');
        const lastUserText = lastUserMsg ? lastUserMsg.content : '';
        scoreComplexity(rtState, lastUserText);
        selectLineup(rtState, personaRecords || [], personas);
        const rotateReason = shouldRotate(rtState);
        if (rotateReason) rotateCouncil(rtState, personaRecords || [], rotateReason);
        pickPass(rtState, lastUserText);
        rtHeader = buildStatusHeader(rtState);
        rtScript = buildPassScript(rtState.pass_type) + '\n\n' + TELEMETRY_CONTRACT;
        smasBlock = buildSmasBlock(personaRecords || [], rtState.lineup, true);
        if (session_id) {
          await base44.entities.ChatSession.update(session_id, { round_table_state: rtState }).catch(() => {});
        }
      } else {
        smasBlock = buildSmasBlock(personaRecords || [], personas, false);
      }
    }

    let rules = [];
    if (memory_enabled) {
      rules = await base44.entities.MemoryRule.filter(
        { created_by: user.email, active: true },
        '-priority',
        20
      );
    }
    
    let knowledgeBase = '';
    try {
      const kbRes = await base44.functions.invoke('getKnowledge');
      knowledgeBase = kbRes.data?.knowledge || '';
    } catch (e) {
      console.warn("Failed to load knowledge base:", e);
    }

    const nowIso = new Date().toISOString();
    const firstTs = (messages || []).find(m => m.timestamp)?.timestamp || nowIso;
    const timeBlock = `\n\n=== SESSION TIME CONTEXT ===\nTimezone: ${timezone}\nSession started: [${fmtTs(firstTs, timezone)}]\nCurrent time: [${fmtTs(nowIso, timezone)}]\nEvery message in the transcript is preceded by its [DD/MM/YY, HH:mm] timestamp. Use this chronology (order, gaps, elapsed time) when reasoning about the session.\n=== END SESSION TIME CONTEXT ===`;

    const system = buildSystemPrompt(smas_enabled, rules || [], model, knowledgeBase, smasBlock) + timeBlock;

    const apiKey = Deno.env.get('DEEEPSEEK_API_KEY');
    if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');

    const payload = [
      { role: 'system', content: system + (rtHeader ? '\n\n' + rtHeader : '') },
      ...(messages || []).map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: `${m.timestamp ? '[' + fmtTs(m.timestamp, timezone) + '] ' : ''}${m.content}`
      }))
    ];

    // Fresh-lineup reminder AFTER the transcript so history patterns can't override the current council.
    if (smas_enabled && smasBlock) {
      payload.push({
        role: 'system',
        content: 'REMINDER — CURRENT COUNCIL ONLY: ignore any persona lineup visible in the transcript above (the legacy 3-voice LE BÂTISSEUR / LA LANGUE / LA FRÉQUENCE pattern is deprecated). Answer using the ACTIVE LINEUP from the main system prompt: at least 4 distinct members by uppercase ID, including the seated atypical_critical member.'
      });
    }

    // Round Table: pass script + telemetry contract AFTER the transcript (freshest instruction wins)
    if (rtScript) {
      payload.push({ role: 'system', content: rtScript });
    }

    // Map internal UI model ID to DeepSeek actual model endpoint
    const upstreamModel = (model === 'deepseek-v4-pro') ? 'deepseek-reasoner' : (model || 'deepseek-reasoner');

    const resp = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: upstreamModel,
        messages: payload,
        max_tokens: 8192,
        temperature: temp,
        stream: true
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`DeepSeek API ${resp.status}: ${errText}`);
    }

    // Proxy the SSE stream directly back to the client
    return new Response(resp.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});