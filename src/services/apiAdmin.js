// ============================================================
// DualLedger - Cliente de administración de la base de datos
// ============================================================

import { resolveApiBase, refrescarConfigApi } from '../utils/api.js'

const TOKEN_KEY = 'dualledger:adminToken'

// Base de /api/admin: en desarrollo '/api' (proxy de Vite) y en
// producción la URL de VITE_API_URL (misma resolución que el resto
// de rutas; con '/api/admin' fijo el panel fallaba en producción).
function apiAdminBase() {
  return resolveApiBase() + '/admin'
}

// Token de administración del backend (env ADMIN_TOKEN del repo
// DualLedger-API). Prioridad: localStorage (override en runtime)
// > VITE_ADMIN_TOKEN (variable de build, en .env).
function adminToken() {
  try {
    const local = localStorage.getItem(TOKEN_KEY)
    if (local && local.trim()) return local.trim()
  } catch { /* noop */ }
  try {
    const env = import.meta.env && import.meta.env.VITE_ADMIN_TOKEN
    if (env && String(env).trim()) return String(env).trim()
  } catch { /* noop */ }
  return ''
}

function adminHeaders(extra = {}) {
  const token = adminToken()
  return token ? { ...extra, 'X-Admin-Token': token } : extra
}

async function req(path, options = {}) {
  const baseInicial = apiAdminBase()
  const pedir = (baseActual) => fetch(baseActual + path, {
    headers: adminHeaders({ 'Content-Type': 'application/json' }),
    ...options
  })

  let res
  try {
    res = await pedir(baseInicial)
  } catch (error) {
    // Fallo de red: la URL de la API pudo cambiar (tunel reparado por
    // el vigilante). Re-leer api-config.json y reintentar una sola vez.
    if (error && error.name === 'AbortError') throw error
    await refrescarConfigApi()
    const nuevaBase = apiAdminBase()
    if (nuevaBase === baseInicial) throw error
    res = await pedir(nuevaBase)
  }
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('application/json') ? await res.json() : await res.text()
  if (!res.ok) {
    const msg = data && typeof data === 'object' && data.error ? data.error : String(data)
    const err = new Error(msg)
    err.code = data && typeof data === 'object' ? data.code : undefined
    throw err
  }
  return data
}

export function getStatus() {
  return req('/status')
}

export function dbUp() {
  return req('/db/up', { method: 'POST', body: '{}' })
}

export function dbDown() {
  return req('/db/down', { method: 'POST', body: '{}' })
}

export function dbConnect(url) {
  return req('/db/connect', { method: 'POST', body: JSON.stringify({ url }) })
}

export function getTables() {
  return req('/tables')
}

export function getTableData(name, { limit = 100, offset = 0, order } = {}) {
  const q = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (order) q.set('order', order)
  return req(`/tables/${name}?${q}`)
}

export function insertRow(name, row) {
  return req(`/tables/${name}/rows`, { method: 'POST', body: JSON.stringify({ row }) })
}

export function updateRow(name, key, row) {
  return req(`/tables/${name}/rows`, { method: 'PUT', body: JSON.stringify({ key, row }) })
}

export function deleteRows(name, keys) {
  return req(`/tables/${name}/rows`, { method: 'DELETE', body: JSON.stringify({ keys }) })
}

export function exportTableUrl(name, fmt) {
  return `${apiAdminBase()}/export/${name}?fmt=${fmt}`
}

export function exportAllUrl(fmt) {
  return `${apiAdminBase()}/export/all?fmt=${fmt}`
}

export async function downloadUrl(url, filename) {
  const res = await fetch(url, adminHeaders())
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try {
      const data = await res.json()
      if (data && data.error) msg = data.error
    } catch { /* noop */ }
    throw new Error(msg)
  }
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

export function importInto(name, fmt, content) {
  return req(`/import/${name}`, { method: 'POST', body: JSON.stringify({ fmt, content }) })
}

export function importSql(content) {
  return req('/import/sql', { method: 'POST', body: JSON.stringify({ content }) })
}