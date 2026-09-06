import { base44 } from '@/api/base44Client';

const INLINE_LIMIT = 12000;
const uploadCache = new Map();

function cacheKey(message) {
  return `${message.timestamp || ''}:${message.role}:${message.content?.length || 0}:${message.content?.slice(0, 80) || ''}`;
}

export async function externalizeMessages(messages) {
  return Promise.all(messages.map(async message => {
    const content = String(message.content || '');
    if (content.length <= INLINE_LIMIT) return message;
    let fileUrl = message.content_file_url || uploadCache.get(cacheKey(message));
    if (!fileUrl) {
      const file = new File([content], `chat-message-${message.timestamp || Date.now()}.txt`, { type: 'text/plain;charset=utf-8' });
      const uploaded = await base44.integrations.Core.UploadFile({ file });
      fileUrl = uploaded.file_url;
      uploadCache.set(cacheKey(message), fileUrl);
    }
    return { ...message, content: content.slice(0, INLINE_LIMIT), content_file_url: fileUrl, content_length: content.length };
  }));
}

export async function hydrateMessages(messages) {
  return Promise.all(messages.map(async message => {
    if (!message.content_file_url) return message;
    try {
      const response = await fetch(message.content_file_url);
      if (!response.ok) return message;
      return { ...message, content: await response.text() };
    } catch (_error) {
      return message;
    }
  }));
}