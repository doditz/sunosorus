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
  'gemini_3_1_pro': 1000000,
  'gemini_3_8_flash': 1000000,
  'deepseek-v4-pro': 1048576,
  'deepseek-flash': 1048576,
};

export function contextBudget(modelId) {
  return CONTEXT_WINDOWS[modelId] || 128000;
}