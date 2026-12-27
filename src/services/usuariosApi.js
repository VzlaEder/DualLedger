// ============================================================
// DualLedger - Usuarios contra el servidor
// ============================================================
// Las cuentas viven en la tabla `usuarios` de PostgreSQL (la API
// las administra con pgcrypto). Solo quien tiene el permiso
// config:editar puede listarlas y modificarlas; el hash de la
// contraseña nunca viaja al front.
// ============================================================

import { getJson, postJson, putJson, deleteJson } from '../utils/api.js'

// Listado de cuentas: [{ username, nombre, correo, rol, activo }].
export async function listarUsuarios() {
  const res = await getJson('/usuarios')
  return (res && res.usuarios) || []
}

// Alta de usuario (username, password inicial, nombre, correo,
// rol y estado).
export async function crearUsuario(datos) {
  return postJson('/usuarios', datos)
}

// Edición de metadatos. El username es la clave y no cambia;
// activo: true reactiva una cuenta dada de baja.
export async function actualizarUsuario(username, cambios) {
  return putJson(`/usuarios/${encodeURIComponent(username)}`, cambios)
}

// Baja lógica: conserva el registro y su histórico.
export async function desactivarUsuario(username) {
  return deleteJson(`/usuarios/${encodeURIComponent(username)}`)
}

// Cambia la contraseña de una cuenta (8-72 caracteres).
export async function cambiarPasswordUsuario(username, password) {
  return putJson(`/usuarios/${encodeURIComponent(username)}/password`, { password })
}
