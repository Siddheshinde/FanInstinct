// Google model listings sometimes include the REST resource prefix.
export function geminiConfig(env = process.env) {
  return {
    key: (env.GEMINI_API_KEY ?? '').trim(),
    model: (env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash').replace(/^models\//, ''),
  };
}
