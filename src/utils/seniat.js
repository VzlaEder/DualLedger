import Tesseract from 'tesseract.js'
import { getAiProvider } from './apiKey'
import { transcribeCaptchaWithGemini } from './gemini'
import { transcribeCaptchaWithNvidia } from './nvidia'
import { resolveApiBase } from './api.js'
import { leerToken } from './session.js'
import { getSeniatConfig } from './settings.js'

const CACHE_PREFIX = 'dualledger-seniat:'
const MAX_ATTEMPTS = 3
const ATTEMPT_DELAY_MS = 3000
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 días

function workerUrl() {
  return resolveApiBase()
}

function workerAvailable() {
  return !!workerUrl()
}

function normalizeRif(rif) {
  return String(rif || '').replace(/[\s-]/g, '').toUpperCase()
}

function sanitizeCaptcha(text) {
  return String(text || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 10)
}

const ERROR_NAME_PATTERN = /no\s+coincide|el\s+c[dó]digo|la\s+imagen|rechazad|no\s+es\s+correcto/i

function isErrorMessageLike(value) {
  return ERROR_NAME_PATTERN.test(String(value || ''))
}

function isNotFoundLike(value) {
  return /no\s+existe|no\s+se\s+encontr/i.test(String(value || ''))
}

function readCache(rif) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + rif)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data) return null
    // TTL: expira a los 30 días
    if (data.consultadoEn && Date.now() - data.consultadoEn > CACHE_TTL_MS) {
      return null
    }
    return data
  } catch {
    return null
  }
}

function writeCache(rif, data) {
  try {
    const payload = { ...data, consultadoEn: Date.now() }
    localStorage.setItem(CACHE_PREFIX + rif, JSON.stringify(payload))
  } catch { /* sin espacio / privacidad */ }
}

async function postJson(path, body, signal, timeoutMs = 20000) {
  const base = workerUrl()
  if (!base) throw new Error('El servicio SENIAT no está configurado. Usa el botón \u2699 Herramientas.')
  // Timeout propio: sin esto una llamada colgada deja el spinner activo para siempre.
  const composed = composeSignals(signal, timeoutMs)
  // JWT de la sesión: las rutas SENIAT de la API lo exigen (el
  // Worker externo lo ignora, solo lo recibe de extra).
  const token = leerToken()
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  // Configuración del SENIAT de la empresa (URL base del servicio):
  // sin estas cabeceras el back usa los valores por defecto y la
  // verificación falla cuando el cliente configuró otro dominio/puente.
  const seniat = getSeniatConfig()
  headers['X-Seniat-Base-Url'] = seniat.baseUrl
  headers['X-Seniat-User-Agent'] = seniat.userAgent
  let res
  try {
    res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: composed.signal
    })
  } catch (e) {
    if (composed.timedOut) {
      const err = new Error('El SENIAT no responde. Intenta de nuevo en unos minutos.')
      err.name = 'TimeoutError'
      throw err
    }
    throw e
  } finally {
    composed.dispose()
  }
  if (!res.ok) {
    // Leer el cuerpo del error para mostrar un mensaje útil (p. ej. SENIAT caído).
    let detail = ''
    try {
      const errBody = await res.json()
      detail = errBody.detail || errBody.error || ''
    } catch { /* cuerpo no JSON */ }
    const err = new Error(detail || `Worker respondió HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

// Combina un AbortSignal externo con un timeout propio, devolviendo también
// un flag `timedOut` para poder distinguir timeout de cancelación del usuario.
function composeSignals(externalSignal, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  const timers = []
  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }
  if (timeoutMs && timeoutMs > 0) {
    const t = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
    timers.push(t)
  }
  return {
    signal: controller.signal,
    get timedOut() { return timedOut },
    dispose() {
      timers.forEach(clearTimeout)
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

// Garantiza que una promesa (p. ej. el modal de captcha manual) SIEMPRE se
// resuelva o rechace. Sin esto, un cierre inesperado deja la verificación
// colgada para siempre y solo un Ctrl+F5 la recupera.
function withTimeout(promise, ms, message) {
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(message)
      err.name = 'TimeoutError'
      reject(err)
    }, ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const CAPTCHA_WAIT_TIMEOUT_MS = 120000 // 2 min para que el usuario escriba el código
const TESSERACT_TIMEOUT_MS = 45000

async function solveCaptchaWithAi(base64Image, signal) {
  const provider = getAiProvider()
  const text = provider === 'nvidia'
    ? await transcribeCaptchaWithNvidia(base64Image, { signal })
    : await transcribeCaptchaWithGemini(base64Image, { signal })
  const clean = sanitizeCaptcha(text)
  if (!clean) throw new Error((provider === 'nvidia' ? 'NVIDIA' : 'Gemini') + ' no pudo leer el captcha')
  return clean
}

async function solveCaptchaWithTesseract(base64Image) {
  const dataUrl = `data:image/jpeg;base64,${base64Image}`
  // Tesseract no acepta AbortSignal: lo protegemos con un timeout propio
  // para que un worker colgado no deje la verificación pendiente para siempre.
  const result = await withTimeout(
    Tesseract.recognize(dataUrl, 'eng', {
      tessedit_pageseg_mode: '7',
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    }),
    TESSERACT_TIMEOUT_MS,
    'Tesseract tardó demasiado en leer el captcha'
  )
  const clean = sanitizeCaptcha(result.data.text)
  if (!clean) throw new Error('Tesseract no pudo leer el captcha')
  return clean
}

function throwIfAborted(signal) {
  if (signal && signal.aborted) {
    const err = new Error('Verificación cancelada')
    err.name = 'AbortError'
    throw err
  }
}

async function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      const err = new Error('Verificación cancelada')
      err.name = 'AbortError'
      return reject(err)
    }
    const t = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      const err = new Error('Verificación cancelada')
      err.name = 'AbortError'
      reject(err)
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true })
  })
}

export async function lookupSharedCache(rif, signal) {
  try {
    const lookup = await postJson('/lookup', { rif }, signal)
    if (lookup && lookup.hit && lookup.ok) return lookup
  } catch (e) {
    if (e && e.name === 'AbortError') throw e
    console.warn('[SENIAT] lookup en cache compartida falló:', e)
  }
  return null
}

export async function verificarRifEnSeniat(rif, { forceRefresh = false, signal, onCaptchaNeeded } = {}) {
  const normalized = normalizeRif(rif)
  if (!normalized) throw new Error('No hay RIF para verificar')
  if (!workerAvailable()) throw new Error('El servicio SENIAT no está configurado. Usa el botón \u2699 Herramientas.')

  if (!forceRefresh) {
    const local = readCache(normalized)
    if (local && (local.nombreRazon || local.porcentajeContribucion != null)) {
      if (isErrorMessageLike(local.nombreRazon) || isNotFoundLike(local.nombreRazon)) {
        writeCache(normalized, {})
      } else {
        return local
      }
    }

    const shared = await lookupSharedCache(normalized, signal)
    if (shared && !isErrorMessageLike(shared.nombreRazon) && !isNotFoundLike(shared.nombreRazon)) {
      writeCache(normalized, shared)
      return shared
    }
  }

  let lastErr = null
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    throwIfAborted(signal)

    let captcha
    try {
      captcha = await postJson('/captcha', {}, signal)
    } catch (e) {
      if (e && e.name === 'AbortError') throw e
      captcha = null
      lastErr = e
    }
    if (!captcha || !captcha.ok) {
      const detail = (captcha && captcha.detail) || ''
      const errMsg = (captcha && captcha.error) || 'No se pudo obtener el captcha del SENIAT'
      if (/403|rechazando|429/i.test(detail) || /403|rechazando/i.test(errMsg)) {
        // El portal del SENIAT limita por ráfagas desde la misma red.
        lastErr = new Error('El SENIAT está ocupado o rechazando consultas en este momento. Espera unos minutos y vuelve a intentar.')
      } else if (detail.includes('Timeout') || detail.includes('timeout') || detail.includes('aborted')) {
        lastErr = new Error('El SENIAT no responde. Puede estar temporalmente fuera de servicio. Intenta de nuevo en unos minutos.')
      } else if (detail.includes('ECONNREFUSED') || detail.includes('fetch failed')) {
        lastErr = new Error('No se pudo conectar con el SENIAT. Verifica tu conexión a internet.')
      } else {
        lastErr = new Error(errMsg)
      }
      await delay(ATTEMPT_DELAY_MS, signal)
      continue
    }

    let codigo = null
    if (typeof onCaptchaNeeded === 'function') {
      try {
        // Watchdog: si el modal no se cierra (promesa huérfana), cortamos igual.
        const manual = await withTimeout(
          onCaptchaNeeded(captcha),
          CAPTCHA_WAIT_TIMEOUT_MS,
          'Se agotó el tiempo de espera del captcha. Intenta de nuevo.'
        )
        codigo = sanitizeCaptcha(manual)
      } catch (e) {
        if (e && e.name === 'AbortError') throw e
        lastErr = e
      }
    } else {
      try {
        codigo = await solveCaptchaWithAi(captcha.imageBase64, signal)
      } catch (e) {
        if (e && e.name === 'AbortError') throw e
        console.warn('[SENIAT] Gemini falló en captcha, usando Tesseract:', e)
        try {
          codigo = await solveCaptchaWithTesseract(captcha.imageBase64)
        } catch (e2) {
          if (e2 && e2.name === 'AbortError') throw e2
          lastErr = e2
        }
      }
    }
    if (!codigo) continue

    let verify
    try {
      // `token` y `cookies` son la sesión del captcha: el SENIAT los
      // exige en la consulta (sin ellos responde CAPTCHA_INVALID).
      verify = await postJson('/verify', {
        rif: normalized,
        codigo,
        token: captcha.token,
        cookies: captcha.cookies
      }, signal)
    } catch (e) {
      if (e && e.name === 'AbortError') throw e
      throw new Error((e && e.message) || 'Fall\u00f3 la consulta al SENIAT', { cause: e })
    }
    if (verify.ok) {
      const data = {
        rif: normalized,
        nombreRazon: verify.nombreRazon || '',
        porcentajeContribucion: verify.porcentajeContribucion,
        condicion: verify.condicion || '',
        actividadEconomica: verify.actividadEconomica || ''
      }
      // Defensa: si el nombre devuelto parece mensaje de error del SENIAT,
      // no lo guardamos y volvemos a intentar (rechazo de captcha).
      if (isErrorMessageLike(verify.nombreRazon)) {
        lastErr = new Error('El captcha fue rechazado por el SENIAT')
        await delay(ATTEMPT_DELAY_MS, signal)
        continue
      }
      if (isNotFoundLike(verify.nombreRazon)) {
        throw new Error('El RIF no existe en el SENIAT')
      }
      writeCache(normalized, { ...data, fromCache: false })
      return { ...data, fromCache: false }
    }
    if (verify.notFound) {
      throw new Error('El RIF no existe en el SENIAT')
    }
    if (verify.captchaError) {
      lastErr = new Error('El captcha fue rechazado por el SENIAT')
      await delay(ATTEMPT_DELAY_MS, signal)
      continue
    }
    throw new Error(verify.error || 'El SENIAT no devolvió datos')
  }

  throw lastErr || new Error('No se pudo verificar el RIF en el SENIAT')
}




