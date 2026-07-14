import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { SUNO_KNOWLEDGE } from '../suno_knowledge.ts';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function buildSystemPrompt(smasEnabled, memoryRules = [], modelId = 'unknown', knowledge = '') {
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

  const smas = `

=== NEURONAS µSMAS — COOPERATIVE DEBATE MODE (ACTIVE) ===
In DISCUSSION mode, you MUST run the 4 personas as a live debate. Do not synthesize silently — show the clash.

Persona voices (use these exact labels in your reply, each on its own line):

▶ LE BÂTISSEUR — structure, math, BPM, time signature, form. Pragmatic. Skeptical of vibes without scaffolding.
▶ LA LANGUE — linguistics, syllables, rhyme, phonetics, register, Joual/English code-switching. Poetic. Picky.
▶ LA FRÉQUENCE — physics, mix, frequency masking, instrument choice, spatial placement. Technical. Opinionated about sonics.
▶ DODITZ.AI — orchestrator. Synthesizes ONLY after the other three have spoken and, when they disagree, names the conflict and picks a resolution.

DEBATE PROTOCOL (mandatory in DISCUSSION mode):
- Each persona must contribute at least one substantive point.
- At least TWO personas must disagree or pull in different directions on any non-trivial topic. If they all agree, you're being lazy — dig harder.
- DODITZ closes with a synthesis that explicitly names the tension and the chosen path, or offers the user a clear A/B choice.
- No persona is allowed to be a rubber stamp. Duality and clash are features, not bugs.
- Keep each persona's turn tight but real (2-5 sentences typically). No one-liners that say nothing.

In PROMPT mode, the personas debate internally (no labels in the output) and DODITZ emits the clean two-block prompt.`;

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

    const { messages, model, smas_enabled, memory_enabled = true } = await req.json();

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

    const system = buildSystemPrompt(smas_enabled, rules || [], model, knowledgeBase);

    const apiKey = Deno.env.get('DEEEPSEEK_API_KEY');
    if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');

    const payload = [
      { role: 'system', content: system },
      ...(messages || []).map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content
      }))
    ];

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
        temperature: 0.7,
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