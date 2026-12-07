// ============================================================
// DualLedger - Sesión (JWT) en el navegador
// ============================================================
// Guarda el token que emite POST /api/auth/login. Lo usan
// auth.js (estado de sesión) y api.js (cabecera Authorization).
// El token vence solos (exp del JWT); al vencer se limpia y la
// app vuelve al login.
// ============================================================

const CLAVE = 'dualledger:session'

export function guardarSesion({ token, user, expiraEn }) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ token, user, expiraEn }))
  } catch (e) {
    /* modo privado / sin espacio */
  }
}

// Devuelve la sesión válida o null (limpia si expiró).
export function leerSesion() {
  try {
    const raw = localStorage.getItem(CLAVE)
    if (!raw) return null
    const sesion = JSON.parse(raw)
    if (!sesion || !sesion.token) return null
    if (sesion.expiraEn && Math.floor(Date.now() / 1000) >= sesion.expiraEn) {
      limpiarSesion()
      return null
    }
    return sesion
  } catch (e) {
    return null
  }
}

export function leerToken() {
  const sesion = leerSesion()
  return sesion ? sesion.token : ''
}

export function limpiarSesion() {
  try {
    localStorage.removeItem(CLAVE)
  } catch (e) {
    /* noop */
  }
}
