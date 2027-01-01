import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const REPORT_KEY = 'KB_WEEKLY_OPTIMIZATION_REPORT';

// Runs weekly via scheduled automation. Audits all KnowledgeBase entries for
// consistency, produces a summary + proposed fixes, and stores the result in a
// dedicated report entry (REPORT_KEY). It NEVER rewrites the source entries.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Administrator required' }, { status: 403 });

    const entries = await base44.asServiceRole.entities.KnowledgeBase.list('-updated_date', 100);
    const sources = entries.filter(e => e.key !== REPORT_KEY);
    if (sources.length === 0) {
      return Response.json({ skipped: true, reason: 'no KnowledgeBase entries to audit' });
    }

    const corpus = sources
      .map(e => `=== ENTRY KEY: ${e.key} (${(e.content || '').length} chars) ===\n${(e.content || '').slice(0, 12000)}`)
      .join('\n\n');

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `You are a knowledge-base auditor for a Suno v5.5 music prompt-engineering app.
Audit the following KnowledgeBase entries. Do NOT invent facts not present in the entries.

Produce:
1. A concise summary of what the knowledge base currently covers (per entry key).
2. Inconsistencies: contradictions between entries, duplicated content, outdated or conflicting rules.
3. Proposed fixes: for each inconsistency, a concrete proposed rewrite or merge (quote the exact text involved).
4. Gaps: topics referenced but never defined.

If everything is consistent, say so explicitly — do not fabricate issues.

${corpus}`,
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          inconsistencies: { type: 'array', items: { type: 'string' } },
          proposed_fixes: { type: 'array', items: { type: 'string' } },
          gaps: { type: 'array', items: { type: 'string' } }
        },
        required: ['summary', 'inconsistencies', 'proposed_fixes', 'gaps']
      }
    });

    const report = [
      `# KnowledgeBase Optimization Report — ${new Date().toISOString().slice(0, 10)}`,
      `Entries audited: ${sources.length} (${sources.map(e => e.key).join(', ')})`,
      '',
      '## Summary',
      result.summary,
      '',
      '## Inconsistencies',
      result.inconsistencies.length ? result.inconsistencies.map(x => `- ${x}`).join('\n') : '- None found.',
      '',
      '## Proposed Fixes (review before applying — source entries are never auto-modified)',
      result.proposed_fixes.length ? result.proposed_fixes.map(x => `- ${x}`).join('\n') : '- None.',
      '',
      '## Gaps',
      result.gaps.length ? result.gaps.map(x => `- ${x}`).join('\n') : '- None.'
    ].join('\n');

    const existing = await base44.asServiceRole.entities.KnowledgeBase.filter({ key: REPORT_KEY });
    if (existing.length > 0) {
      await base44.asServiceRole.entities.KnowledgeBase.update(existing[0].id, { content: report });
    } else {
      await base44.asServiceRole.entities.KnowledgeBase.create({ key: REPORT_KEY, content: report });
    }

    return Response.json({
      success: true,
      entries_audited: sources.length,
      inconsistencies: result.inconsistencies.length,
      proposed_fixes: result.proposed_fixes.length,
      gaps: result.gaps.length,
      report_key: REPORT_KEY
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}