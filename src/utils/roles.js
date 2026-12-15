// ============================================================
// DualLedger - Reglas de permisos por rol (módulo puro)
// ============================================================
// Separado de auth.js para poder probarlo sin Vue ni storage.
// Regla de empresas (requisito del cliente):
//   - Administrador: crea, edita y elimina empresas.
//   - Consultor: solo las ve y las selecciona (nunca crea ni
//     elimina).
// ============================================================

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

// puede(rol, accion) -> boolean
// Rol esperado: 'Administrador' | 'Consultor' (cualquier otra
// cosa se trata como sin permisos).
export function puede(rol, accion) {
  if (!rol) return false
  if (ACCIONES_ADMIN.includes(accion)) return rol === 'Administrador'
  if (ACCIONES_PUBLICAS.includes(accion)) return true
  return false
}

// Acciones disponibles (para la vista de Roles / diagnóstico).
export function accionesDisponibles() {
  return [...ACCIONES_ADMIN, ...ACCIONES_PUBLICAS]
}
