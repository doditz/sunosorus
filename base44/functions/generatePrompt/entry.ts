import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// NEURONAS µSMAS system prompt builder
function buildSystemPrompt({ smasEnabled, quebecois, memoryRules = [] }) {
  const base = `You are the Suno H.A.F. Compositor v5.5 prompt engine for the "Humans Are Failing" music project.
You translate raw musical intention into Suno v5.5 API-compliant prompts (lyrics + style).

HARD RULES (Suno v5.5):
- Style prompt: <= 1000 chars, comma-separated descriptors, no sentences.
- Lyrics: use [Section] tags (e.g., [Verse], [Chorus], [Bridge], [Breakdown]).
- No artist names, no copyrighted references.

SWAP LOGIC ENGINE:
If genre is punk/ska/hardcore and instrument is 'trombone', swap to 'sousaphone' or 'serpent baroque'.
If genre is metal and instrument is 'acoustic guitar', swap to '8-string baritone'.
Always prefer esoteric/specific instruments over generic ones.`;

  const smas = `

NEURONAS µSMAS DEBATE MODE ACTIVE — cross-examine through 4 personas before finalizing:
1. DODITZ.AI — The orchestrator. Synthesizes final output.
2. LE BÂTISSEUR — Locks the math: BPM, time signature, song structure integrity.
3. LA LANGUE — Drafts the linguistics: syllable count, rhyme scheme, phonetic feel.
4. LA FRÉQUENCE — Corrects the physics: frequency balance, instrument swaps, mix coherence.

Execute in sequence: Bâtisseur → Langue → Fréquence → DODITZ synthesizes.
Anti-drag-racing: no persona overwrites another; each adds a layer.`;

  const qc = `

QUÉBÉCOIS IDENTITY LOCKED:
Lyrics MUST be authentic Québécois Joual — phonetic spelling (ex: "pis" not "puis", "tsé" not "tu sais", "chu" not "je suis").
Use earned Sacres contextually: tabarnak, câlisse, ostie, criss — not gratuitously.
Register: street-level, working-class, poetic grit.`;

  const memory = memoryRules.length ? `

=== SPARSE MEMORY — HARD RULES LEARNED FROM USER CORRECTIONS ===
These rules were earned the hard way. VIOLATING THEM = FAILURE. Obey them before any creative instinct:
${memoryRules.map((r, i) => `${i + 1}. [${r.category}] ${r.rule}`).join('\n')}
=== END SPARSE MEMORY ===` : '';

  return base + (smasEnabled ? smas : '') + (quebecois ? qc : '') + memory;
}

function buildUserPrompt(params) {
  const parts = [];
  if (params.genre) parts.push(`Genre & Style: ${params.genre}`);
  if (params.bpm) parts.push(`BPM: ${params.bpm}`);
  if (params.structure_preset) parts.push(`Structure: ${params.structure_preset}`);
  if (params.tags?.length) parts.push(`Parameter tags: ${params.tags.join(', ')}`);
  if (params.theme) parts.push(`Theme / Intention: ${params.theme}`);
  if (params.lyrics_draft) parts.push(`Existing lyric draft:\n${params.lyrics_draft}`);
  if (params.notes) parts.push(`Additional notes: ${params.notes}`);
  parts.push(`\nReturn a JSON object with "lyrics" (string with [Section] tags) and "style_prompt" (string, <=1000 chars, comma-separated). Optionally include "persona_notes" with keys "batisseur", "langue", "frequence", "doditz".`);
  return parts.join('\n');
}

// Map UI model choice to InvokeLLM model id (Base44-hosted models)
const GEMINI_MAP = {
  'gemini-3-1-pro': 'gemini_3_1_pro',
  'gemini-3-flash': 'gemini_3_flash',
  'gemini-3-1-flash-lite': 'gemini_3_flash',
  'claude-opus-4-7': 'claude_opus_4_7',
  'claude-sonnet-4-6': 'claude_sonnet_4_6'
};

const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner'];

async function callDeepSeek({ model, systemPrompt, userPrompt }) {
  const apiKey = Deno.env.get('DEEEPSEEK_API_KEY');
  if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt + '\n\nReturn ONLY valid JSON, no markdown fences.' },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 4096,
      temperature: 0.8,
      response_format: { type: 'json_object' }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  // Strip optional ```json fences just in case
  const cleaned = content.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return { lyrics: '', style_prompt: cleaned };
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { smas_enabled, quebecois, model, ...params } = body;

    const rules = await base44.entities.MemoryRule.filter(
      { created_by: user.email, active: true },
      '-priority',
      20
    );
    const systemPrompt = buildSystemPrompt({ smasEnabled: smas_enabled, quebecois, memoryRules: rules || [] });
    const userPrompt = buildUserPrompt(params);

    let result;
    if (DEEPSEEK_MODELS.includes(model)) {
      result = await callDeepSeek({ model, systemPrompt, userPrompt });
    } else {
      result = await base44.integrations.Core.InvokeLLM({
        prompt: `${systemPrompt}\n\n---\n\n${userPrompt}`,
        model: GEMINI_MAP[model] || 'gemini_3_flash',
        response_json_schema: {
          type: 'object',
          properties: {
            lyrics: { type: 'string' },
            style_prompt: { type: 'string' },
            persona_notes: {
              type: 'object',
              properties: {
                batisseur: { type: 'string' },
                langue: { type: 'string' },
                frequence: { type: 'string' },
                doditz: { type: 'string' }
              }
            }
          },
          required: ['lyrics', 'style_prompt']
        }
      });
    }

    // === Internal correction pass ===
    // Rewrite the Suno prompt using Base44's internal LLM + user's sparse memory rules.
    // This runs regardless of which model generated the draft, so DeepSeek/Claude/Gemini
    // outputs all get normalized through the same correction engine.
    let corrections_applied = [];
    if (rules && rules.length > 0) {
      try {
        const rulesBlock = rules
          .map((r, i) => `${i + 1}. [${r.category}|P${r.priority || 5}] ${r.rule}${r.context ? ` (because: ${r.context})` : ''}`)
          .join('\n');

        const corrected = await base44.integrations.Core.InvokeLLM({
          prompt: `You are the SUNO PROMPT CORRECTION ENGINE.
Rewrite the Suno v5.5 prompt below to strictly comply with the user's learned hard rules.
Do NOT change musical intent. ONLY apply mechanical corrections.

=== HARD RULES (violating = failure) ===
${rulesBlock}
=== END RULES ===

SUNO v5.5 BASELINE:
- style_prompt: <= 1000 chars, comma-separated descriptors, no sentences.
- lyrics: anything outside [brackets] gets SUNG. Instrumental cues = bracketed tags only, no parentheses or prose.
- Atomic tag syntax: [Tag1][Tag2][Tag3], never pack multiple concepts in one tag.
- For [Instrumental] tracks: lyrics = bracketed tags ONLY.

=== USER CONTEXT ===
Genre: ${params.genre || '-'} | BPM: ${params.bpm || '-'} | Theme: ${params.theme || '-'}

=== DRAFT lyrics ===
${result.lyrics || '(empty)'}

=== DRAFT style_prompt ===
${result.style_prompt || '(empty)'}

Return corrected lyrics + style_prompt and a brief corrections_applied list.`,
          model: 'gemini_3_flash',
          response_json_schema: {
            type: 'object',
            properties: {
              lyrics: { type: 'string' },
              style_prompt: { type: 'string' },
              corrections_applied: { type: 'array', items: { type: 'string' } }
            },
            required: ['lyrics', 'style_prompt']
          }
        });

        if (corrected?.lyrics) result.lyrics = corrected.lyrics;
        if (corrected?.style_prompt) result.style_prompt = corrected.style_prompt;
        corrections_applied = corrected?.corrections_applied || [];
      } catch (correctionErr) {
        // Correction is best-effort — don't fail the whole generation.
        console.error('Correction pass failed:', correctionErr.message);
      }
    }

    return Response.json({
      success: true,
      result: { ...result, corrections_applied },
      rules_applied: rules?.length || 0
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});