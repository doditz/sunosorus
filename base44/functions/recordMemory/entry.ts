import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Extract hard rules from a user correction message using the cheapest LLM.
// Only creates rules when the user is clearly correcting a previous model output.

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    is_correction: {
      type: 'boolean',
      description: 'True if the user is correcting a mistake in the previous assistant output, OR explicitly commanding the system to remember something.'
    },
    rules: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          rule: { type: 'string', description: 'Imperative hard rule, <= 140 chars.' },
          context: { type: 'string', description: 'What went wrong, <= 120 chars.' },
          category: {
            type: 'string',
            enum: ['syntax', 'structure', 'lyrics', 'mix', 'style', 'persona', 'other']
          },
          priority: { type: 'number', description: '1-10' }
        },
        required: ['rule', 'category']
      }
    }
  },
  required: ['is_correction', 'rules']
};

function dedupeKey(rule) {
  return rule.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { user_message, assistant_message } = await req.json().catch(() => ({}));
    if (!user_message || !assistant_message) {
      return Response.json({ success: true, created: 0, skipped: 'missing_context' });
    }

    const extraction = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are a rule-extraction engine for a music prompt-engineering app (Suno v5.5 + NEURONAS µSMAS).
Analyze the following exchange. Extract rules in exactly TWO cases:
1. The USER is correcting a real mistake the ASSISTANT made.
2. The USER explicitly commands the system to remember something — triggers include: "remember this", "remember that", "note this", "rappelle-toi", "rappelle toi de", "souviens-toi", "retiens", "n'oublie pas". In this case set is_correction=true and convert what they want remembered into a rule.
Convert each item into a terse imperative hard rule the model must follow forever.

Examples of good rules:
- "In Suno lyrics, anything outside [brackets] will be sung — never use parentheses or prose for instrumental cues."
- "Use atomic tags like [Tag1][Tag2][Tag3], never pack multiple concepts into one tag."
- "Never use narrative directions inside lyric blocks for instrumental tracks."

If the user is not correcting anything (just chatting, asking, approving), return is_correction=false and rules=[].

--- ASSISTANT (previous output) ---
${assistant_message}

--- USER (potential correction) ---
${user_message}`,
      model: 'gemini_3_8_flash',
      response_json_schema: EXTRACTION_SCHEMA
    });

    if (!extraction?.is_correction || !Array.isArray(extraction.rules) || extraction.rules.length === 0) {
      return Response.json({ success: true, created: 0 });
    }

    // Load existing rules for dedup (strictly per-user via created_by_id)
    const existing = await base44.entities.MemoryRule.filter({ created_by_id: user.id });
    const existingKeys = new Set(existing.map(r => dedupeKey(r.rule)));

    let created = 0;
    let reinforced = 0;
    for (const r of extraction.rules) {
      const key = dedupeKey(r.rule);
      const match = existing.find(e => dedupeKey(e.rule) === key);
      if (match) {
        await base44.entities.MemoryRule.update(match.id, {
          hit_count: (match.hit_count || 0) + 1,
          priority: Math.min(10, (match.priority || 5) + 1)
        });
        reinforced++;
      } else if (!existingKeys.has(key)) {
        await base44.entities.MemoryRule.create({
          rule: r.rule,
          context: r.context || '',
          category: r.category || 'other',
          priority: r.priority || 5,
          active: true,
          source_excerpt: user_message.slice(0, 500),
          hit_count: 1
        });
        existingKeys.add(key);
        created++;
      }
    }

    return Response.json({ success: true, created, reinforced });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}