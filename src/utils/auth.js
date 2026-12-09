import { reactive } from 'vue'
import { postJson } from './api.js'
import { guardarSesion, leerSesion, limpiarSesion } from './session.js'

// ============================================================
// DualLedger - Sesión de usuario
// ============================================================
// Antes el login era 100% client-side con contraseñas en el
// bundle (hallazgo crítico del análisis). Ahora:
//  - las credenciales se validan en el SERVIDOR (POST /auth/login),
//  - el servidor devuelve un JWT firmado que se guarda en la
//    sesión (session.js) y viaja en cada petición (api.js),
//  - ninguna contraseña vive en el frontend.
// ============================================================

export const ROLES = [
  {
    id: 'administrador',
    nombre: 'Administrador',
    descripcion: 'Acceso total a la aplicación: dashboard, compras, ventas y configuración de usuarios y roles.',
    modulos: ['Dashboard', 'Compras', 'Ventas', 'Configuración'],
    estado: 'Activo'
  },
  {
    id: 'consultor',
    nombre: 'Consultor',
    descripcion: 'Acceso a dashboard, compras y ventas. Sin acceso al módulo de configuración.',
    modulos: ['Dashboard', 'Compras', 'Ventas'],
    estado: 'Activo'
  }
]

// Perfiles de referencia para la vista de Usuarios (demo de solo
// lectura). NO son credenciales: las contraseñas se guardan en el
// servidor (server/usuarios.json, con hash bcrypt).
export const USERS = [
  {
    username: 'admin',
    nombre: 'Administrador Principal',
    correo: 'admin@dualledger.local',
    rol: 'Administrador',
    activo: true
  },
  {
    username: 'consultor',
    nombre: 'Consultor de Prueba',
    correo: 'consultor@dualledger.local',
    rol: 'Consultor',
    activo: true
  }
]

const sesionInicial = leerSesion()

const state = reactive({
  currentUser: sesionInicial ? sesionInicial.user : null
})

// Login server-side: valida contra la API y guarda el JWT.
// Devuelve { ok, user } o { ok: false, error }.
export async function login(username, password) {
  try {
    const res = await postJson('/auth/login', { username, password })
    guardarSesion({ token: res.token, user: res.user, expiraEn: res.expiraEn })
    state.currentUser = res.user
    return { ok: true, user: res.user }
  } catch (e) {
    return { ok: false, error: (e && e.message) || 'No se pudo iniciar sesión' }
  }
}

export function logout() {
  limpiarSesion()
  state.currentUser = null
}

export function isAuthenticated() {
  return !!state.currentUser
}

export function hasRole(rol) {
  return state.currentUser && state.currentUser.rol === rol
}

export function can(accion) {
  const u = state.currentUser
  if (!u) return false
  // Acciones que requieren administrador
  if (['sync', 'delete', 'import', 'export', 'admin'].includes(accion)) {
    return u.rol === 'Administrador'
  }
  // Acciones permitidas para ambos roles
  if (['read', 'create', 'update', 'view'].includes(accion)) {
    return true
  }
  return false
}

export { state }
