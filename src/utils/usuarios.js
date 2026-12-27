// ============================================================
// DualLedger - Reglas de contraseñas (módulo puro)
// ============================================================
// La validación de verdad ocurre en la API
// (server/usuariosPg.mjs, función validarPasswordNueva). Aquí se
// replica el MISMO criterio para avisar antes de viajar y para
// no depender del servidor en la UI. Si se cambia uno, cambiar
// ambos: 8 a 72 caracteres (pgcrypto/bcrypt trunca en 72 bytes).
// ============================================================

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

// Devuelve el mensaje de error o '' si la clave es válida.
export function validarPasswordNueva(password) {
  const clave = typeof password === 'string' ? password : ''
  if (!clave) return 'La contraseña no puede estar vacía'
  if (clave.length < PASSWORD_MIN) return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`
  if (clave.length > PASSWORD_MAX) return `La contraseña no puede superar ${PASSWORD_MAX} caracteres`
  return ''
}

// Validación completa del formulario (clave + confirmación).
export function validarCambioPassword(password, confirmacion) {
  const error = validarPasswordNueva(password)
  if (error) return error
  if (password !== confirmacion) return 'Las contraseñas no coinciden'
  return ''
}

// === Formulario de usuario (alta / edición) ===
// El username es la clave: en el alta es obligatorio y en la
// edición NO se envía (no se puede renombrar). Mismo criterio que
// server/usuariosPg.mjs (validarUsername / validarAltaUsuario).

const RE_USERNAME = /^[a-z0-9._-]{3,30}$/
const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// '' si el username es válido (se normaliza a minúsculas).
export function validarUsername(username) {
  const u = typeof username === 'string' ? username.trim().toLowerCase() : ''
  if (!u) return 'El usuario no puede estar vacío'
  if (!RE_USERNAME.test(u)) {
    return 'El usuario debe tener de 3 a 30 caracteres (letras, números, punto, guion o guion bajo)'
  }
  return ''
}

// '' si el correo está vacío (opcional) o bien formado.
export function validarCorreo(correo) {
  const c = typeof correo === 'string' ? correo.trim() : ''
  if (!c) return ''
  if (!RE_CORREO.test(c)) return 'El correo no tiene un formato válido'
  return ''
}

// Valida el formulario completo. `esAlta` exige username y
// contraseña inicial. Devuelve '' o el primer error.
export function validarUsuarioForm(datos, { esAlta = false } = {}) {
  const d = datos || {}
  if (esAlta) {
    const errUser = validarUsername(d.username)
    if (errUser) return errUser
    const errPass = validarPasswordNueva(d.password)
    if (errPass) return errPass
  }
  const errCorreo = validarCorreo(d.correo)
  if (errCorreo) return errCorreo
  if (!String(d.rol || '').trim()) return 'Debe indicar un rol'
  return ''
}
