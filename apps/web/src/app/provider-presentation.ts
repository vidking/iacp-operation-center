const providerNames: Record<string, string> = {
  openai: 'OpenAI',
  'openai-codex': 'OpenAI Codex',
  google: 'Google Gemini',
  gemini: 'Google Gemini',
  anthropic: 'Anthropic',
  openrouter: 'OpenRouter',
  nous: 'Nous Research',
  xai: 'xAI',
  deepseek: 'DeepSeek',
  'openai-compatible': 'OpenAI compatible',
  ollama: 'Ollama',
  'cyberfuel-router': 'Cyberfuel AI Router',
  cyberfuel_ai_router: 'Cyberfuel AI Router',
};

export function providerDisplayName(provider: unknown): string {
  const id = typeof provider === 'string' ? provider : '';
  return (
    providerNames[id] ??
    id.replaceAll(/[-_]+/g, ' ').replace(/\b\w/gu, (letter) => letter.toUpperCase())
  );
}

export function providerAvailabilityLabel(status: unknown): string {
  const labels: Record<string, string> = {
    available: 'Disponible',
    experimental: 'Experimental',
    candidate: 'En evaluación',
    deferred_phase_2: 'Próximamente',
    not_certified: 'No certificado',
  };
  return typeof status === 'string' ? (labels[status] ?? '') : '';
}
