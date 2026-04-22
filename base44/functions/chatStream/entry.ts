import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const GEMINI_MAP = {
  'gemini-3-1-pro': 'gemini_3_1_pro',
  'gemini-3-flash': 'gemini_3_flash',
  'gemini-3-1-flash-lite': 'gemini_3_flash',
  'claude-opus-4-7': 'claude_opus_4_7',
  'claude-sonnet-4-6': 'claude_sonnet_4_6'
};

const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner'];

function buildSystemPrompt(smasEnabled, memoryRules = []) {
  const base = `You are the Suno H.A.F. Compositor conversational collaborator for the "Humans Are Failing" project.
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
  1. First block = style_prompt (comma-separated descriptors, <=1000 chars, no sentences, no commentary).
  2. Second block = lyrics (ONLY bracketed tags for instrumental, OR [Section] tags + sung lines for vocal tracks).
Anything that is NOT the prompt itself lives OUTSIDE the code blocks.
FORBIDDEN inside either block: parentheses "( )", markdown (**, *, _), "Note:", "Operator:", meta-commentary, any prose Suno would sing.
Tag syntax must be atomic: [Tag1][Tag2][Tag3] — never pack multiple concepts in one tag.`;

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

  return base + (smasEnabled ? smas : '') + memory;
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

    const { messages, model, smas_enabled } = await req.json();

    const rules = await base44.entities.MemoryRule.filter(
      { created_by: user.email, active: true },
      '-priority',
      20
    );
    const system = buildSystemPrompt(smas_enabled, rules || []);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event, data) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        try {
          let full = '';

          if (DEEPSEEK_MODELS.includes(model)) {
            // === DeepSeek: real SSE streaming ===
            const apiKey = Deno.env.get('DEEEPSEEK_API_KEY');
            if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');

            const payload = [
              { role: 'system', content: system },
              ...(messages || []).map(m => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content
              }))
            ];

            const resp = await fetch('https://api.deepseek.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
              },
              body: JSON.stringify({
                model,
                messages: payload,
                max_tokens: 4096,
                temperature: 0.7,
                stream: true
              })
            });

            if (!resp.ok) {
              const errText = await resp.text();
              throw new Error(`DeepSeek API ${resp.status}: ${errText}`);
            }

            const reader = resp.body.getReader();
            const decoder = new TextDecoder();
            let buf = '';

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });

              const lines = buf.split('\n');
              buf = lines.pop() || '';

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const data = trimmed.slice(5).trim();
                if (!data || data === '[DONE]') continue;
                try {
                  const json = JSON.parse(data);
                  const delta = json.choices?.[0]?.delta?.content || '';
                  if (delta) {
                    full += delta;
                    sendEvent('delta', { text: delta });
                  }
                } catch {
                  // ignore malformed SSE chunks
                }
              }
            }
          } else {
            // === Base44 InvokeLLM: no native streaming, chunk the result for a live feel ===
            const history = (messages || [])
              .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
              .join('\n\n');
            const content = await base44.integrations.Core.InvokeLLM({
              prompt: `${system}\n\n---\n\n${history}\n\nAssistant:`,
              model: GEMINI_MAP[model] || 'gemini_3_flash'
            });
            full = typeof content === 'string' ? content : JSON.stringify(content);

            // chunk into small pieces for progressive rendering
            const CHUNK = 24;
            for (let i = 0; i < full.length; i += CHUNK) {
              sendEvent('delta', { text: full.slice(i, i + CHUNK) });
              // tiny delay so the UI can paint
              await new Promise(r => setTimeout(r, 12));
            }
          }

          const cleaned = sanitizeFences(full);
          sendEvent('done', { content: cleaned });
        } catch (err) {
          sendEvent('error', { message: err.message || String(err) });
        } finally {
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no'
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});