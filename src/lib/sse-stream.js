import { base44 } from '@/api/base44Client';

/**
 * Opens a streaming SSE connection to a backend function and dispatches events.
 * Returns an AbortController so callers can cancel mid-stream.
 *
 * Server emits: `event: delta\ndata: {text}` | `event: done\ndata: {content}` | `event: error\ndata: {message}`
 */
export function streamBackendFunction(path, body, handlers = {}) {
  const controller = new AbortController();

  (async () => {
    try {
      const response = await base44.functions.fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok || !response.body) {
        const txt = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${txt || 'stream failed'}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        // SSE events are separated by blank lines
        const events = buf.split('\n\n');
        buf = events.pop() || '';

        for (const raw of events) {
          const lines = raw.split('\n');
          let event = 'message';
          let data = '';
          for (const line of lines) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data += line.slice(5).trim();
          }
          if (!data) continue;
          let parsed;
          try { parsed = JSON.parse(data); } catch { parsed = { text: data }; }

          if (event === 'delta') handlers.onDelta?.(parsed.text || '');
          else if (event === 'done') handlers.onDone?.(parsed.content || '');
          else if (event === 'error') handlers.onError?.(new Error(parsed.message || 'stream error'));
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') handlers.onAbort?.();
      else handlers.onError?.(err);
    }
  })();

  return controller;
}