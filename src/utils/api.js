import { getApiUrl, getSeniatConfig } from './settings.js'
import { leerToken, limpiarSesion } from './session.js'
import { empresaActiva } from './empresa.js'

// Evento global: la API rechazó la sesión (token vencido o
// inválido). main.js lo escucha y devuelve al login.
export const EVENTO_SESION_EXPIRADA = 'dualledger:sesion-expirada'

// Base de la API. Prioridad:
//  1) override manual en localStorage
//  2) api-config.json en runtime (URL actual; la actualiza el vigilante
//     tras reparar el tunel, sin re-compilar ni recargar la pagina)
//  3) VITE_API_URL (build de produccion que apunta a la API desplegada)
//  4) VITE_SENIAT_WORKER_URL (compatibilidad con builds anteriores)
//  5) /api (mismo origen: proxy de Vite en dev, o API tras el mismo dominio)
const ENV = import.meta.env || {}
const ENV_BASE = (ENV.VITE_API_URL || ENV.VITE_SENIAT_WORKER_URL || '').replace(/\/+$/, '')
const DEFAULT_BASE = ENV_BASE || '/api'

let configRuntime = ''
let configInicial = null

async function leerConfigApi() {
  try {
    const res = await fetch('./api-config.json', { cache: 'no-store' })
    if (res.ok) {
      const datos = await res.json()
      if (datos && typeof datos.apiUrl === 'string') {
        return datos.apiUrl.replace(/\/+$/, '')
      }
    }
  } catch { /* sin archivo (dev) o sin red: seguimos con lo embebido */ }
  return ''
}

// Primera lectura: se espera antes de la primera peticion (mismo origen,
// rapida) con tiempo tope para no colgar el login si algo falla.
export function cargarConfigApi() {
  if (!configInicial) {
    const real = leerConfigApi().then((valor) => { configRuntime = valor; return valor })
    configInicial = Promise.race([
      real,
      new Promise((resolver) => setTimeout(() => resolver(configRuntime), 3000))
    ])
  }
  return configInicial
}

// Relectura forzada: la usa request() cuando una peticion falla por red
// (el tunel pudo cambiar de URL tras una reparacion del vigilante).
export async function refrescarConfigApi() {
  const valor = await leerConfigApi()
  configRuntime = valor
  return valor
}

export function resolveApiBase() {
  const override = getApiUrl()
  return (override || configRuntime || DEFAULT_BASE).replace(/\/+$/, '')
}

// Endpoints que usan la configuración del SENIAT
const SENIAT_ENDPOINTS = ['/captcha', '/lookup', '/verify']

function isSeniatEndpoint(path) {
  return SENIAT_ENDPOINTS.some((ep) => path.startsWith(ep))
}

async function request(path, { method = 'GET', body, signal, base } = {}) {
  // Esperar la config de runtime antes de resolver la base (solo la
  // primera vez; despues la promesa ya esta resuelta).
  await cargarConfigApi()
  const baseInicial = (base || resolveApiBase()).replace(/\/+$/, '')
  // JWT de la sesión: todas las rutas de negocio lo exigen.
  const token = leerToken()
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`
  // Contexto de empresa: el back lo usa para guardar/leer en el
  // tenant correcto (requisito: todo lo registrado queda en la
  // empresa seleccionada). Viaja en header para no alterar los bodies.
  const empresa = empresaActiva()
  if (empresa && empresa.id) headers['X-Empresa-Id'] = empresa.id
  // Configuración del SENIAT (para endpoints que la necesitan).
  // Solo viaja la URL base: el back deriva el resto de rutas.
  if (isSeniatEndpoint(path)) {
    const seniat = getSeniatConfig()
    headers['X-Seniat-Base-Url'] = seniat.baseUrl
    headers['X-Seniat-User-Agent'] = seniat.userAgent
  }
  const payload = body !== undefined ? JSON.stringify(body) : undefined

  const pedir = (baseActual) => fetch(`${baseActual}${path}`, {
    method,
    headers,
    body: payload,
    signal
  })

  let res
  try {
    res = await pedir(baseInicial)
  } catch (error) {
    // Fallo de red: la URL de la API pudo cambiar (tunel reparado por
    // el vigilante). Re-leer api-config.json y reintentar una sola vez
    // con la URL nueva, sin recargar la pagina.
    if (error && error.name === 'AbortError') throw error
    const nuevaBase = await refrescarConfigApi()
    if (base || !nuevaBase || nuevaBase === baseInicial) throw error
    res = await pedir(nuevaBase)
  }
  // Sesión rechazada por el servidor: limpiar y volver al login.
  // (El propio login recibe 401 con credenciales malas: no cuenta.)
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    limpiarSesion()
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
    }
  }
  if (!res.ok) {
    let message = `El servidor respondió HTTP ${res.status}`
    try {
      const data = await res.json()
      if (data && data.error) message = data.error
    } catch { /* respuesta sin cuerpo JSON */ }
    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function postJson(path, body, opts = {}) {
  return request(path, { ...opts, method: 'POST', body })
}

export async function getJson(path, opts = {}) {
  return request(path, { ...opts, method: 'GET' })
}

export async function putJson(path, body, opts = {}) {
  return request(path, { ...opts, method: 'PUT', body })
}

export async function deleteJson(path, opts = {}) {
  return request(path, { ...opts, method: 'DELETE' })
}
