import { base44 } from '@/api/base44Client';

const INLINE_LIMIT = 8000;
const SUMMARY_HEAD = 600;
const SUMMARY_TAIL = 400;
const uploadCache = new Map();
const hasCompression = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

function cacheKey(message) {
  return `${message.timestamp || ''}:${message.role}:${message.content?.length || 0}:${message.content?.slice(0, 80) || ''}`;
}

function extractSemanticSummary(content) {
  if (content.length <= SUMMARY_HEAD + SUMMARY_TAIL + 20) return content;
  return content.slice(0, SUMMARY_HEAD) + '\n[...truncated...]\n' + content.slice(-SUMMARY_TAIL);
}

async function gzipCompress(text) {
  const readable = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    }
  });
  const compressed = readable.pipeThrough(new CompressionStream('gzip'));
  const reader = compressed.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return new Blob(chunks, { type: 'application/gzip' });
}

async function gzipDecompress(blob) {
  const readable = blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const reader = readable.getReader();
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return new TextDecoder().decode(new Blob(chunks));
}

export async function externalizeMessages(messages) {
  return Promise.all(messages.map(async message => {
    const content = String(message.content || '');
    if (content.length <= INLINE_LIMIT) return message;

    let fileUri = message.content_file_uri || uploadCache.get(cacheKey(message));
    let compressed = message.compressed ?? hasCompression;

    // Preserve legacy public URLs on already-stored historical messages without re-uploading on every save,
    // while all new oversized messages are uploaded via UploadPrivateFile.
    if (!fileUri && message.content_file_url) {
      return {
        ...message,
        content: content.slice(0, INLINE_LIMIT),
        content_length: message.content_length || content.length,
        compressed,
        semantic_summary: message.semantic_summary || extractSemanticSummary(content)
      };
    }

    if (!fileUri) {
      const ext = hasCompression ? 'txt.gz' : 'txt';
      const fileName = `chat-message-${message.timestamp || Date.now()}.${ext}`;
      let blob;
      if (hasCompression) {
        blob = await gzipCompress(content);
      } else {
        blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      }
      const file = new File([blob], fileName, { type: blob.type });
      const uploaded = await base44.integrations.Core.UploadPrivateFile({ file });
      fileUri = uploaded.file_uri;
      compressed = hasCompression;
      uploadCache.set(cacheKey(message), fileUri);
    }

    return {
      ...message,
      content: content.slice(0, INLINE_LIMIT),
      content_file_uri: fileUri,
      content_length: content.length,
      compressed,
      semantic_summary: extractSemanticSummary(content)
    };
  }));
}

export async function hydrateMessages(messages, sessionId = null) {
  return Promise.all(messages.map(async message => {
    if (!message.content_file_uri && !message.content_file_url) return message;
    try {
      let targetUrl = message.content_file_url || null;
      if (message.content_file_uri && sessionId) {
        const res = await base44.functions.invoke('readChatMessageFile', {
          session_id: sessionId,
          file_uri: message.content_file_uri
        });
        targetUrl = res.data?.signed_url || null;
      }
      if (!targetUrl) return message;
      const response = await fetch(targetUrl);
      if (!response.ok) return message;
      if (message.compressed) {
        const blob = await response.blob();
        const text = await gzipDecompress(blob);
        return { ...message, content: text };
      }
      return { ...message, content: await response.text() };
    } catch (_error) {
      return message;
    }
  }));
}