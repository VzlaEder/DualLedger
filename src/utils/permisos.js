// ============================================================
// DualLedger - Permisos (matriz módulo × acción) - módulo puro
// ============================================================
// Cada rol tiene una matriz:
//
//   permisos = { "<modulo>": ["ver","crear","editar","eliminar","exportar"] }
//
// Los módulos son las secciones del menú (más `empresas`, que
// gobierna la gestión de empresas desde el selector). Esta lista
// debe mantenerse sincronizada con MODULOS/ACCIONES de
// server/rolesPg.mjs de la API (el back además devuelve las dos
// listas en GET /roles para poder verificarlo en runtime).
//
// Es un módulo SIN Vue ni fetch para poder probarlo con node:test.
// ============================================================

export const MODULOS = [
  'dashboard',
  'compras',
  'ventas',
  'contabilidad',
  'nomina',
  'config',
  'empresas'
]

// Etiquetas para la matriz de la vista de Roles.
export const MODULOS_INFO = [
  { id: 'dashboard', nombre: 'Dashboard', icono: '📊' },
  { id: 'compras', nombre: 'Compras', icono: '🛒' },
  { id: 'ventas', nombre: 'Ventas', icono: '💰' },
  { id: 'contabilidad', nombre: 'Contabilidad', icono: '📚' },
  { id: 'nomina', nombre: 'Nómina', icono: '💻' },
  { id: 'config', nombre: 'Configuración', icono: '⚙️' },
  { id: 'empresas', nombre: 'Empresas', icono: '🏢' }
]

export const ACCIONES = ['ver', 'crear', 'editar', 'eliminar', 'exportar']

export const ACCIONES_INFO = [
  { id: 'ver', nombre: 'Ver' },
  { id: 'crear', nombre: 'Crear' },
  { id: 'editar', nombre: 'Editar' },
  { id: 'eliminar', nombre: 'Eliminar' },
  { id: 'exportar', nombre: 'Exportar' }
]

// El nombre es la clave de la tabla `roles` y de usuarios.rol.
const RE_NOMBRE = /^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9 _.-]{2,40}$/

// ¿La matriz permite `accion` en `modulo`? Nunca lanza.
export function tienePermiso(permisos, modulo, accion) {
  if (!permisos || typeof permisos !== 'object') return false
  const lista = permisos[modulo]
  return Array.isArray(lista) && lista.includes(accion)
}

// Limpia la matriz: claves fuera de la lista y acciones
// desconocidas se descartan, las acciones se deduplican y quedan
// en el orden de ACCIONES. No lanza nunca.
export function normalizarPermisos(permisos) {
  const salida = {}
  if (!permisos || typeof permisos !== 'object' || Array.isArray(permisos)) return salida
  for (const modulo of MODULOS) {
    const crudas = permisos[modulo]
    if (!Array.isArray(crudas)) continue
    const validas = ACCIONES.filter((a) => crudas.includes(a))
    if (validas.length) salida[modulo] = validas
  }
  return salida
}

// '' si el nombre de rol es válido.
export function validarNombreRol(nombre) {
  const n = typeof nombre === 'string' ? nombre.trim() : ''
  if (!n) return 'El nombre del rol no puede estar vacío'
  if (!RE_NOMBRE.test(n)) {
    return 'El nombre del rol debe tener de 2 a 40 caracteres (letras, números, espacios, punto, guion o guion bajo)'
  }
  return ''
}

// '' si la matriz es utilizable (no valida módulos vacíos: un rol
// sin permisos es legítimo).
export function validarPermisos(permisos) {
  if (!permisos || typeof permisos !== 'object' || Array.isArray(permisos)) {
    return 'Los permisos deben ser un objeto { modulo: [acciones] }'
  }
  for (const [modulo, acciones] of Object.entries(permisos)) {
    if (!MODULOS.includes(modulo)) return `Módulo desconocido: "${modulo}"`
    if (!Array.isArray(acciones)) return `Los permisos de "${modulo}" deben ser una lista de acciones`
    for (const a of acciones) {
      if (!ACCIONES.includes(a)) return `Acción desconocida "${a}" en el módulo "${modulo}"`
    }
  }
  return ''
}

// Resumen legible de una matriz: ["Compras: ver, editar", ...].
export function resumenPermisos(permisos) {
  const p = normalizarPermisos(permisos)
  const info = new Map(MODULOS_INFO.map((m) => [m.id, m.nombre]))
  const acc = new Map(ACCIONES_INFO.map((a) => [a.id, a.nombre]))
  return Object.entries(p).map(
    ([modulo, acciones]) =>
      `${info.get(modulo) || modulo}: ${acciones.map((a) => acc.get(a) || a).join(', ')}`
  )
}

// ¿Tiene el módulo completo? (para el chip "7/7" de la vista).
export function modulosCompletos(permisos) {
  const p = normalizarPermisos(permisos)
  return MODULOS.filter((m) => ACCIONES.every((a) => (p[m] || []).includes(a))).length
}
