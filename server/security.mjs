// ============================================================
// DualLedger API - Controles de seguridad (P0)
// ============================================================
// - Token de administración para /api/admin/*: fail-closed, con
//   comparación en tiempo constante. Si ADMIN_TOKEN no está
//   definido se genera uno aleatorio por arranque (protegido
//   aunque nadie configure nada) y se imprime en el log.
// - Orígenes CORS: por defecto NO se envían cabeceras CORS (las
//   llamadas de mismo origen no las necesitan); CORS_ORIGIN
//   habilita orígenes externos de forma explícita.
// Los helpers son puros para poder probarlos en Node sin Express.
// ============================================================

import { randomBytes, timingSafeEqual } from 'crypto'

// Comparación en tiempo constante (evita ataques de temporización).
export function coincideToken(recibido, esperado) {
  const a = Buffer.from(String(recibido ?? ''), 'utf8')
  const b = Buffer.from(String(esperado ?? ''), 'utf8')
  if (!b.length || a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// Token de administración: el de la env ADMIN_TOKEN si existe;
// si no, uno aleatorio por arranque.
export function resolverTokenAdmin(leerEnv = () => process.env.ADMIN_TOKEN) {
  const configurado = String(leerEnv() || '').trim()
  if (configurado) return { token: configurado, generado: false }
  return { token: randomBytes(24).toString('hex'), generado: true }
}

// Token desde la petición: header X-Admin-Token o Authorization: Bearer.
export function tokenDeRequest(req) {
  const header = req.get('x-admin-token')
  if (header && String(header).trim()) return String(header).trim()
  const auth = String(req.get('authorization') || '')
  const m = /^Bearer\s+(.+)$/i.exec(auth)
  return m ? m[1].trim() : ''
}

// Middleware para /api/admin/*: exige el token en cada petición.
export function middlewareAdmin(token) {
  return function requerirAdmin(req, res, next) {
    if (coincideToken(tokenDeRequest(req), token)) return next()
    res.status(403).json({
      ok: false,
      error:
        'Ruta administrativa protegida: envía el header X-Admin-Token ' +
        '(o Authorization: Bearer) con el valor de ADMIN_TOKEN.'
    })
  }
}

// Orígenes CORS a partir de la env CORS_ORIGIN (separados por coma):
//  - vacía/ausente -> false  (sin cabeceras CORS; mismo origen no las necesita)
//  - "*" explícito  -> abierto a propósito
//  - lista          -> solo esos orígenes
export function resolverOrigenCors(valorEnv) {
  const lista = String(valorEnv || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!lista.length) return false
  if (lista.includes('*')) return '*'
  return lista
}
