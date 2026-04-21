import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Internal correction pass: takes a generated Suno prompt (lyrics + style_prompt)
// and rewrites it to comply with the user's sparse memory rules.
// Always uses Base44's internal LLM (cheap + reliable, independent of chosen model).

const CORRECTION_SCHEMA = {
  type: 'object',
  properties: {
    lyrics: { type: 'string' },
    style_prompt: { type: 'string' },
    corrections_applied: {
      type: 'array',
      items: { type: 'string' },
      description: 'Short bullets of what was rewritten and why.'
    }
  },
  required: ['lyrics', 'style_prompt']
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { lyrics, style_prompt, context } = await req.json();

    const rules = await base44.entities.MemoryRule.filter(
      { created_by: user.email, active: true },
      '-priority',
      30
    );

    // No rules → passthrough, no LLM cost.
    if (!rules || rules.length === 0) {
      return Response.json({
        success: true,
        corrected: false,
        result: { lyrics: lyrics || '', style_prompt: style_prompt || '', corrections_applied: [] }
      });
    }

    const rulesBlock = rules
      .map((r, i) => `${i + 1}. [${r.category}|P${r.priority || 5}] ${r.rule}${r.context ? ` (because: ${r.context})` : ''}`)
      .join('\n');

    const prompt = `You are the SUNO PROMPT CORRECTION ENGINE for the H.A.F. Compositor.
Your ONLY job is to rewrite a Suno v5.5 prompt (lyrics + style_prompt) so it strictly complies with the user's learned hard rules below.
Do NOT add creative flourishes. Do NOT change the musical intent. ONLY apply mechanical corrections to obey the rules.

=== HARD RULES (earned from past user corrections — VIOLATING = FAILURE) ===
${rulesBlock}
=== END RULES ===

SUNO v5.5 BASELINE CONSTRAINTS (always enforce):
- style_prompt: <= 1000 chars, comma-separated descriptors, no full sentences.
- lyrics: ANYTHING outside [brackets] will be SUNG. Instrumental cues MUST be bracketed tags only — no parentheses, no prose.
- Tag syntax: atomic tags like [Tag1][Tag2][Tag3]. Never pack multiple concepts into one tag.
- For [Instrumental] tracks: lyrics block must contain ONLY bracketed tags, zero free text.

${context ? `CONTEXT (what the user asked for):\n${context}\n\n` : ''}=== INPUT — lyrics ===
${lyrics || '(empty)'}

=== INPUT — style_prompt ===
${style_prompt || '(empty)'}

Rewrite both fields now. Return the corrected versions + a brief list of corrections_applied.`;

    const corrected = await base44.integrations.Core.InvokeLLM({
      prompt,
      model: 'gemini_3_flash',
      response_json_schema: CORRECTION_SCHEMA
    });

    return Response.json({
      success: true,
      corrected: true,
      rules_applied: rules.length,
      result: {
        lyrics: corrected.lyrics || lyrics || '',
        style_prompt: corrected.style_prompt || style_prompt || '',
        corrections_applied: corrected.corrections_applied || []
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});