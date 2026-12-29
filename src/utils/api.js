import { getApiUrl, getSeniatConfig } from './settings.js'
import { leerToken, limpiarSesion } from './session.js'
import { empresaActiva } from './empresa.js'

// Evento global: la API rechazó la sesión (token vencido o
// inválido). main.js lo escucha y devuelve al login.
export const EVENTO_SESION_EXPIRADA = 'dualledger:sesion-expirada'

// Base de la API. Prioridad:
//  1) override manual en localStorage
//  2) VITE_API_URL (build de produccion que apunta a la API desplegada)
//  3) VITE_SENIAT_WORKER_URL (compatibilidad con builds anteriores)
//  4) /api (mismo origen: proxy de Vite en dev, o API tras el mismo dominio)
const ENV = import.meta.env || {}
const ENV_BASE = (ENV.VITE_API_URL || ENV.VITE_SENIAT_WORKER_URL || '').replace(/\/+$/, '')
const DEFAULT_BASE = ENV_BASE || '/api'

export function resolveApiBase() {
  const override = getApiUrl()
  return (override || DEFAULT_BASE).replace(/\/+$/, '')
}

// Endpoints que usan la configuración del SENIAT
const SENIAT_ENDPOINTS = ['/captcha', '/lookup', '/verify']

function isSeniatEndpoint(path) {
  return SENIAT_ENDPOINTS.some(ep => path.startsWith(ep))
}

async function request(path, { method = 'GET', body, signal, base } = {}) {
  const url = `${base || resolveApiBase()}${path}`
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
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal
  })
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
    let duplicado = false
    try {
      const data = await res.json()
      if (data && data.error) message = data.error
      // Rechazo por duplicado: la factura ya existe en la base. No es
      // un fallo de red, no debe entrar en la cola de reintentos.
      duplicado = !!(data && data.duplicado)
    } catch { /* respuesta sin cuerpo JSON */ }
    const err = new Error(message)
    err.status = res.status
    err.duplicado = duplicado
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
