const STORAGE_KEY = 'gemini_api_key'
const NVIDIA_STORAGE_KEY = 'nvidia_api_key'
const PROVIDER_KEY = 'dualledger:ai_provider'
// Última prueba de la clave con resultado OK: { p: proveedor,
// h: huella de la clave, ts: fecha }. Sin esto, la app no puede
// distinguir "clave probada" de "clave guardada a medias".
const IA_PROBADA_KEY = 'dualledger:ia_probada'

// Avisa a la interfaz (chapa de estado, etc.) de que cambió la config de
// la IA. localStorage no es reactivo por sí solo.
function notificarIa() {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event('dualledger:ia-estado'))
    }
  } catch { /* noop */ }
}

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
  notificarIa()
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
  notificarIa()
}

export function hasApiKey(provider = getAiProvider()) {
  return !!getApiKey(provider)
}

// Huella corta de la clave (largo + extremos): permite detectar que la
// clave cambió sin volver a guardar la clave completa en otro sitio.
function huella(clave) {
  const k = String(clave || '')
  return `${k.length}:${k.slice(0, 4)}:${k.slice(-4)}`
}

// Registra que la clave pasó una prueba (botón "Probar" o un OCR real
// con IA resuelto con éxito).
export function marcarIaProbada(provider = getAiProvider()) {
  const p = provider === 'nvidia' ? 'nvidia' : 'gemini'
  try {
    localStorage.setItem(
      IA_PROBADA_KEY,
      JSON.stringify({ p, h: huella(getApiKey(p)), ts: Date.now() })
    )
  } catch { /* noop */ }
  notificarIa()
}

// ¿La clave actual está configurada Y probada?
export function iaProbada(provider = getAiProvider()) {
  try {
    const crudo = localStorage.getItem(IA_PROBADA_KEY)
    if (!crudo) return false
    const d = JSON.parse(crudo)
    if (!d || d.p !== provider) return false
    const clave = getApiKey(provider)
    if (!clave) return false
    // La huella cambia si cambió la clave o el proveedor: hay que
    // volver a probar.
    return d.h === huella(clave)
  } catch {
    return false
  }
}

// Condición del aviso al iniciar sesión: falta la clave o nunca se
// probó (o se probó otra clave distinta a la actual).
export function faltaConfigurarIa(provider = getAiProvider()) {
  return !hasApiKey(provider) || !iaProbada(provider)
}

export function isOAuthToken(key) {
  return typeof key === 'string' && key.startsWith('AQ.')
}
