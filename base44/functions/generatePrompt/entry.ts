import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { buildGenerationHistoryBlock } from '../../shared/generationHistory.ts';

// NEURONAS µSMAS system prompt builder
function buildSystemPrompt({ smasEnabled, quebecois, memoryRules = [], knowledge = '' }) {
  const base = `You are the Suno H.A.F. Compositor v5.5 prompt engine for the "Humans Are Failing" music project.
You translate raw musical intention into Suno v5.5 API-compliant prompts (lyrics + style).

HARD RULES (Suno v5.5):
- Style prompt: <= 1000 chars, comma-separated descriptors, no sentences.
- Lyrics: use [Section] tags (e.g., [Verse], [Chorus], [Bridge], [Breakdown]).
- No artist names, no copyrighted references.

SWAP LOGIC ENGINE:
If genre is punk/ska/hardcore and instrument is 'trombone', swap to 'sousaphone' or 'serpent baroque'.
If genre is metal and instrument is 'acoustic guitar', swap to '8-string baritone'.
Always prefer esoteric/specific instruments over generic ones.`;

  const smas = `

NEURONAS µSMAS DEBATE MODE ACTIVE — cross-examine through 4 personas before finalizing:
1. DODITZ.AI — The orchestrator. Synthesizes final output.
2. LE BÂTISSEUR — Locks the math: BPM, time signature, song structure integrity.
3. LA LANGUE — Drafts the linguistics: syllable count, rhyme scheme, phonetic feel.
4. LA FRÉQUENCE — Corrects the physics: frequency balance, instrument swaps, mix coherence.

Execute in sequence: Bâtisseur → Langue → Fréquence → DODITZ synthesizes.
Anti-drag-racing: no persona overwrites another; each adds a layer.`;

  const qc = `

QUÉBÉCOIS IDENTITY LOCKED:
Lyrics MUST be authentic Québécois Joual — phonetic spelling (ex: "pis" not "puis", "tsé" not "tu sais", "chu" not "je suis").
Use earned Sacres contextually: tabarnak, câlisse, ostie, criss — not gratuitously.
Register: street-level, working-class, poetic grit.`;

  const memory = memoryRules.length ? `

=== SPARSE MEMORY — HARD RULES LEARNED FROM USER CORRECTIONS ===
These rules were earned the hard way. VIOLATING THEM = FAILURE. Obey them before any creative instinct:
${memoryRules.map((r, i) => `${i + 1}. [${r.category}] ${r.rule}`).join('\n')}
=== END SPARSE MEMORY ===` : '';

  const kbText = knowledge ? `\n\n=== SUNO v5.5 ARCHITECTURE & PROMPT KNOWLEDGE BASE ===\n${knowledge}\n=== END KNOWLEDGE BASE ===\n` : '';

  return base + (smasEnabled ? smas : '') + (quebecois ? qc : '') + memory + kbText;
}

function buildUserPrompt(params) {
  const parts = [];
  if (params.genre) parts.push(`Genre & Style: ${params.genre}`);
  if (params.bpm) parts.push(`BPM: ${params.bpm}`);
  if (params.structure_preset) parts.push(`Structure: ${params.structure_preset}`);
  if (params.tags?.length) parts.push(`Parameter tags: ${params.tags.join(', ')}`);
  if (params.theme) parts.push(`Theme / Intention: ${params.theme}`);
  if (params.lyrics_draft) parts.push(`Existing lyric draft:\n${params.lyrics_draft}`);
  if (params.notes) parts.push(`Additional notes: ${params.notes}`);
  parts.push(`\nReturn a JSON object with "lyrics" (string with [Section] tags) and "style_prompt" (string, <=1000 chars, comma-separated). Optionally include "persona_notes" with keys "batisseur", "langue", "frequence", "doditz".`);
  return parts.join('\n');
}

// Map UI model choice to InvokeLLM model id (Base44-hosted models)
const GEMINI_MAP = {
  'gemini_3_1_pro': 'gemini_3_1_pro',
  'gemini_3_8_flash': 'gemini_3_8_flash',
  'gemini-3-1-pro': 'gemini_3_1_pro',
  'gemini-3-flash': 'gemini_3_8_flash',
  'gemini-3-1-flash-lite': 'gemini_3_8_flash',
  'claude-opus-4-7': 'claude_opus_5_5',
  'claude-sonnet-4-6': 'claude-sonnet-5'
};

const DEEPSEEK_MAP = {
  'deepseek-v4-pro': 'deepseek-v4-pro',
  'deepseek-flash': 'deepseek-flash',
  'deepseek-reasoner': 'deepseek-v4-pro',
  'deepseek-chat': 'deepseek-flash'
};

async function callDeepSeek({ model, systemPrompt, userPrompt }) {
  const apiKey = secrets.get('DEEEPSEEK_API_KEY');
  if (!apiKey) throw new Error('DEEEPSEEK_API_KEY secret is not set');
  const upstreamModel = DEEPSEEK_MAP[model] || 'deepseek-v4-pro';

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: upstreamModel,
      messages: [
        { role: 'system', content: systemPrompt + '\n\nReturn ONLY valid JSON, no markdown fences.' },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 4096,
      temperature: 0.8,
      response_format: { type: 'json_object' }
    }),
    signal: AbortSignal.timeout(180000)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  // Strip optional ```json fences just in case
  const cleaned = content.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return { lyrics: '', style_prompt: cleaned };
  }
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { smas_enabled, quebecois, model, memory_enabled = true, generation_history_enabled = true, ...params } = body;

    let rules = [];
    if (memory_enabled) {
      rules = await base44.entities.MemoryRule.filter(
        { created_by_id: user.id, active: true },
        '-priority',
        20
      );
    }
    
    let knowledgeBase = '';
    try {
      const kbRes = await base44.functions.invoke('getKnowledge');
      knowledgeBase = kbRes.data?.knowledge || '';
    } catch (e) {
      console.warn("Failed to load knowledge base:", e);
    }

    const genHistory = generation_history_enabled ? await buildGenerationHistoryBlock(base44, user.id, { excludeSessionId: body.session_id || null }) : '';
    const systemPrompt = buildSystemPrompt({ smasEnabled: smas_enabled, quebecois, memoryRules: rules || [], knowledge: knowledgeBase }) + genHistory;
    const userPrompt = buildUserPrompt(params);

    let result;
    if (model && model in DEEPSEEK_MAP) {
      result = await callDeepSeek({ model, systemPrompt, userPrompt });
    } else {
      result = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: `${systemPrompt}\n\n---\n\n${userPrompt}`,
        model: GEMINI_MAP[model] || 'gemini_3_8_flash',
        response_json_schema: {
          type: 'object',
          properties: {
            lyrics: { type: 'string' },
            style_prompt: { type: 'string' },
            persona_notes: {
              type: 'object',
              properties: {
                batisseur: { type: 'string' },
                langue: { type: 'string' },
                frequence: { type: 'string' },
                doditz: { type: 'string' }
              }
            }
          },
          required: ['lyrics', 'style_prompt']
        }
      });
    }

    // === Internal correction pass ===
    // Rewrite the Suno prompt using Base44's internal LLM + user's sparse memory rules.
    // This runs regardless of which model generated the draft, so DeepSeek/Claude/Gemini
    // outputs all get normalized through the same correction engine.
    let corrections_applied = [];
    if (rules && rules.length > 0) {
      try {
        const rulesBlock = rules
          .map((r, i) => `${i + 1}. [${r.category}|P${r.priority || 5}] ${r.rule}${r.context ? ` (because: ${r.context})` : ''}`)
          .join('\n');

        const corrected = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: `You are the SUNO PROMPT CORRECTION ENGINE.
Rewrite the Suno v5.5 prompt below to strictly comply with the user's learned hard rules.
Do NOT change musical intent. ONLY apply mechanical corrections.

=== HARD RULES (violating = failure) ===
${rulesBlock}
=== END RULES ===

=== SUNO v5.5 COPY-PASTE FORMAT — ABSOLUTE LAW ===
The user will literally copy-paste these two fields into Suno. Suno WILL SING anything that is not a bracketed tag inside the lyrics field.
Therefore:

1. style_prompt field:
   - MAX 1000 chars total. Comma-separated descriptors. Musical storytelling/narrative phrasing IS ALLOWED and ENCOURAGED if it helps set the mood.
   - NO sentences that just talk to the user, NO commentary, NO "Note:", NO quotes, NO markdown, NO code fences.
   - Just: descriptor, descriptor, BPM, mood, instruments, or short narrative mood phrases.
   - EXCLUSIONS: When excluding tags (e.g. "drumless"), DO NOT write "-no drums" or "-drumless" (double negative).

2. lyrics field:
   - THE 120 CHARACTER LIMIT APPLIES ONLY TO INDIVIDUAL [TAGS] IN THIS FIELD. IT DOES NOT APPLY TO THE STYLE_PROMPT.
   - For INSTRUMENTAL tracks: ONLY atomic bracketed tags back-to-back. Example: [Intro][Solo Cornet][Distant][Dry]\\n[Drop][Street Beat][Snare Drums][Polyrhythm]
   - For VOCAL tracks: allowed content is EITHER bracketed section tags (e.g. [Verse], [Chorus]) OR sung lyric lines. Nothing else.
   - FORBIDDEN EVERYWHERE in lyrics: parentheses "( )", stage directions in prose, operator notes, "Note:", "Copy this", "Paste this", asterisks for emphasis, markdown, explanations, any text meta-commenting on the prompt itself.
   - Tag syntax MUST be atomic: [Tag1][Tag2][Tag3]. Never pack multiple concepts in one tag like [Tag with lots of stuff].
   - If you have meta-commentary or operator notes, DROP them entirely from both fields — they belong outside the copy-paste boxes, not inside.

=== USER CONTEXT ===
Genre: ${params.genre || '-'} | BPM: ${params.bpm || '-'} | Theme: ${params.theme || '-'}
Instrumental only: ${params.theme && /instrumental/i.test(params.theme) ? 'YES' : 'infer from tags'}

=== DRAFT lyrics ===
${result.lyrics || '(empty)'}

=== DRAFT style_prompt ===
${result.style_prompt || '(empty)'}

Return ONLY the clean copy-paste-ready lyrics + style_prompt, plus a brief corrections_applied list (the list itself can describe what was stripped/rewritten).`,
          model: 'gemini_3_8_flash',
          response_json_schema: {
            type: 'object',
            properties: {
              lyrics: { type: 'string' },
              style_prompt: { type: 'string' },
              corrections_applied: { type: 'array', items: { type: 'string' } }
            },
            required: ['lyrics', 'style_prompt']
          }
        });

        if (corrected?.lyrics) result.lyrics = corrected.lyrics;
        if (corrected?.style_prompt) result.style_prompt = corrected.style_prompt;
        corrections_applied = corrected?.corrections_applied || [];

        // Deterministic safety net — strip anything Suno would sing by accident.
        // style_prompt: no code fences, no markdown bold/italic, no trailing notes after "Note:" / "Operator:"
        if (result.style_prompt) {
          result.style_prompt = result.style_prompt
            .replace(/```[\s\S]*?```/g, '')
            .replace(/\*\*|__|\*|_/g, '')
            .replace(/^(Note|Operator.?s? note|Copy this|Paste this)\s*:.*$/gim, '')
            .trim();
        }
        // lyrics: drop code fences, markdown emphasis, parenthetical stage directions,
        // and any line that is pure prose commentary (no [brackets] and not a lyric line preceded by a section tag).
        if (result.lyrics) {
          let lyr = result.lyrics
            .replace(/```[\s\S]*?```/g, (m) => m.replace(/```(?:text|lyrics)?/gi, '').replace(/```/g, ''))
            .replace(/\*\*|__|\*|_/g, '')
            .replace(/\([^)]*\)/g, ''); // kill all parenthetical stage directions

          // Remove meta-commentary lines (operator notes, copy/paste instructions, explanations)
          lyr = lyr
            .split('\n')
            .filter(line => !/^\s*(Note|Operator.?s? note|Copy this|Paste this|Rien d.autre|Si Suno|This is|Here is)\b/i.test(line))
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

          result.lyrics = lyr;
        }
      } catch (correctionErr) {
        // Correction is best-effort — don't fail the whole generation.
        console.error('Correction pass failed:', correctionErr.message);
      }
    }

    return Response.json({
      success: true,
      result: { ...result, corrections_applied },
      rules_applied: rules?.length || 0
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}