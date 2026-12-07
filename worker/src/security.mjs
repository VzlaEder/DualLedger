// ============================================================
// Worker SENIAT - Controles de seguridad (P0)
// ============================================================
// Helpers puros (sin dependencias del runtime de Cloudflare)
// para poder probarlos en Node:
// - CORS: solo orígenes listados en CORS_ORIGIN (separados por
//   coma). Sin lista no se envían cabeceras CORS; las llamadas
//   server-to-server no están sujetas a CORS y siguen funcionando.
// - /deploy: requiere WORKER_DEPLOY_TOKEN (fail-closed: sin
//   token configurado la ruta queda cerrada).
// ============================================================

import { randomBytes, timingSafeEqual } from 'crypto'

function coincide(a, b) {
  const x = Buffer.from(String(a ?? ''), 'utf8')
  const y = Buffer.from(String(b ?? ''), 'utf8')
  if (!y.length || x.length !== y.length) return false
  return timingSafeEqual(x, y)
}

// Cabeceras CORS para el origen de una petición, o null si el
// origen no está permitido (el navegador bloqueará la respuesta).
export function corsParaOrigen(origin, valorEnv) {
  const lista = String(valorEnv || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const base = {
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Deploy-Token'
  }
  const origen = String(origin || '').trim()
  if (!origen) return { ...base } // server-to-server: no requiere ACAO
  if (lista.includes('*')) return { ...base, 'Access-Control-Allow-Origin': '*' }
  if (lista.includes(origen)) {
    return { ...base, 'Access-Control-Allow-Origin': origen, Vary: 'Origin' }
  }
  return null
}

// Autoriza POST /deploy: X-Deploy-Token o Authorization: Bearer
// contra WORKER_DEPLOY_TOKEN. Sin token configurado -> denegado.
export function deployAutorizado(request, valorEnv) {
  const esperado = String(valorEnv || '').trim()
  if (!esperado) return false
  let recibido = String(request.headers.get('x-deploy-token') || '').trim()
  if (!recibido) {
    const auth = String(request.headers.get('authorization') || '')
    const m = /^Bearer\s+(.+)$/i.exec(auth)
    if (m) recibido = m[1].trim()
  }
  return coincide(recibido, esperado)
}

// Token aleatorio (para generarlo al desplegar si no existe aún).
export function generarToken() {
  return randomBytes(24).toString('hex')
}
