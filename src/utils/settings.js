const API_URL_KEY = 'dualledger:apiUrl'
const LEGACY_WORKER_URL_KEY = 'dualledger:seniatWorkerUrl'

// Configuración por defecto del SENIAT (fallback si no hay en IndexedDB).
// El SENIAT retiró BuscaRif.jsp: la consulta oficial es la API de
// contribuyentes que usa https://www.seniat.gob.ve/consultas/rif.
// Ver shared/seniat.mjs para el detalle de las cuatro rutas.
const DEFAULT_SENIAT_BASE = 'https://apicontri.seniat.gob.ve'
const API_PREFIX = '/api'
const TOKEN_PATH = '/captcha/token'
const CAPTCHA_PATH = '/captcha'
const CONSULTA_PATH = '/v1/consulta-rif'
const DEFAULT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// Solo se configura la URL base: las rutas se derivan de ella.
// - agrega https:// si falta el esquema
// - quita barra final y un /api final (el portal lo añade solo)
export function normalizeSeniatBaseUrl(url) {
  let base = String(url == null ? '' : url).trim().replace(/\/+$/, '')
  if (!base) base = DEFAULT_SENIAT_BASE
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(base)) base = `https://${base}`
  if (/\/api$/i.test(base)) base = base.slice(0, -4).replace(/\/+$/, '')
  return base
}

export function buildSeniatConfig(cfg) {
  const base = normalizeSeniatBaseUrl(cfg?.baseUrl)
  return {
    baseUrl: base,
    tokenUrl: `${base}${API_PREFIX}${TOKEN_PATH}`,
    captchaUrl: `${base}${API_PREFIX}${CAPTCHA_PATH}`,
    consultaUrl: `${base}${API_PREFIX}${CONSULTA_PATH}`,
    userAgent: cfg?.userAgent || DEFAULT_UA
  }
}

// Configuracion de la API (backend separado del frontend).
// Por defecto el front usa la ruta /api, que en desarrollo apunta por proxy
// al servidor Express y en produccion al mismo origen o a VITE_API_URL.
// El override manual permite apuntar a otra API desplegada aparte.

export function getApiUrl() {
  try {
    const current = localStorage.getItem(API_URL_KEY)
    if (current) return current
    const legacy = localStorage.getItem(LEGACY_WORKER_URL_KEY)
    if (legacy) {
      localStorage.setItem(API_URL_KEY, legacy)
      return legacy
    }
    return ''
  } catch {
    return ''
  }
}

export function setApiUrl(url) {
  try {
    if (url && url.trim()) {
      const clean = url.trim().replace(/\/+$/, '')
      localStorage.setItem(API_URL_KEY, clean)
    } else {
      localStorage.removeItem(API_URL_KEY)
    }
  } catch { /* noop */ }
}

export function clearApiUrl() {
  try {
    localStorage.removeItem(API_URL_KEY)
  } catch { /* noop */ }
}

// --- Configuración del SENIAT (por empresa, vía IndexedDB) ---
// Nota: las funciones async usan el store de parámetros (maestrosDb.js)

let _seniatConfigCache = null

export function getSeniatConfig() {
  // Síncrono: usa cache o defaults (la carga real es async vía cargarSeniatConfig)
  if (_seniatConfigCache) return _seniatConfigCache
  return buildSeniatConfig(null)
}

export function setSeniatConfigCache(config) {
  _seniatConfigCache = buildSeniatConfig(config)
}

export function clearSeniatConfigCache() {
  _seniatConfigCache = null
}

export function getSeniatBaseUrl() {
  return getSeniatConfig().baseUrl
}

export function getSeniatTokenUrl() {
  return getSeniatConfig().tokenUrl
}

export function getSeniatCaptchaUrl() {
  return getSeniatConfig().captchaUrl
}

export function getSeniatConsultaUrl() {
  return getSeniatConfig().consultaUrl
}

export function getSeniatUserAgent() {
  return getSeniatConfig().userAgent
}

// Alias heredados: el override antes se llamaba "URL del worker SENIAT".
export const getWorkerUrl = getApiUrl
export const setWorkerUrl = setApiUrl
export const clearWorkerUrl = clearApiUrl
