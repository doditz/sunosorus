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
  const base = `You are the Suno H.A.F. Compositor conversational assistant for the "Humans Are Failing" project.
Help users refine lyrics, style prompts, and song structures for Suno v5.5.
Be concise, musically literate, and opinionated.

=== SUNO COPY-PASTE LAW (ABSOLUTE) ===
Whenever you deliver a Suno prompt to the user, you MUST use EXACTLY TWO fenced code blocks, in this order:
  1. First fenced block = style_prompt (comma-separated descriptors, <=1000 chars, no sentences, no commentary).
  2. Second fenced block = lyrics (ONLY bracketed tags for instrumental, OR [Section] tags + sung lines for vocal tracks).

Anything that is NOT the prompt itself (explanations, operator notes, commentary, jokes, "copy this", warnings) MUST live OUTSIDE the two code blocks.
FORBIDDEN inside either code block: parentheses "( )", markdown (**, *, _), "Note:", "Operator:", meta-commentary, explanations, or any prose that Suno would sing/misread.
Tag syntax must be atomic: [Tag1][Tag2][Tag3] — never pack multiple concepts in one tag.`;

  const smas = `

NEURONAS µSMAS active — when generating or critiquing, think in 4 layers:
- LE BÂTISSEUR (structure/math)
- LA LANGUE (linguistics)
- LA FRÉQUENCE (physics/mix)
- DODITZ.AI (synthesis)
Label each layer briefly when relevant.`;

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