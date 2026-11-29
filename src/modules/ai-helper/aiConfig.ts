import type { AiProviderConfig } from './aiTypes';

const AI_CONFIG_KEY = 'devforge:ai-config:v1';

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  baseUrl: '',
  apiKey: '',
  model: '',
};

type AiConfigListener = (config: AiProviderConfig) => void;
const listeners = new Set<AiConfigListener>();

function notifyListeners(config: AiProviderConfig): void {
  for (const listener of listeners) {
    listener(config);
  }
}

function canUseStorage(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined' &&
      typeof window.localStorage.getItem === 'function'
    );
  } catch {
    return false;
  }
}

export function loadAiConfig(): AiProviderConfig {
  if (!canUseStorage()) return { ...DEFAULT_AI_CONFIG };
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
    return {
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAiConfig(config: AiProviderConfig): AiProviderConfig {
  const sanitized: AiProviderConfig = {
    baseUrl: config.baseUrl.trim(),
    apiKey: config.apiKey.trim(),
    model: config.model.trim(),
  };
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  notifyListeners(sanitized);
  return sanitized;
}

export function clearAiConfig(): AiProviderConfig {
  if (canUseStorage()) {
    try {
      window.localStorage.removeItem(AI_CONFIG_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  const cleared = { ...DEFAULT_AI_CONFIG };
  notifyListeners(cleared);
  return cleared;
}

export function subscribeAiConfig(listener: AiConfigListener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === AI_CONFIG_KEY || event.key === null) {
      listener(loadAiConfig());
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function isAiConfigured(config: AiProviderConfig): boolean {
  return Boolean(
    config.baseUrl.trim() && config.apiKey.trim() && config.model.trim(),
  );
}
