import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { session_id, file_uri } = await req.json().catch(() => ({}));
    if (!session_id || !file_uri || typeof file_uri !== 'string') {
      return Response.json({ error: 'session_id and file_uri required' }, { status: 400 });
    }

    const session = await base44.entities.ChatSession.get(session_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!session || session.created_by_id !== user.id) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const ownsFile = Array.isArray(session.messages) && session.messages.some((m) => m?.content_file_uri === file_uri);
    if (!ownsFile) {
      return Response.json({ error: 'File does not belong to this session' }, { status: 403 });
    }

    const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
      file_uri,
      expires_in: 300
    });

    return Response.json({ signed_url });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}