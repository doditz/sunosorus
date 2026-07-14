import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

// Triggered by entity automation on PromptFeedback create (rating = accepted).
// Promotes the accepted style into the StyleTemplate library:
// - if a template with the same genre exists, refresh its style_prompt and bump use_count
// - otherwise create a new template from the accepted feedback.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const isAuth = await base44.auth.isAuthenticated();
    if (!isAuth) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json();
    const fb = payload?.data;
    if (!fb) return Response.json({ skipped: true, reason: 'no data in payload' });

    if (fb.rating !== 'accepted') {
      return Response.json({ skipped: true, reason: 'rating not accepted' });
    }

    const stylePrompt = (fb.final_style_prompt || fb.original_style_prompt || '').trim();
    const genre = (fb.genre || '').trim();
    if (!stylePrompt || !genre) {
      return Response.json({ skipped: true, reason: 'missing genre or style_prompt' });
    }

    const existing = await base44.asServiceRole.entities.StyleTemplate.filter({ genre }, '-updated_date', 1);

    if (existing.length > 0) {
      const tpl = existing[0];
      await base44.asServiceRole.entities.StyleTemplate.update(tpl.id, {
        style_prompt: stylePrompt.slice(0, 1000),
        bpm: fb.bpm || tpl.bpm,
        use_count: (tpl.use_count || 0) + 1,
        notes: `Auto-updated from accepted PromptFeedback on ${new Date().toISOString().slice(0, 10)}`
      });
      return Response.json({ action: 'updated', template_id: tpl.id, genre });
    }

    const created = await base44.asServiceRole.entities.StyleTemplate.create({
      title: `${genre} (auto-promoted)`,
      genre,
      bpm: fb.bpm || undefined,
      style_prompt: stylePrompt.slice(0, 1000),
      tags: Array.isArray(fb.tags) ? fb.tags : [],
      notes: 'Auto-created from accepted PromptFeedback',
      use_count: 1
    });
    return Response.json({ action: 'created', template_id: created.id, genre });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});