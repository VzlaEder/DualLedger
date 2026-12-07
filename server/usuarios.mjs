// ============================================================
// DualLedger API - Almacenamiento de usuarios
// ============================================================
// Usuarios en un archivo JSON con contraseñas hasheadas con
// bcrypt (nunca texto plano). El archivo se crea en el primer
// arranque con las cuentas por defecto y está en .gitignore.
//
// Ventaja sobre una tabla PostgreSQL: el login funciona aunque
// la base de datos esté caída (consistente con el modo
// degradado del resto de la API). Migrar a una tabla `usuarios`
// después es puntual: cambiar leerUsuarios/buscarUsuario.
// ============================================================

import { readFileSync, writeFileSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { hashPassword } from './auth.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

export const RUTA_USUARIOS = process.env.USUARIOS_FILE || join(__dirname, 'usuarios.json')

export function leerUsuarios(ruta = RUTA_USUARIOS) {
  if (!existsSync(ruta)) return []
  try {
    const datos = JSON.parse(readFileSync(ruta, 'utf8'))
    return Array.isArray(datos) ? datos : []
  } catch (e) {
    return []
  }
}

export function guardarUsuarios(usuarios, ruta = RUTA_USUARIOS) {
  writeFileSync(ruta, JSON.stringify(usuarios, null, 2), 'utf8')
}

// Usuario activo por nombre (case-insensitive), con passwordHash
// (uso interno del login; la respuesta nunca lo incluye).
export function buscarUsuario(username, ruta = RUTA_USUARIOS) {
  const nombre = String(username || '')
    .trim()
    .toLowerCase()
  return (
    leerUsuarios(ruta).find(
      (u) => String(u.username || '').toLowerCase() === nombre && u.activo !== false
    ) || null
  )
}

// Crea el archivo con las cuentas por defecto si no existe.
// DUALLEDGER_ADMIN_PASSWORD define la contraseña inicial del admin
// (por defecto 'admin123', solo para desarrollo).
export async function asegurarUsuarios(
  opciones = {}
) {
  const ruta = opciones.ruta || RUTA_USUARIOS
  if (existsSync(ruta)) return { creado: false, ruta }
  const passwordAdmin =
    opciones.passwordAdmin || process.env.DUALLEDGER_ADMIN_PASSWORD || 'admin123'
  const creadoEn = new Date().toISOString()
  const usuarios = [
    {
      username: 'admin',
      passwordHash: await hashPassword(passwordAdmin),
      nombre: 'Administrador Principal',
      correo: 'admin@dualledger.local',
      rol: 'Administrador',
      activo: true,
      creadoEn
    },
    {
      username: 'consultor',
      passwordHash: await hashPassword('consultor123'),
      nombre: 'Consultor de Prueba',
      correo: 'consultor@dualledger.local',
      rol: 'Consultor',
      activo: true,
      creadoEn
    }
  ]
  guardarUsuarios(usuarios, ruta)
  return { creado: true, ruta }
}
