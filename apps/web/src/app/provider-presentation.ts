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

const providerLogos: Record<string, string> = {
  openai: 'openai',
  'openai-codex': 'openai',
  google: 'google',
  gemini: 'google',
  anthropic: 'anthropic',
  openrouter: 'openrouter',
  deepseek: 'deepseek',
  ollama: 'ollama',
};

const channelLogos: Record<string, string> = {
  telegram: 'telegram',
  whatsapp: 'whatsapp',
  whatsapp_web: 'whatsapp',
  whatsapp_business_cloud: 'whatsapp',
  discord: 'discord',
};

export function providerDisplayName(provider: unknown): string {
  const id = typeof provider === 'string' ? provider : '';
  return (
    providerNames[id] ??
    id.replaceAll(/[-_]+/g, ' ').replace(/\b\w/gu, (letter) => letter.toUpperCase())
  );
}

export function providerLogoAsset(provider: unknown): string | undefined {
  const id = typeof provider === 'string' ? provider : '';
  return providerLogos[id];
}

export function channelLogoAsset(channel: unknown): string | undefined {
  const id = typeof channel === 'string' ? channel.toLowerCase().replace(/[-\s]+/gu, '_') : '';
  return channelLogos[id];
}

export function providerMonogram(provider: unknown): string {
  const id = typeof provider === 'string' ? provider : '';
  const marks: Record<string, string> = {
    openai: 'O',
    'openai-codex': 'O',
    google: 'G',
    gemini: 'G',
    anthropic: 'A',
    openrouter: 'R',
    nous: 'N',
    xai: 'x',
    deepseek: 'D',
    'openai-compatible': '↗',
    ollama: 'O',
    'cyberfuel-router': 'C',
    cyberfuel_ai_router: 'C',
  };
  const known = marks[id];
  if (known) return known;
  const words = providerDisplayName(id).split(/\s+/u).filter(Boolean);
  return words.length > 1
    ? `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase()
    : (words[0]?.slice(0, 1).toUpperCase() ?? '?');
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
