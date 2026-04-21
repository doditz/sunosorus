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
Be concise, musically literate, and opinionated.`;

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

async function callDeepSeek({ model, system, messages }) {
  const apiKey = Deno.env.get('DEEEPSEEK_API_KEY');
  if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');

  const payload = [
    { role: 'system', content: system },
    ...(messages || []).map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    }))
  ];

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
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
      stream: false
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { messages, model, smas_enabled } = await req.json();

    // Load active memory rules (top 20 by priority) for this user
    const rules = await base44.entities.MemoryRule.filter(
      { created_by: user.email, active: true },
      '-priority',
      20
    );
    const system = buildSystemPrompt(smas_enabled, rules || []);

    let content;
    if (DEEPSEEK_MODELS.includes(model)) {
      content = await callDeepSeek({ model, system, messages });
    } else {
      const history = (messages || [])
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');
      content = await base44.integrations.Core.InvokeLLM({
        prompt: `${system}\n\n---\n\n${history}\n\nAssistant:`,
        model: GEMINI_MAP[model] || 'gemini_3_flash'
      });
    }

    return Response.json({ success: true, content });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});