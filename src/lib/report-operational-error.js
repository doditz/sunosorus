import { base44 } from '@/api/base44Client';

const recent = new Map();

export function reportOperationalError(source, operation, error) {
  const message = error?.response?.data?.error || error?.message || String(error || 'Unknown error');
  const key = `${source}:${operation}:${message}`;
  const now = Date.now();
  if (now - (recent.get(key) || 0) < 2000) return;
  recent.set(key, now);
  base44.functions.invoke('reportOperationalError', { source, operation, message }).catch(() => {});
}