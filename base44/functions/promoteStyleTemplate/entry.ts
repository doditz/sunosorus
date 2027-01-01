import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Triggered by entity workflow on PromptFeedback create (rating = accepted).
// Verifies the real PromptFeedback record from the database and scopes StyleTemplate
// updates strictly to that feedback author's own created_by_id — never across users.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Administrator required' }, { status: 403 });

    const payload = await req.json().catch(() => ({}));
    const feedbackId = payload?.event?.entity_id || payload?.entity_id || payload?.data?.id;
    if (!feedbackId) return Response.json({ skipped: true, reason: 'missing verified feedback id' });

    const fb = await base44.asServiceRole.entities.PromptFeedback.get(feedbackId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!fb) return Response.json({ skipped: true, reason: 'feedback record not found' });
    if (fb.rating !== 'accepted') return Response.json({ skipped: true, reason: 'rating not accepted' });

    const ownerId = fb.created_by_id;
    const stylePrompt = (fb.final_style_prompt || fb.original_style_prompt || '').trim();
    const genre = (fb.genre || '').trim();
    if (!ownerId || !stylePrompt || !genre) {
      return Response.json({ skipped: true, reason: 'missing owner, genre, or style_prompt' });
    }

    const existing = await base44.asServiceRole.entities.StyleTemplate.filter(
      { created_by_id: ownerId, genre },
      '-updated_date',
      1
    );

    if (existing.length > 0) {
      const tpl = existing[0];
      const todayTag = `Auto-updated from accepted PromptFeedback on ${new Date().toISOString().slice(0, 10)}`;
      if (tpl.style_prompt === stylePrompt.slice(0, 1000) && tpl.notes === todayTag) {
        return Response.json({ skipped: true, reason: 'already synced', template_id: tpl.id });
      }
      await base44.asServiceRole.entities.StyleTemplate.update(tpl.id, {
        style_prompt: stylePrompt.slice(0, 1000),
        bpm: fb.bpm || tpl.bpm,
        use_count: (tpl.use_count || 0) + 1,
        notes: todayTag
      });
      return Response.json({ action: 'updated', template_id: tpl.id, genre });
    }

    // Only create via service role when the feedback author is the admin account itself;
    // regular users promote under their own user token inside recordPromptFeedback so created_by_id stays theirs.
    if (ownerId !== user.id) {
      return Response.json({ skipped: true, reason: 'handled under user-scoped client' });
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
}