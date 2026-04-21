import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MODEL_MAP = {
  'gemini-3-1-pro': 'gemini_3_1_pro',
  'gemini-3-flash': 'gemini_3_flash',
  'gemini-3-1-flash-lite': 'gemini_3_flash'
};

function buildSystemPrompt(smasEnabled) {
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

  return base + (smasEnabled ? smas : '');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { messages, model, smas_enabled } = await req.json();

    const system = buildSystemPrompt(smas_enabled);
    const history = (messages || [])
      .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n');

    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `${system}\n\n---\n\n${history}\n\nAssistant:`,
      model: MODEL_MAP[model] || 'gemini_3_flash'
    });

    return Response.json({ success: true, content: response });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});