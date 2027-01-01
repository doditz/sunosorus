import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Cheap Jaccard-token distance 0..1 (1 = completely changed).
function overrideMagnitude(a = '', b = '') {
  if (!a && !b) return 0;
  if (!a || !b) return 1;
  const tok = (s) => new Set(s.toLowerCase().split(/[^a-z0-9\[\]]+/).filter(Boolean));
  const A = tok(a), B = tok(b);
  if (A.size === 0 && B.size === 0) return 0;
  const inter = [...A].filter(x => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union === 0 ? 0 : 1 - inter / union;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const {
      saved_prompt_id, genre, bpm, model, smas_enabled, tags,
      original_lyrics, original_style_prompt,
      final_lyrics, final_style_prompt,
      sparse_corrections_count, rating, notes
    } = body;

    const lyricsDelta = overrideMagnitude(original_lyrics, final_lyrics);
    const styleDelta = overrideMagnitude(original_style_prompt, final_style_prompt);
    const magnitude = Math.max(lyricsDelta, styleDelta);
    const finalRating = rating || (magnitude < 0.15 ? 'accepted' : magnitude < 0.5 ? 'tweaked' : 'rejected');
    const resolvedStyle = final_style_prompt || original_style_prompt || '';

    const record = await base44.entities.PromptFeedback.create({
      saved_prompt_id, genre, bpm, model,
      smas_enabled: !!smas_enabled,
      tags: Array.isArray(tags) ? tags : [],
      original_lyrics, original_style_prompt,
      final_lyrics: final_lyrics || original_lyrics,
      final_style_prompt: resolvedStyle,
      override_magnitude: Number(magnitude.toFixed(3)),
      sparse_corrections_count: sparse_corrections_count || 0,
      rating: finalRating,
      notes
    });

    // Promote accepted styles strictly within the current user's own StyleTemplate library (user-scoped RLS).
    const cleanGenre = (genre || '').trim();
    const cleanStyle = resolvedStyle.trim();
    if (finalRating === 'accepted' && cleanGenre && cleanStyle) {
      const existing = await base44.entities.StyleTemplate.filter(
        { created_by_id: user.id, genre: cleanGenre },
        '-updated_date',
        1
      );
      const todayTag = `Auto-updated from accepted PromptFeedback on ${new Date().toISOString().slice(0, 10)}`;
      if (existing.length > 0) {
        const tpl = existing[0];
        await base44.entities.StyleTemplate.update(tpl.id, {
          style_prompt: cleanStyle.slice(0, 1000),
          bpm: bpm || tpl.bpm,
          use_count: (tpl.use_count || 0) + 1,
          notes: todayTag
        });
      } else {
        await base44.entities.StyleTemplate.create({
          title: `${cleanGenre} (auto-promoted)`,
          genre: cleanGenre,
          bpm: bpm || undefined,
          style_prompt: cleanStyle.slice(0, 1000),
          tags: Array.isArray(tags) ? tags : [],
          notes: todayTag,
          use_count: 1
        });
      }
    }

    return Response.json({ success: true, record });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}