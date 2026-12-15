// ============================================================
// DualLedger - Módulo SENIAT compartido (server + worker)
// ============================================================
// Lógica pura usada por:
//   - server/index.js       (proxy Express local)
//   - worker/src/index.js   (Worker de Cloudflare)
//
// Antes estaba duplicada en ambos con parseResult divergente
// (hallazgo P1 del análisis). Aquí vive un solo lugar: mismo
// captcha, mismas cookies, mismo parseo del HTML del BuscaRif.
//
// Reglas de portabilidad:
//   - Sin dependencias de entorno (ni Buffer, ni KV, ni Express):
//     funciona en Node >= 18 y en workerd.
//   - Solo APIs comunes: fetch, TextDecoder, btoa, Uint8Array.
// ============================================================

// === Constantes del SENIAT ===
//
// El SENIAT retiró el formulario BuscaRif.jsp. La consulta oficial
// vive ahora en la SPA https://www.seniat.gob.ve/consultas/rif, que
// habla con la API de contribuyentes declarada en su config.js:
//
//   window.__ENV__ = { API_URL: "https://apicontri.seniat.gob.ve", ... }
//
// y con estas rutas (descubiertas en los bundles /assets/*.js):
//
//   GET  {base}/api/captcha/token                    -> token (text/plain)
//   GET  {base}/api/captcha?token=<token>            -> imagen PNG
//   POST {base}/api/captcha      {token, code}       -> true
//   GET  {base}/api/v1/consulta-rif?rif=..&captchaToken=<token> -> JSON
//
// Dos reglas que hay que respetar si no, el SENIAT responde 400
// RIF_INQUIRY_CAPTCHA_INVALID:
//   1. Las cuatro llamadas comparten las cookies de la sesión.
//   2. El código se valida (paso 3) ANTES de consultar (paso 4).
// No hizo falta Origin/Referer: basta User-Agent.
//
// Configurable es SOLO la URL base (se deriva el resto):
// X-Seniat-Base-Url / SENIAT_BASE_URL.

const DEFAULT_SENIAT_BASE = 'https://apicontri.seniat.gob.ve'
const API_PREFIX = '/api'
const TOKEN_PATH = '/captcha/token'
const CAPTCHA_PATH = '/captcha'
const CONSULTA_PATH = '/v1/consulta-rif'
const DEFAULT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// Dominios que en su momento fueron válidos pero hoy NO son la API
// del SENIAT: sirven portales en SPA y responden HTML en lugar de
// JSON (verificado: /api/captcha/token devuelve la home). Si están
// guardados en la configuración anterior, se sustituye por la API
// actual para que la verificación vuelva a funcionar sin que el
// usuario tenga que tocar nada.
const BASES_LEGADAS = [
  'contribuyente.seniat.gob.ve',
  'contribuyentes.seniat.gob.ve',
  'www.seniat.gob.ve',
  'seniat.gob.ve'
]

function getEnv(key, fallback) {
  // Soporta tanto import.meta.env (Vite) como process.env (Node)
  const env = (typeof process !== 'undefined' && process.env) ? process.env : {}
  const viteEnv = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {}
  return env[key] || viteEnv[key] || fallback
}

/**
 * Normaliza la URL base que haya configurado el usuario.
 * - agrega https:// si falta el esquema
 * - quita barra final
 * - quita un /api final (el portal lo añade solo, igual que su
 *   propia función js(): "t.endsWith('/api') && t.slice(0,-4)")
 * @param {string} [url]
 * @returns {string}
 */
export function normalizeSeniatBaseUrl(url) {
  let base = String(url == null ? '' : url).trim().replace(/\/+$/, '')
  if (!base) base = DEFAULT_SENIAT_BASE
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(base)) base = `https://${base}`
  if (/\/api$/i.test(base)) base = base.slice(0, -4).replace(/\/+$/, '')
  let host = ''
  try {
    host = new URL(base).host.toLowerCase()
  } catch {
    /* URL irreparable: se deja como vino y la llamada fallará con
       un mensaje claro en obtenerCaptchaSeniat. */
  }
  if (host && BASES_LEGADAS.includes(host)) return DEFAULT_SENIAT_BASE
  return base
}

/**
 * Deriva todas las rutas de la API a partir de la URL base.
 * @param {string} [baseUrl]
 * @returns {{baseUrl:string, tokenUrl:string, captchaUrl:string, consultaUrl:string}}
 */
export function seniatPaths(baseUrl) {
  const base = normalizeSeniatBaseUrl(baseUrl)
  return {
    baseUrl: base,
    tokenUrl: `${base}${API_PREFIX}${TOKEN_PATH}`,
    captchaUrl: `${base}${API_PREFIX}${CAPTCHA_PATH}`,
    consultaUrl: `${base}${API_PREFIX}${CONSULTA_PATH}`
  }
}

const DEFAULT_CONFIG = {
  baseUrl: normalizeSeniatBaseUrl(getEnv('SENIAT_BASE_URL', DEFAULT_SENIAT_BASE)),
  userAgent: getEnv('SENIAT_USER_AGENT', DEFAULT_UA)
}

/**
 * Obtiene la configuración del SENIAT combinando:
 * 1. Headers HTTP (prioridad más alta - viene del frontend)
 * 2. Variables de entorno
 * 3. Valores por defecto
 * @param {Object} headers - Headers HTTP de la petición
 * @returns {Object} Configuración resuelta
 */
export function getSeniatConfig(headers = {}) {
  const h = headers || {}
  return {
    ...seniatPaths(h['x-seniat-base-url'] || DEFAULT_CONFIG.baseUrl),
    userAgent: h['x-seniat-user-agent'] || DEFAULT_CONFIG.userAgent
  }
}

// Exportaciones para compatibilidad hacia atrás (usan config por defecto)
export const SENIAT_BASE = DEFAULT_CONFIG.baseUrl
export const TOKEN_URL = seniatPaths(SENIAT_BASE).tokenUrl
export const CAPTCHA_URL = seniatPaths(SENIAT_BASE).captchaUrl
export const CONSULTA_URL = seniatPaths(SENIAT_BASE).consultaUrl
export const SENIAT_UA = DEFAULT_CONFIG.userAgent

export const FETCH_ATTEMPTS = 2
export const FETCH_RETRY_DELAY_MS = 2000

// === Cookies ===

// Set-Cookie puede venir como getSetCookie() (array) o como un
// solo header concatenado (entornos viejos).
export function readCookies(headers) {
  if (headers && typeof headers.getSetCookie === 'function') {
    const raw = headers.getSetCookie()
    if (raw.length > 0) return raw
  }
  const single = headers && headers.get('set-cookie')
  return single ? [single] : []
}

// Cookies de la petición del cliente: pueden llegar como array,
// string u objeto (payload malformado o cliente externo).
// Normalizar evita que .join() lance y tumbe el servicio.
export function normalizeCookies(value) {
  if (Array.isArray(value)) return value.filter((c) => typeof c === 'string' && c.includes('='))
  if (typeof value === 'string') {
    return value.split(/[;,]/).map((c) => c.trim()).filter((c) => c.includes('='))
  }
  return []
}

// De cada Set-Cookie conserva solo "nombre=valor" (sin Path,
// HttpOnly, Secure...). Filtra también basura sin '='.
export function stripCookieParts(cookies) {
  return (cookies || [])
    .filter((c) => typeof c === 'string')
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c && c.includes('=') && !c.startsWith('HttpOnly') && !c.startsWith('Secure'))
}

// Une dos listas de cookies conservando la última versión de cada
// nombre. El SENIAT renueva __uzma/TS010... en varias respuestas y
// el token solo vale con el conjunto completo de la sesión.
export function mergeCookies(existentes, nuevas) {
  const out = [...(existentes || [])]
  for (const c of stripCookieParts(nuevas || [])) {
    const name = c.split('=')[0]
    const i = out.findIndex((x) => x.split('=')[0] === name)
    if (i >= 0) out[i] = c
    else out.push(c)
  }
  return out
}

// === HTML y binario ===

// Bytes -> texto. SENIAT sirve páginas en windows-1252 con
// acentos; se intenta UTF-8 estricto primero y se cae a 1252.
// (Antes el server hacía un mapeo byte a byte y el worker usaba
// TextDecoder; se queda la versión correcta del worker.)
export function decodeHtml(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true }).decode(u8)
    if (!utf8.includes('\uFFFD')) return utf8
  } catch {
    /* no es UTF-8 válido: probar windows-1252 */
  }
  return new TextDecoder('windows-1252').decode(u8)
}

// Verifica por "magic bytes" que el contenido sea realmente una
// imagen (JPEG, PNG, GIF, BMP o WEBP). Devuelve false para
// HTML/texto de error (p. ej. 502 del SENIAT).
// Acepta ArrayBuffer o Uint8Array (Buffer incluido).
export function isLikelyImage(buffer) {
  const b = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  if (!b || b.length < 4) return false
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true
  // PNG: 89 50 4E 47
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true
  // GIF: "GIF8"
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return true
  // BMP: "BM"
  if (b[0] === 0x42 && b[1] === 0x4d) return true
  // WEBP: "RIFF"...."WEBP"
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b.length > 12 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return true
  }
  return false
}

// Base64 sin Buffer (btoa existe en Node >= 16 y en workerd),
// por trozos para no estallar con el apply() en imágenes grandes.
export function arrayBufferToBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

// === Red ===

export async function fetchWithTimeout(url, options = {}, timeoutMs = 45000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) })
}

// Reintenta ante errores transitorios (SENIAT a veces tira 502).
export async function fetchWithRetry(fn, attempts = FETCH_ATTEMPTS, delayMs = FETCH_RETRY_DELAY_MS) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, delayMs))
    }
  }
  throw lastErr
}

// === Parseo del HTML del BuscaRif ===

// Mensaje de captcha / error del SENIAT. Unión de los patrones
// de ambos lados (el server aporta "el código" y "la imagen";
// el worker aporta "intento").
const ERROR_PATTERNS = /(no\s+coincide|rechazad|intento|no\s+es\s+correcto|el\s+c[dó]digo|la\s+imagen)/i

export function looksLikeRetry(html) {
  return ERROR_PATTERNS.test(String(html || ''))
}

export function isErrorMessageLike(value) {
  return !!value && ERROR_PATTERNS.test(String(value))
}

export function isNotFoundLike(value) {
  return /no\s+existe|no\s+se\s+encontr/i.test(String(value || ''))
}

// Extrae el valor que sigue a una etiqueta en el HTML, quitando
// las etiquetas restantes y colapsando espacios.
export function extractField(html, labelRe, valueRe) {
  const m = html.match(labelRe)
  if (!m) return null
  const after = html.slice(m.index + m[0].length)
  const v = after.match(valueRe)
  if (!v) return null
  const out = v[1]
    .replace(/<[^>]+>/g, '')
    // La clase de la etiqueta incluye '<' y puede dejar restos de
    // etiqueta al inicio ("b>NOMBRE", "td>NOMBRE") → limpiarlos.
    .replace(/^[a-z]{1,4}>\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return out || null
}

// "NAME" -> "NAME": quita entidades, etiquetas y el prefijo de
// RIF/Cédula; devuelve null si queda un mensaje de error.
export function cleanName(s) {
  if (!s) return null
  let out = s.replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, ' ').trim()
  out = out.replace(/^[vejpgVJPG]\d{6,10}\s+/, '')
  out = out.replace(/\s{2,}/g, ' ').trim()
  if (isErrorMessageLike(out)) return null
  return out || null
}

// Última línea del HTML antes de "Actividad Económica...": a
// veces el nombre del contribuyente va ahí.
export function nameBeforeActivity(text) {
  const m = text.match(/Actividad\s+Econ[oó]mica[^<\n]{0,40}[:<]/i)
  if (!m) return null
  const before = text.slice(0, m.index)
  const lines = before
    .split(/\r?\n/)
    .map((l) => l.replace(/<[^>]+>/g, '').trim())
    .filter(Boolean)
  if (!lines.length) return null
  const out = lines[lines.length - 1].replace(/\s{2,}/g, ' ')
  return cleanName(out)
}

// Condición del contribuyente. Primero la versión "dura" del
// worker (bloque amplio); si no, los patrones directos del server.
// Al final se valida la forma en TODOS los caminos (como hacía
// el worker): si no parece una condición real, mejor null que
// basura en los reportes.
function extraerCondicion(text) {
  let valor = null

  const bloque = text.match(
    /condici[oó]n\s*[:.<\s]*\s*([\s\S]{4,200}?)(?:\n\s*\n|La\s+condici[oó]n|<table|<br\s*\/?>\s*<br)/i
  )
  if (bloque) {
    valor = bloque[1].replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim()
  }

  if (!valor) {
    const directo =
      text.match(/Condici[oó]n:\s*([^<\n]+)/i) ||
      text.match(/Condici[oó]n[:\s]*<\/[^>]+>\s*<[^>]+>\s*<[^>]+>([^<]+)/i) ||
      text.match(/ Condici[oó]n\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)
    if (directo && directo[1]) {
      valor = directo[1].replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
    }
  }

  if (!valor) {
    const generico = text.match(/condici[oó]n(?:\s*del\s*contribuyente)?\s*[:.<\s]*/i)
    if (generico) {
      const after = text.slice(generico.index + generico[0].length).match(/([A-Z\u00c0-\u017f][^<]{2,120})/)
      if (after) valor = after[1].replace(/\s{2,}/g, ' ').trim()
    }
  }

  if (!valor) return null
  valor = valor.replace(/\s+/g, ' ').trim()
  if (!/^\s*(Contribuyente|Agente|No|Sujeto|Acredita)/i.test(valor)) return null
  return valor
}

// Devuelve { name, pct, condicion }:
//   - name:      string | null
//   - pct:       NÚMERO | null  (porcentaje de contribución)
//   - condicion: string | null
//   - debug:     si es true agrega rawHtml/rawLength (worker)
//
// Unificación de los dos parseResult que había (server ≡ worker):
// se conservan TODOS los patrones de nombre (RIF en negrita del
// server, extractField/bolds/Actividad del worker) y los de
// porcentaje con decimales del worker.
export function parseResult(html, debug = false) {
  const texto = String(html || '').replace(/<script[\s\S]*?<\/script>/gi, '')

  // --- Nombre del contribuyente ---
  let name =
    // Server: "<b><font...>J070080752&nbsp;NOMBRE</b></font>"
    (function () {
      const m = texto.match(/<b><font[^>]*>[A-Z0-9]\d{9}&nbsp;([^<]+)<\/b><\/font>/i)
      return m ? m[1] : null
    })() ||
    // Worker: etiqueta "Razón Social / Nombre del contribuyente / Denominación"
    extractField(
      texto,
      /(?:raz[oó]n social|razon social|nombre\s*del\s*contribuyente|denominaci[oó]n)\s*[:.<\s]*/i,
      /([^<\n]{2,120})/
    ) ||
    // Server: variantes en tabla HTML
    texto.match(/Raz[oó]n\s+Social[:\s]*<\/[^>]+>\s*<[^>]+>\s*<[^>]+>([^<]+)/i)?.[1] ||
    texto.match(/ Raz[oó]n Social\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)?.[1] ||
    texto.match(/<b>\s*Raz[oó]n\s+Social\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)?.[1] ||
    // Worker: primer <b><font> que parezca un nombre
    (function () {
      const bolds = [
        ...texto.matchAll(
          /\s*<b>\s*<font[^>]*>\s*([^<]{2,150}?)\s*<\/b>\s*<\/font>|\s*<b>\s*<font[^>]*>\s*([^<]{2,150}?)\s*<\/font>\s*<\/b>/gi
        )
      ]
      for (const m of bolds) {
        const candidate = cleanName(m[1] || m[2])
        if (candidate) return candidate
      }
      return null
    })() ||
    nameBeforeActivity(texto)

  if (name) {
    name = name.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
    const open = (name.match(/\(/g) || []).length
    const close = (name.match(/\)/g) || []).length
    if (open > close) name += ')'
  }
  if (isErrorMessageLike(name)) name = null

  // --- Porcentaje de contribución (number | null) ---
  let pct = null
  const patrones = [
    /retenci[oó]n\s*(?:del|de\s+un)\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*%/i,
    /(\d{1,3}(?:[.,]\d{1,2})?)\s*%\s*(?:de\s*)?contribuci[oó]n/i,
    /contribuci[oó]n[^%]*?(\d{1,3}(?:[.,]\d{1,2})?)\s*%/i,
    /porcentaje[:\s]*(\d{1,3})\s*%/i
  ]
  for (const re of patrones) {
    const m = texto.match(re)
    if (m) {
      pct = parseFloat(String(m[1]).replace(',', '.'))
      break
    }
  }

  // --- Condición ---
  const condicion = extraerCondicion(texto)

  const result = { name, pct, condicion }
  if (debug) {
    result.rawHtml = String(html || '').slice(0, 4000)
    result.rawLength = String(html || '').length
  }
  return result
}

// === Flujo nuevo (API de contribuyentes, JSON) ===
//
// Cuatro pasos que comparten cookies:
//   1. obtenerCaptchaSeniat   -> token + imagen
//   2. el usuario escribe el código
//   3. validarCaptchaSeniat   -> true
//   4. consultarRifSeniat     -> datos del contribuyente
//
// Todo vive aquí para que server/index.js y worker/src/index.js
// hagan exactamente lo mismo (antes quedaban divergentes).

// RIF oficial: letra (V, E, J, P, G o C) + nueve dígitos, SIN
// guiones ni espacios (así lo rechaza/acepta TAXPAYER_RIF_INVALID).
// La forma con guiones trae además el dígito de verificación
// (J-500821484-4): ese último grupo se descarta, el SENIAT no lo
// tiene en cuenta.
export function normalizarRifSeniat(rif) {
  const crudo = String(rif || '').trim().toUpperCase()
  const oficial = crudo.match(/^([VEJPGC])-(\d{9})-(\d)$/)
  if (oficial) return oficial[1] + oficial[2]
  return crudo.replace(/[\s-]/g, '')
}

export function esRifValidoSeniat(rif) {
  return /^[VEJPGC]\d{9}$/.test(normalizarRifSeniat(rif))
}

function cabecerasSeniat(cfg, cookies) {
  const cookieHeader = (cookies || []).join('; ')
  return {
    'User-Agent': cfg.userAgent || DEFAULT_UA,
    Accept: 'application/json, text/plain, */*',
    ...(cookieHeader ? { Cookie: cookieHeader } : {})
  }
}

// El SENIAT (F5 BIG-IP ASM) devuelve 403 cuando detecta demasiadas
// consultas desde la misma red, y 429 cuando pide ir más despacio.
// No son errores de configuración: hay que decirlo claro.
function mensajeEstadoSeniat(status) {
  if (status === 403) {
    return 'El SENIAT está rechazando las consultas desde esta red (HTTP 403). Espera unos minutos y vuelve a intentarlo.'
  }
  if (status === 429) {
    return 'El SENIAT pide hacer las consultas más despacio (HTTP 429). Espera unos minutos y vuelve a intentarlo.'
  }
  return `SENIAT respondió HTTP ${status}`
}

// El SENIAT devuelve errores JSON con un "code" estable:
// RIF_INQUIRY_CAPTCHA_INVALID, RIF_INQUIRY_NOT_FOUND,
// TAXPAYER_RIF_INVALID... Se extrae para que server y worker
// clasifiquen igual.
async function leerErrorSeniat(res) {
  let body = null
  try {
    body = await res.json()
  } catch {
    /* respuesta sin cuerpo JSON (502 en HTML, p. ej.) */
  }
  return {
    status: res.status,
    code: body && typeof body.code === 'string' ? body.code : '',
    message: (body && (body.message || body.error)) || `HTTP ${res.status}`
  }
}

// 1 + 2: pide el token y baja la imagen, devolviendo las cookies
// acumuladas (el token solo vale con esa sesión).
export async function obtenerCaptchaSeniat(cfg) {
  return fetchWithRetry(async () => {
    const tokenRes = await fetchWithTimeout(cfg.tokenUrl, {
      headers: {
        'User-Agent': cfg.userAgent || DEFAULT_UA,
        Accept: 'text/plain, */*'
      }
    })
    if (!tokenRes.ok) {
      throw new Error(
        tokenRes.status === 403 || tokenRes.status === 429
          ? mensajeEstadoSeniat(tokenRes.status)
          : `SENIAT respondió HTTP ${tokenRes.status} al pedir el token de captcha`
      )
    }
    const token = (await tokenRes.text()).replace(/^"+|"+$/g, '').trim()
    if (!token) throw new Error('SENIAT no devolvió un token de captcha')
    // Si la URL base no es la API (p. ej. el portal en SPA), aquí
    // llega una página HTML en lugar del token: se detecta para que
    // el error diga qué hay que revisar y no "captcha inválido".
    if (token.includes('<') || !/^[A-Za-z0-9._-]{8,128}$/.test(token)) {
      throw new Error(
        'La URL base del SENIAT no apunta a la API de contribuyentes. ' +
          'Revísala en Herramientas → Configuración del SENIAT (debe ser https://apicontri.seniat.gob.ve).'
      )
    }

    let cookies = mergeCookies([], stripCookieParts(readCookies(tokenRes.headers)))

    const captchaRes = await fetchWithTimeout(
      `${cfg.captchaUrl}?token=${encodeURIComponent(token)}`,
      { headers: cabecerasSeniat(cfg, cookies) }
    )
    cookies = mergeCookies(cookies, stripCookieParts(readCookies(captchaRes.headers)))

    // Un 502/503 no lanza excepción en fetch: validar status,
    // content-type y magic bytes para no devolver texto como imagen.
    if (!captchaRes.ok) {
      throw new Error(`SENIAT respondió HTTP ${captchaRes.status} en el captcha`)
    }
    const ctype = String(captchaRes.headers.get('content-type') || '')
    if (!/^image\//i.test(ctype)) {
      throw new Error(`SENIAT no devolvió una imagen de captcha (content-type: ${ctype || 'desconocido'})`)
    }
    const buf = await captchaRes.arrayBuffer()
    if (!buf || buf.byteLength === 0) throw new Error('SENIAT no devolvió imagen de captcha')
    if (!isLikelyImage(buf)) {
      throw new Error('SENIAT devolvió contenido que no es una imagen de captcha')
    }
    return { token, imageBase64: arrayBufferToBase64(buf), cookies }
  })
}

// 3: valida el código escrito contra la imagen. Devuelve
// { ok: true } o { ok: false, motivo: 'captcha' | 'error', mensaje }.
export async function validarCaptchaSeniat(cfg, { token, codigo, cookies = [] }) {
  const res = await fetchWithTimeout(cfg.captchaUrl, {
    method: 'POST',
    headers: {
      ...cabecerasSeniat(cfg, cookies),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ token, code: String(codigo || '').trim().toUpperCase() })
  })
  if (!res.ok) {
    const err = await leerErrorSeniat(res)
    const bloqueado = res.status === 403 || res.status === 429
    return {
      ok: false,
      motivo: !bloqueado && /CAPTCHA/i.test(err.code) ? 'captcha' : 'error',
      mensaje: bloqueado ? mensajeEstadoSeniat(res.status) : err.message
    }
  }
  const body = await res.text()
  const ok = body === 'true' || body.trim() === '"true"'
  return ok ? { ok: true } : { ok: false, motivo: 'captcha', mensaje: 'El código no coincide con la imagen.' }
}

// 4: consulta el RIF. Devuelve { ok: true, datos } o
// { ok: false, motivo, mensaje }.
export async function consultarRifSeniat(cfg, { rif, token, cookies = [] }) {
  const limpio = normalizarRifSeniat(rif)
  if (!esRifValidoSeniat(limpio)) {
    return {
      ok: false,
      motivo: 'rif-invalido',
      mensaje: 'El RIF debe tener una letra (V, E, J, P, G o C) seguida de nueve dígitos.'
    }
  }
  const url = `${cfg.consultaUrl}?rif=${encodeURIComponent(limpio)}&captchaToken=${encodeURIComponent(token)}`
  const res = await fetchWithTimeout(url, { headers: cabecerasSeniat(cfg, cookies) })
  if (!res.ok) {
    if (res.status === 403 || res.status === 429) {
      return { ok: false, motivo: 'error', mensaje: mensajeEstadoSeniat(res.status) }
    }
    const err = await leerErrorSeniat(res)
    if (/CAPTCHA/i.test(err.code)) return { ok: false, motivo: 'captcha', mensaje: err.message }
    if (/NOT_FOUND/i.test(err.code)) return { ok: false, motivo: 'no-encontrado', mensaje: err.message }
    if (/RIF_INVALID/i.test(err.code)) return { ok: false, motivo: 'rif-invalido', mensaje: err.message }
    return { ok: false, motivo: 'error', mensaje: err.message }
  }
  const datos = await res.json()
  if (!datos || typeof datos !== 'object' || !datos.name) {
    return { ok: false, motivo: 'no-encontrado', mensaje: 'El SENIAT no devolvió datos para ese RIF' }
  }
  return { ok: true, datos }
}

// JSON de /v1/consulta-rif -> misma forma que parseResult para que
// el resto de la app (DataPreview, reportes) no cambie:
//   { nombreRazon, porcentajeContribucion, condicion, ... }
//
// Campos reales del SENIAT (verificado con J500821484):
//   rif, name, expired, personalSignatures, economicActivity,
//   condition, retentionNote
export function parseConsultaRif(datos) {
  const d = datos || {}
  const note = String(d.retentionNote || '')

  // "…requiere la retención del 75 % del impuesto causado."
  let pct = null
  const patrones = [
    /retenci[oó]n\s*(?:del|de\s+un)\s+(\d{1,3}(?:[.,]\d{1,2})?)\s*%/i,
    /(\d{1,3}(?:[.,]\d{1,2})?)\s*%\s*(?:de\s*)?contribuci[oó]n/i,
    /contribuci[oó]n[^%]*?(\d{1,3}(?:[.,]\d{1,2})?)\s*%/i
  ]
  for (const re of patrones) {
    const m = note.match(re)
    if (m) {
      pct = parseFloat(m[1].replace(',', '.'))
      break
    }
  }

  const nombre = typeof d.name === 'string' ? d.name.trim() : ''
  return {
    nombreRazon: isErrorMessageLike(nombre) ? '' : nombre,
    porcentajeContribucion: pct,
    condicion: typeof d.condition === 'string' ? d.condition.trim() : '',
    actividadEconomica: typeof d.economicActivity === 'string' ? d.economicActivity.trim() : '',
    rif: typeof d.rif === 'string' ? d.rif : '',
    expirado: d.expired === true
  }
}
