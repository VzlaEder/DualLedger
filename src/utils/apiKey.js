const STORAGE_KEY = 'gemini_api_key'
const NVIDIA_STORAGE_KEY = 'nvidia_api_key'
const PROVIDER_KEY = 'dualledger:ai_provider'

export function getAiProvider() {
  try {
    const p = localStorage.getItem(PROVIDER_KEY)
    if (p === 'nvidia' || p === 'gemini') return p
  } catch { /* noop */ }
  // Compatibilidad: si ya hay key de Gemini guardada, mantener Gemini.
  if (localStorage.getItem(STORAGE_KEY)) return 'gemini'
  if (localStorage.getItem(NVIDIA_STORAGE_KEY)) return 'nvidia'
  return 'gemini'
}

export function setAiProvider(provider) {
  const p = provider === 'nvidia' ? 'nvidia' : 'gemini'
  try { localStorage.setItem(PROVIDER_KEY, p) } catch { /* noop */ }
}

export function getApiKey(provider = getAiProvider()) {
  const key = provider === 'nvidia' ? NVIDIA_STORAGE_KEY : STORAGE_KEY
  try { return localStorage.getItem(key) || '' } catch { return '' }
}

export function setApiKey(key, provider = getAiProvider()) {
  const storageKey = provider === 'nvidia' ? NVIDIA_STORAGE_KEY : STORAGE_KEY
  try {
    if (key && key.trim()) localStorage.setItem(storageKey, key.trim())
    else localStorage.removeItem(storageKey)
  } catch { /* noop */ }
}

export function hasApiKey(provider = getAiProvider()) {
  return !!getApiKey(provider)
}

export function isOAuthToken(key) {
  return typeof key === 'string' && key.startsWith('AQ.')
}
