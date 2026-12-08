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

export const SENIAT_BASE = 'https://contribuyente.seniat.gob.ve'
export const FORM_URL = `${SENIAT_BASE}/BuscaRif/BuscaRif.jsp`
export const CAPTCHA_URL = `${SENIAT_BASE}/BuscaRif/Captcha.jpg`
export const SENIAT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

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
  } catch (e) {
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
export function extractField(html, labelRe, valueRe, flags = 'i') {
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
