import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// Aggregate feedback stats per key (genre, model, tag).
function aggregate(feedbacks, keyFn) {
  const buckets = {};
  for (const fb of feedbacks) {
    const keys = keyFn(fb);
    for (const k of (Array.isArray(keys) ? keys : [keys])) {
      if (!k) continue;
      if (!buckets[k]) buckets[k] = { key: k, count: 0, accepted: 0, tweaked: 0, rejected: 0, magnitude_sum: 0 };
      buckets[k].count += 1;
      buckets[k][fb.rating] = (buckets[k][fb.rating] || 0) + 1;
      buckets[k].magnitude_sum += Number(fb.override_magnitude || 0);
    }
  }
  return Object.values(buckets).map(b => ({
    ...b,
    success_rate: b.count ? Math.round(((b.accepted + b.tweaked * 0.5) / b.count) * 100) : 0,
    avg_override: b.count ? Number((b.magnitude_sum / b.count).toFixed(2)) : 0
  })).sort((a, b) => b.count - a.count);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const generateSuggestions = body?.generate_suggestions !== false;

    const feedbacks = await base44.entities.PromptFeedback.filter(
      { created_by_id: user.id }, '-created_date', 500
    );

    const stats = {
      total: feedbacks.length,
      accepted: feedbacks.filter(f => f.rating === 'accepted').length,
      tweaked: feedbacks.filter(f => f.rating === 'tweaked').length,
      rejected: feedbacks.filter(f => f.rating === 'rejected').length,
      avg_override: feedbacks.length
        ? Number((feedbacks.reduce((s, f) => s + Number(f.override_magnitude || 0), 0) / feedbacks.length).toFixed(2))
        : 0,
      by_genre: aggregate(feedbacks, f => f.genre),
      by_model: aggregate(feedbacks, f => f.model),
      by_tag: aggregate(feedbacks, f => f.tags || [])
    };

    let suggestions = [];
    if (generateSuggestions && feedbacks.length >= 3) {
      // Build a compact context for the agent
      const worst = [...feedbacks]
        .filter(f => f.rating === 'rejected' || (f.override_magnitude || 0) > 0.4)
        .slice(0, 15);

      const sample = worst.map((f, i) => `#${i + 1} [${f.rating}|${f.genre || '-'}|mag=${f.override_magnitude}]
ORIGINAL STYLE: ${(f.original_style_prompt || '').slice(0, 300)}
FINAL STYLE:    ${(f.final_style_prompt || '').slice(0, 300)}
ORIGINAL LYRICS: ${(f.original_lyrics || '').slice(0, 400)}
FINAL LYRICS:    ${(f.final_lyrics || '').slice(0, 400)}`).join('\n\n');

      const existingRules = await base44.entities.MemoryRule.filter(
        { created_by_id: user.id, active: true }, '-priority', 50
      );
      const existingBlock = existingRules.map(r => `- [${r.category}] ${r.rule}`).join('\n') || '(none)';

      const schema = {
        type: 'object',
        properties: {
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                rationale: { type: 'string' },
                proposed_rule: { type: 'string' },
                category: { type: 'string', enum: ['syntax', 'structure', 'lyrics', 'mix', 'style', 'persona', 'other'] },
                priority: { type: 'number' },
                scope_genre: { type: 'string' },
                evidence: { type: 'array', items: { type: 'string' } }
              },
              required: ['title', 'proposed_rule']
            }
          }
        },
        required: ['suggestions']
      };

      const llmOut = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `You are the H.A.F. OPTIMIZATION AGENT.
Analyze the user's prompt-feedback history and produce AT MOST 5 concrete, non-redundant optimization suggestions.
Each suggestion becomes a new imperative HARD RULE in sparse memory if accepted — so be specific, testable, and mechanical.

Do NOT repeat rules already active:
${existingBlock}

Focus on recurring failure patterns across genres/models. Cite short evidence snippets (the user's override deltas).
If you have fewer than 2 solid patterns, return fewer suggestions. Quality over quantity.

=== AGGREGATE STATS (JSON) ===
${JSON.stringify({ by_genre: stats.by_genre.slice(0, 8), by_model: stats.by_model.slice(0, 6), by_tag: stats.by_tag.slice(0, 10) })}

=== WORST-PERFORMING SAMPLES ===
${sample || '(none — skip)'}`,
        model: 'gemini_3_1_pro',
        response_json_schema: schema
      });

      const proposed = llmOut?.suggestions || [];

      // Persist as pending suggestions; dedupe against existing pending ones
      const existingPending = await base44.entities.OptimizationSuggestion.filter(
        { created_by_id: user.id, status: 'pending' }, '-created_date', 100
      );
      const normalize = s => (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      const pendingKeys = new Set(existingPending.map(s => normalize(s.proposed_rule)));

      for (const s of proposed) {
        if (!s?.proposed_rule) continue;
        if (pendingKeys.has(normalize(s.proposed_rule))) continue;
        await base44.entities.OptimizationSuggestion.create({
          title: s.title?.slice(0, 120) || 'Optimization',
          rationale: s.rationale?.slice(0, 800) || '',
          proposed_rule: s.proposed_rule.slice(0, 500),
          category: s.category || 'other',
          priority: Math.max(1, Math.min(10, Number(s.priority) || 6)),
          scope_genre: s.scope_genre || '',
          evidence: (s.evidence || []).slice(0, 5),
          status: 'pending'
        });
      }

      suggestions = await base44.entities.OptimizationSuggestion.filter(
        { created_by_id: user.id, status: 'pending' }, '-priority', 50
      );
    } else {
      suggestions = await base44.entities.OptimizationSuggestion.filter(
        { created_by_id: user.id, status: 'pending' }, '-priority', 50
      );
    }

    return Response.json({ success: true, stats, suggestions });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}