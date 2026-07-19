import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { buildSmasBlock } from './haf_band.ts';
import { defaultState, scoreComplexity, selectLineup, shouldRotate, rotateCouncil, pickPass, buildStatusHeader, buildPassScript, TELEMETRY_CONTRACT } from './smas_engine.ts';

// Today's date for grounding — prevents models from claiming pre-2025 training cutoffs as "current".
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

// Sanitize fenced blocks so Suno copy-paste is clean.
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

    const { messages, model, smas_enabled, memory_enabled = true, personas = [], stay_in_debate = false, debug_smas = false, timezone = 'America/Toronto', session_id = null } = await req.json();

    let smasBlock = '';
    let rtHeader = '';
    let rtScript = '';
    let rtState = null;
    let rtRotation = null;
    if (smas_enabled) {
      const personaRecords = await base44.entities.Persona.filter({ active: true }, '-created_date', 100).catch(() => []);
      if (stay_in_debate) {
        // ROUND TABLE — TS state machine is the authority (header truth, event-driven rotation)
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
        if (rotateReason) rtRotation = rotateCouncil(rtState, personaRecords || [], rotateReason);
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

    if (debug_smas) {
      return Response.json({
        stay_in_debate_flag: stay_in_debate,
        round_table: rtState ? { tier: rtState.tier, T: rtState.T, pass: rtState.pass_type, lineup: rtState.lineup, bench_size: (rtState.bench || []).length, rotation: rtRotation, header: rtHeader } : null,
        continuous_block_present: smasBlock.includes('CONTINUOUS DEBATE MODE — ACTIVE'),
        header_continuous_on: smasBlock.includes('CONTINUOUS DEBATE: ON'),
        lineup_mode: smasBlock.includes('LINEUP MODE: LOCKED') ? 'LOCKED' : (smasBlock.includes('LINEUP MODE: AUTO') ? 'AUTO' : 'NONE'),
        anti_echo_rule_present: smasBlock.includes('ANTI-ECHO PROTOCOL'),
        anti_echo_seated: /■ (PUNK_FACE|ATYP_COMPOSER|CRIT_LYRIC|BOUNDARY_PUSH|GAUNTLET)/.test(smasBlock.split('BENCH (')[0]),
        smas_block_chars: smasBlock.length
      });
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

    const history = (messages || [])
      .map(m => `${m.timestamp ? '[' + fmtTs(m.timestamp, timezone) + '] ' : ''}${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n');
    
    const lineupReminder = (smas_enabled && smasBlock)
      ? `\n\n[SYSTEM REMINDER — CURRENT COUNCIL ONLY: ignore any persona lineup visible in the transcript above (the legacy 3-voice LE BÂTISSEUR / LA LANGUE / LA FRÉQUENCE pattern is deprecated). Answer using the ACTIVE LINEUP from the system prompt: at least 4 distinct members by uppercase ID, including the seated atypical_critical member.]`
      : '';

    const content = await base44.integrations.Core.InvokeLLM({
      prompt: `${system}${rtHeader ? '\n\n' + rtHeader : ''}\n\n---\n\n${history}${lineupReminder}${rtScript ? '\n\n' + rtScript : ''}\n\nAssistant:`,
      model: model || 'gemini_3_1_pro',
      add_context_from_internet: true
    });
    
    let full = typeof content === 'string' ? content : JSON.stringify(content);

    return Response.json({ content: sanitizeFences(full) });
  } catch (error) {
    // Treat integration failure as a gateway timeout as requested for the internal pipeline
    return Response.json({ error: error.message }, { status: 504 });
  }
});