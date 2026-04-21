import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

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

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      saved_prompt_id, genre, bpm, model, smas_enabled, tags,
      original_lyrics, original_style_prompt,
      final_lyrics, final_style_prompt,
      sparse_corrections_count, rating, notes
    } = body;

    const lyricsDelta = overrideMagnitude(original_lyrics, final_lyrics);
    const styleDelta = overrideMagnitude(original_style_prompt, final_style_prompt);
    const magnitude = Math.max(lyricsDelta, styleDelta);

    const record = await base44.entities.PromptFeedback.create({
      saved_prompt_id, genre, bpm, model,
      smas_enabled: !!smas_enabled,
      tags: tags || [],
      original_lyrics, original_style_prompt,
      final_lyrics: final_lyrics || original_lyrics,
      final_style_prompt: final_style_prompt || original_style_prompt,
      override_magnitude: Number(magnitude.toFixed(3)),
      sparse_corrections_count: sparse_corrections_count || 0,
      rating: rating || (magnitude < 0.15 ? 'accepted' : magnitude < 0.5 ? 'tweaked' : 'rejected'),
      notes
    });

    return Response.json({ success: true, record });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});