// ============================================================
// DualLedger - Roles contra el servidor
// ============================================================
// La matriz de permisos (módulo × acción) vive en la tabla
// `roles` de PostgreSQL. Este módulo:
//   - descarga los roles y registra los permisos del rol de la
//     sesión en utils/roles.js (de ahí los consultan el menú, el
//     router y los botones), y
//   - expone el CRUD de roles (solo para quien tiene permiso
//     config:editar; el back es quien lo exige de verdad).
// ============================================================

import { reactive } from 'vue'
import { getJson, postJson, putJson, deleteJson } from '../utils/api.js'
import { state } from '../utils/auth.js'
import { registrarPermisos, permisosRegistrados } from '../utils/roles.js'
import { normalizarPermisos, MODULOS, ACCIONES } from '../utils/permisos.js'

// Lista compartida: la usan la vista de Roles y el select del
// alta/edición de usuarios.
export const rolesState = reactive({
  roles: [],
  modulos: MODULOS,
  acciones: ACCIONES,
  cargado: false,
  error: ''
})

// Rol por el que ya se intentó cargar (evita un GET por cada
// navegación si la API está caída).
let ultimaCargaRol = null

// Descarga la lista completa de roles.
export async function cargarRoles() {
  try {
    const res = await getJson('/roles')
    rolesState.roles = (res && res.roles) || []
    if (res && Array.isArray(res.modulos) && res.modulos.length) rolesState.modulos = res.modulos
    if (res && Array.isArray(res.acciones) && res.acciones.length) rolesState.acciones = res.acciones
    rolesState.cargado = true
    rolesState.error = ''
  } catch (e) {
    rolesState.error = (e && e.message) || 'Sin conexión con la API'
  }
  return rolesState.roles
}

// Descarga la matriz del rol de la sesión y la registra en
// utils/roles.js. Si la API no responde se queda el respaldo
// fijo (mismo comportamiento que antes del CRUD) y no se reintenta
// en cada navegación.
export async function cargarPermisos({ forzar = false } = {}) {
  const rol = (state.currentUser && state.currentUser.rol) || ''
  if (!rol) {
    registrarPermisos(null, '')
    ultimaCargaRol = null
    return false
  }
  if (!forzar && ultimaCargaRol === rol) return permisosRegistrados() !== null
  ultimaCargaRol = rol

  await cargarRoles()
  if (!rolesState.cargado) {
    // Sin lista no hay matriz: registrarSinPermisos deja el
    // respaldo fijo calculado con el rol.
    registrarPermisos(null, rol)
    return false
  }
  const mio = rolesState.roles.find((r) => r.nombre === rol) || null
  registrarPermisos(mio ? normalizarPermisos(mio.permisos) : null, rol)
  return true
}

// ¿El rol actual tiene este permiso? (atajo cómodo para vistas.)
export function puedeModuloActual(modulo, accion) {
  const p = permisosRegistrados()
  if (!p) return false
  const lista = p[modulo]
  return Array.isArray(lista) && lista.includes(accion)
}

// === CRUD de roles (config:editar) ===

export async function crearRol(datos) {
  return postJson('/roles', datos)
}

export async function editarRol(nombre, datos) {
  return putJson(`/roles/${encodeURIComponent(nombre)}`, datos)
}

export async function eliminarRol(nombre) {
  return deleteJson(`/roles/${encodeURIComponent(nombre)}`)
}
