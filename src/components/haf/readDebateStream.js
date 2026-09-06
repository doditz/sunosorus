export default async function readDebateStream(response, onProgress) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', thinking = '', content = '', completed = false;
  const display = () => `${thinking ? `<think>\n${thinking}\n</think>\n\n` : ''}${content}`;
  const consume = line => {
    if (!line.startsWith('data:')) return;
    const raw = line.slice(5).trim();
    if (raw === '[DONE]') { completed = true; return; }
    if (!raw) return;
    const event = JSON.parse(raw);
    if (event.error) throw new Error(event.error.message || event.error);
    const choice = event.choices?.[0];
    if (choice?.finish_reason && choice.finish_reason !== 'stop') throw new Error(`Reply was incomplete (${choice.finish_reason}); the council round was not counted.`);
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
    if (!completed || !content.trim()) throw new Error('The reply stream ended before completion; the council round was not counted.');
    return { content, display: display() };
  } finally { reader.releaseLock(); }
}