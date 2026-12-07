// ============================================================
// DualLedger API - Autenticación server-side (P1 de seguridad)
// ============================================================
// Cierra los dos hallazgos "Auth 100% client-side" y "endpoints
// de negocio sin autenticación":
//  - Contraseñas hasheadas con bcrypt (nunca en texto plano ni
//    en el bundle del frontend).
//  - Sesión como JWT firmado con HMAC-SHA256 (HS256): el servidor
//    valida cada petición sin guardar estado.
// Todo es puro (solo crypto + bcryptjs) para probarlo en Node
// sin levantar Express.
// ============================================================

import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import bcrypt from 'bcryptjs'

const BCRYPT_ROUNDS = 10

// === Contraseñas (bcrypt) ===

export async function hashPassword(password) {
  return bcrypt.hash(String(password), BCRYPT_ROUNDS)
}

export async function verificarPassword(hash, password) {
  if (!hash) return false
  try {
    return await bcrypt.compare(String(password), String(hash))
  } catch (e) {
    return false
  }
}

// === JWT HS256 (firmado con HMAC-SHA256, sin dependencias) ===

function b64url(datos) {
  return Buffer.from(datos)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function b64urlJson(obj) {
  return b64url(JSON.stringify(obj))
}

function desdeB64url(texto) {
  const base64 = String(texto).replace(/-/g, '+').replace(/_/g, '/')
  return Buffer.from(base64, 'base64').toString('utf8')
}

function firmaDe(datos, secreto) {
  return b64url(createHmac('sha256', secreto).update(datos).digest())
}

// Devuelve { token, expiraEn } (expiraEn en segundos epoch).
export function firmarJwt(payload, secreto, opciones = {}) {
  const expiraSeg = Number(opciones.expiraSeg) || 43200
  const ahora =
    Number(opciones.ahora) || Math.floor(Date.now() / 1000)
  if (!secreto) throw new Error('secreto JWT vacío')
  const header = { alg: 'HS256', typ: 'JWT' }
  const cuerpo = { ...payload, iat: ahora, exp: ahora + expiraSeg }
  const datos = `${b64urlJson(header)}.${b64urlJson(cuerpo)}`
  const token = `${datos}.${firmaDe(datos, secreto)}`
  return { token, expiraEn: cuerpo.exp }
}

// Devuelve { ok: true, payload } o { ok: false, error }.
export function verificarJwt(token, secreto, opciones = {}) {
  const ahora =
    Number(opciones.ahora) || Math.floor(Date.now() / 1000)
  if (!secreto) return { ok: false, error: 'secreto no configurado' }
  const partes = String(token || '').split('.')
  if (partes.length !== 3 || partes.some((p) => !p)) {
    return { ok: false, error: 'token inválido' }
  }
  const datos = `${partes[0]}.${partes[1]}`
  const esperada = Buffer.from(firmaDe(datos, secreto))
  const recibida = Buffer.from(partes[2])
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return { ok: false, error: 'firma inválida' }
  }
  let payload
  try {
    payload = JSON.parse(desdeB64url(partes[1]))
  } catch (e) {
    return { ok: false, error: 'token inválido' }
  }
  if (typeof payload.exp !== 'number' || payload.exp <= ahora) {
    return { ok: false, error: 'token expirado' }
  }
  return { ok: true, payload }
}

// === Peticiones ===

// Token desde la petición: Authorization: Bearer o X-Auth-Token.
export function tokenDeRequest(req) {
  const auth = String(req.get('authorization') || '')
  const m = /^Bearer\s+(.+)$/i.exec(auth)
  if (m) return m[1].trim()
  return String(req.get('x-auth-token') || '').trim()
}

// Rutas que NO requieren JWT:
//  - '/' y '/health' : sondas de estado (públicas)
//  - '/auth/login'   : inicio de sesión
//  - '/admin/*'      : usan su propio token de administración
export function esRutaExenta(path) {
  const p = String(path || '')
  return (
    p === '/' ||
    p === '/health' ||
    p === '/auth/login' ||
    p.startsWith('/admin')
  )
}

// Middleware: exige un JWT válido y adjunta req.usuario.
export function middlewareAuth(secreto) {
  return function requerirAuth(req, res, next) {
    const token = tokenDeRequest(req)
    const r = token ? verificarJwt(token, secreto) : { ok: false, error: 'falta el token' }
    if (!r.ok) {
      return res.status(401).json({ ok: false, error: `No autenticado: ${r.error}` })
    }
    req.usuario = r.payload
    return next()
  }
}

// Secreto JWT: el de la env JWT_SECRET si existe; si no, uno
// aleatorio por arranque (las sesiones se invalidan al reiniciar).
export function resolverJwtSecret(leerEnv = () => process.env.JWT_SECRET) {
  const configurado = String(leerEnv() || '').trim()
  if (configurado) return { secreto: configurado, generado: false }
  return { secreto: randomBytes(32).toString('hex'), generado: true }
}
