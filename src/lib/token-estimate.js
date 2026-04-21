// Rough token estimator — 1 token ≈ 4 chars for English, ~3.5 for dense code.
// Good enough for a UI meter, not for billing.
export function estimateTokens(text = '') {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

export function estimateMessagesTokens(messages = []) {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content || ''), 0);
}

// Approximate context windows per model (input budget, not output).
export const CONTEXT_WINDOWS = {
  'claude-opus-4-7': 200000,
  'claude-sonnet-4-6': 200000,
  'gemini-3-1-pro': 1000000,
  'gemini-3-flash': 1000000,
  'gemini-3-1-flash-lite': 1000000,
  'deepseek-chat': 128000,
  'deepseek-reasoner': 64000,
};

export function contextBudget(modelId) {
  return CONTEXT_WINDOWS[modelId] || 128000;
}