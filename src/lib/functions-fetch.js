import { appParams } from '@/lib/app-params';

// Raw streaming fetch to a backend function, using the same gateway route the
// SDK's working invoke() calls use: /api/apps/{appId}/functions/{name}.
// Needed because base44.functions.fetch() resolved to a path the gateway
// rejected with 404 "App not found".
export function fetchFunctionStream(functionName, body, signal) {
  const { appId, token } = appParams;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(`/api/apps/${appId}/functions/${functionName}`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(body),
    signal
  });
}