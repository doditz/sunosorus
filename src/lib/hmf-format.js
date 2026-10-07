/**
 * Homemade Format (HMF) for generation history.
 *
 * Entry structure:
 * {lyrics}
 * [Verse] lyrics content...
 * {/lyrics}
 * {style}
 * comma-separated Suno descriptors
 * {/style}
 * {blocked}
 * -tag1 -tag2 -tag3
 * {/blocked}
 *
 * Multiple entries are separated by a blank line between blocks.
 * Only {style}...{/style} is required (matches GenerationLog.required).
 */

export function serializeHMF(logs) {
  return logs.map(log => {
    const parts = [];
    if (log.lyrics) {
      parts.push(`{lyrics}\n${log.lyrics}\n{/lyrics}`);
    }
    if (log.style_prompt) {
      parts.push(`{style}\n${log.style_prompt}\n{/style}`);
    }
    if (log.tags && log.tags.length > 0) {
      parts.push(`{blocked}\n${log.tags.join(' ')}\n{/blocked}`);
    }
    return parts.join('\n');
  }).filter(Boolean).join('\n\n');
}

export function parseHMF(text) {
  if (!text || !text.trim()) return [];

  // Split into entries by {lyrics} or {style} markers — each entry starts at the first tag.
  const entryStarts = [];
  const re = /\{(lyrics|style|blocked)\}/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    // An entry boundary is a {lyrics} or (if no lyrics) a {style} that isn't inside another block.
    if (m[1] === 'lyrics' || m[1] === 'style') {
      entryStarts.push(m.index);
    }
  }

  if (entryStarts.length === 0) return [];

  const entries = [];
  for (let i = 0; i < entryStarts.length; i++) {
    const start = entryStarts[i];
    const end = i + 1 < entryStarts.length ? entryStarts[i + 1] : text.length;
    const chunk = text.slice(start, end);

    const lyricsMatch = chunk.match(/\{lyrics\}\s*([\s\S]*?)\{\/lyrics\}/);
    const styleMatch = chunk.match(/\{style\}\s*([\s\S]*?)\{\/style\}/);
    const blockedMatch = chunk.match(/\{blocked\}\s*([\s\S]*?)\{\/blocked\}/);

    const lyrics = lyricsMatch ? lyricsMatch[1].trim() : '';
    const style_prompt = styleMatch ? styleMatch[1].trim() : '';
    const blockedRaw = blockedMatch ? blockedMatch[1].trim() : '';
    const tags = blockedRaw.split(/\s+/).map(t => t.replace(/^-/, '')).filter(Boolean);

    // Require at least a style_prompt (GenerationLog.required)
    if (!style_prompt) continue;

    entries.push({
      source: 'builder',
      genre: '',
      model: 'manual',
      smas_enabled: false,
      style_prompt,
      lyrics,
      tags,
    });
  }

  return entries;
}

export const HMF_EXAMPLE = `{lyrics}
[Verse] Some lyrics here
[Chorus] More lyrics
{/lyrics}
{style}
dark 808s, trap, aggressive, 140 BPM
{/style}
{blocked}
-clean -acoustic -guitar
{/blocked}`;