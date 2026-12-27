// ============================================================
// DualLedger - Reglas de permisos por rol (módulo puro)
// ============================================================
// Separado de auth.js para poder probarlo sin Vue ni storage.
// Regla de empresas (requisito del cliente):
//   - Administrador: crea, edita y elimina empresas.
//   - Consultor: solo las ve y las selecciona (nunca crea ni
//     elimina).
//
// Desde el CRUD de Roles la fuente de verdad es la matriz
// módulo × acción que vive en el servidor (tabla `roles`). El
// front la descarga con GET /roles y la registra aquí con
// registrarPermisos(); mientras no llegue (o si la API no
// responde) se usan las reglas fijas de abajo, que son exactamente
// el comportamiento de antes del CRUD.
// ============================================================

import { tienePermiso } from './permisos.js'

// Acciones reservadas al Administrador.
const ACCIONES_ADMIN = [
  'sync', 'delete', 'import', 'export', 'admin',
  'empresa_crear', 'empresa_editar', 'empresa_eliminar'
]

// Acciones permitidas a cualquier usuario autenticado.
const ACCIONES_PUBLICAS = [
  'read', 'create', 'update', 'view',
  'empresa_ver', 'empresa_seleccionar'
]

// Rol que conserva SIEMPRE todos los permisos (es de sistema).
export const ROL_ADMIN = 'Administrador'

// Módulos con acceso "operativo" por defecto (lo que tenía el
// Consultor antes del CRUD: ver, crear y editar; sin eliminar,
// sin exportar y sin Configuración).
const MODULOS_OPERATIVOS = ['dashboard', 'compras', 'ventas', 'contabilidad', 'nomina', 'empresas']

// === Permisos del rol de la sesión ===
// Los carga services/rolesApi.js. `null` = aún no cargados.
let permisosActuales = null
let rolActual = ''

// Acciones antiguas (globales) -> (módulo, acción) de la matriz.
const MAPA_LEGACY = {
  empresa_crear: ['empresas', 'crear'],
  empresa_editar: ['empresas', 'editar'],
  empresa_eliminar: ['empresas', 'eliminar'],
  empresa_ver: ['empresas', 'ver']
}

// Lo llama el front al iniciar sesión y al cargar la app.
// `permisos` = matriz del rol (o null si aún no se conoce).
export function registrarPermisos(permisos, rol) {
  const r = typeof rol === 'string' ? rol.trim() : ''
  // Sin rol no hay matriz: se queda en el respaldo fijo, que
  // también exige un rol antes de conceder nada.
  rolActual = r
  permisosActuales = r && permisos && typeof permisos === 'object' ? permisos : null
}

// ¿Ya se registraron los permisos del rol actual?
export function permisosRegistrados() {
  return permisosActuales
}

// Reglas fijas de antes del CRUD (también el respaldo si la API
// no responde): se calculan solo con el rol.
function puedeFijo(rol, accion) {
  if (!rol) return false
  if (ACCIONES_ADMIN.includes(accion)) return rol === ROL_ADMIN
  if (ACCIONES_PUBLICAS.includes(accion)) return true
  return false
}

// Regla fija por módulo (respaldo sin matriz): el Administrador
// puede todo; el resto ve lo operativo y no toca Configuración.
function puedeModuloFijo(modulo, accion, rol) {
  if (!rol) return false
  if (rol === ROL_ADMIN) return true
  if (modulo === 'config') return false
  if (!MODULOS_OPERATIVOS.includes(modulo)) return false
  return ['ver', 'crear', 'editar'].includes(accion)
}

// puede(rol, accion) -> boolean
// Rol esperado: 'Administrador' | 'Consultor' (cualquier otra
// cosa se trata como sin permisos). Con los permisos de la sesión
// registrados, las acciones de empresa se resuelven con la matriz;
// las acciones globales antiguas (sync, import, admin…) solo las
// conserva el Administrador.
export function puede(rol, accion) {
  if (!rol) return false
  if (permisosActuales) {
    // Seleccionar empresa nunca se bloquea: sin empresa activa la
    // app entra en bucle de redirección.
    if (accion === 'empresa_seleccionar') return true
    const destino = MAPA_LEGACY[accion]
    if (destino) return tienePermiso(permisosActuales, destino[0], destino[1])
    return rol === ROL_ADMIN
  }
  return puedeFijo(rol, accion)
}

// puedeModulo(modulo, accion, rol?) -> boolean
// Es la comprobación principal de la app: menú, rutas y botones.
// Con la matriz registrada (rol de la sesión) responde con ella; si
// no, aplica las reglas fijas con `rol` (o con el de la sesión).
export function puedeModulo(modulo, accion, rol) {
  const r = rol !== undefined && rol !== null ? String(rol).trim() : rolActual
  if (permisosActuales && r === rolActual) return tienePermiso(permisosActuales, modulo, accion)
  return puedeModuloFijo(modulo, accion, r)
}

// Acciones disponibles (para la vista de Roles / diagnóstico).
export function accionesDisponibles() {
  return [...ACCIONES_ADMIN, ...ACCIONES_PUBLICAS]
}
