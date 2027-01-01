/**
 * Inter-generation history: fetches the user's recent finalized Suno prompts
 * from GenerationLog and formats them into a context block so the model
 * can avoid repeating the same style/lyrics across sessions.
 *
 * @param {object} base44 - The Base44 SDK client (from createClientFromRequest).
 * @param {string} userEmail - The authenticated user's email (for RLS scoping).
 * @param {object} [opts]
 * @param {number} [opts.limit=15] - Max records to fetch.
 * @param {string|null} [opts.excludeSessionId] - Current session ID to exclude (optional).
 * @returns {Promise<string>} A formatted context block string (empty if no history).
 */
export async function buildGenerationHistoryBlock(base44, userId, opts = {}) {
  const { limit = 15, excludeSessionId = null } = opts;
  if (!userId) return '';
  try {
    const records = await base44.entities.GenerationLog.filter(
      { created_by_id: userId },
      '-created_date',
      limit
    );
    if (!records || records.length === 0) return '';

    const entries = records
      .filter(r => excludeSessionId ? r.session_id !== excludeSessionId : true)
      .map((r, i) => {
        const genre = r.genre || '?';
        const bpm = r.bpm ? `${r.bpm} BPM` : '';
        const styleExcerpt = (r.style_prompt || '').slice(0, 200);
        const lyricsExcerpt = (r.lyrics || '').slice(0, 150);
        const tags = r.tags?.length ? r.tags.join(', ') : '';
        return `--- GEN #${i + 1} [${genre}${bpm ? ' · ' + bpm : ''}]${tags ? ' · ' + tags : ''} ---\nSTYLE: ${styleExcerpt}${styleExcerpt.length >= 200 ? '…' : ''}\nLYRICS: ${lyricsExcerpt}${lyricsExcerpt.length >= 150 ? '…' : ''}`;
      })
      .join('\n');

    return `\n\n=== INTER-GENERATION HISTORY — PREVIOUSLY GENERATED PROMPTS (PRIVATE, PER-USER) ===
The following Suno prompts have ALREADY been generated for this user. These are PRIVATE records — they belong to this user only and are never shared with anyone else.
BEFORE you finalize any new prompt, scan this list. DO NOT produce the same style combinations, the same lyric structures, or the same instrument/mood pairings.
Your job is to DIVERSIFY — propose something that hasn't been done yet, or evolve an existing direction in a meaningfully different way.
TRANSPARENCY RULE: If the user's current request overlaps with any generation listed below, you MUST briefly mention it (e.g. "I see GEN #3 already explored X — here's how this one differs:") before presenting your new proposal. If there is no overlap, state that you checked the history and confirmed no repetition.

${entries}
=== END INTER-GENERATION HISTORY ===`;
  } catch (e) {
    console.warn('Failed to load generation history:', e?.message || e);
    return '';
  }
}