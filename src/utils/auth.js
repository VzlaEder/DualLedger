import { reactive } from 'vue'
import { postJson } from './api.js'
import { guardarSesion, leerSesion, limpiarSesion } from './session.js'
import { puede, puedeModulo } from './roles.js'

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
    descripcion: 'Acceso total a la aplicación: dashboard, compras, ventas, configuración de usuarios y roles, y creación/edición/eliminación de empresas.',
    modulos: ['Dashboard', 'Compras', 'Ventas', 'Configuración', 'Empresas'],
    estado: 'Activo'
  },
  {
    id: 'consultor',
    nombre: 'Consultor',
    descripcion: 'Acceso a dashboard, compras y ventas. Puede ver y seleccionar empresas, pero no crearlas ni eliminarlas. Sin acceso al módulo de configuración.',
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
  // Reglas centralizadas en roles.js (puro y testeable):
  //  - empresa_crear/editar/eliminar -> solo Administrador
  //  - empresa_ver/seleccionar -> ambos roles
  return puede(u.rol, accion)
}

// Comprobación por módulo y acción (matriz módulo × acción que
// descarga el front desde GET /roles). Es la que usan el menú,
// el router y los botones de cada pantalla:
//   canModulo('compras', 'eliminar')
export function canModulo(modulo, accion) {
  if (!state.currentUser) return false
  return puedeModulo(modulo, accion, state.currentUser.rol)
}

export { state }
