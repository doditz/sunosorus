export default async function readDebateStream(response, onProgress) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', thinking = '', content = '', completed = false, finishReason = null;
  const display = () => `${thinking ? ` objections\n${thinking}\n opinions\n\n` : ''}${content}`;
  const consume = line => {
    if (!line.startsWith('data:')) return;
    const raw = line.slice(5).trim();
    if (raw === '[DONE]') { completed = true; return; }
    if (!raw) return;
    let event;
    try { event = JSON.parse(raw); } catch (_e) { return; }
    if (event.error) throw new Error(event.error.message || event.error);
    const choice = event.choices?.[0];
    if (choice?.finish_reason) finishReason = choice.finish_reason;
    thinking += choice?.delta?.reasoning_content || '';
    content += choice?.delta?.content || '';
    onProgress(display());
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) { consume(buffer.slice(0, idx).trim()); buffer = buffer.slice(idx + 1); }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer.trim());
    if (finishReason && finishReason !== 'stop' && !content.trim()) {
      throw new Error(`Reply was incomplete (${finishReason}); the council round was not counted.`);
    }
    if (!content.trim()) {
      throw new Error('The reply stream ended before completion; the council round was not counted.');
    }
    content = content.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_m, lang, body) => {
      const cleaned = body.replace(/\([^)]*\)/g, '').replace(/\*\*|__|\*|_/g, '').split('\n').filter(line => !/^\s*(Note|Operator.?s? note|Copy this|Paste this|Rien d.autre|Si Suno|This is|Here is)\b/i.test(line)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
      return '```' + lang + '\n' + cleaned + '\n```';
    });
    return { content, display: display() };
  } finally { reader.releaseLock(); }
}