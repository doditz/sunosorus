import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { suggestion_id, action } = await req.json().catch(() => ({}));
    if (!suggestion_id || !action) {
      return Response.json({ error: 'suggestion_id and action required' }, { status: 400 });
    }

    const suggestion = await base44.entities.OptimizationSuggestion.filter(
      { id: suggestion_id, created_by_id: user.id }
    );
    const s = suggestion?.[0];
    if (!s) return Response.json({ error: 'Not found' }, { status: 404 });

    if (action === 'accept') {
      await base44.entities.MemoryRule.create({
        rule: s.proposed_rule,
        context: `Auto-optimized from feedback analysis: ${s.rationale || s.title}`.slice(0, 500),
        category: s.category || 'other',
        priority: s.priority || 6,
        active: true,
        source_excerpt: (s.evidence && s.evidence[0]) || '',
        hit_count: 0
      });
      await base44.entities.OptimizationSuggestion.update(suggestion_id, { status: 'accepted' });
      return Response.json({ success: true, applied: true });
    }

    if (action === 'reject') {
      await base44.entities.OptimizationSuggestion.update(suggestion_id, { status: 'rejected' });
      return Response.json({ success: true, rejected: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}