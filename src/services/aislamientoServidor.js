// ============================================================
// DualLedger - Relleno desde la API con aislamiento por empresa
// ============================================================
// Las vistas cargan primero en local (offline-first) y, si la base
// de la empresa está vacía, bajan el maestro desde la API. Ese
// fallback es el punto donde los datos de una empresa podían
// filtrarse en otra:
//
//  1) Si la API ya devuelve `empresa_id` (back con multiempresa),
//     nos quedamos SOLO con los registros de la empresa activa.
//  2) Si la API todavía no lo devuelve (back actual), solo se
//     rellena cuando NINGUNA otra empresa tiene datos locales: es
//     la primera carga de una instalación de una sola empresa. En
//     cuanto hay datos de otra empresa, una empresa nueva empieza
//     vacía en lugar de "heredar" los registros ajenos.
//
// El header `X-Empresa-Id` (utils/api.js) viaja en todas las
// peticiones para que el back pueda aplicar el filtro 1.
// ============================================================

import { getJson } from '../utils/api.js'
import { empresaActiva } from '../utils/empresa.js'
import { hayDatosEnOtraEmpresa } from '../stores/maestrosDb.js'

// ¿La respuesta de la API distingue empresa? Devuelve las filas
// que pertenecen a la empresa activa cuando hay etiqueta.
// `conEmpresa` = la API ya está preparada (multiempresa).
export function filtrarPorEmpresa(registros, empresaId) {
  const lista = Array.isArray(registros) ? registros : []
  const etiquetadas = lista.filter(
    (r) => r && r.empresa_id !== undefined && r.empresa_id !== null && r.empresa_id !== ''
  )
  if (!etiquetadas.length) {
    return { conEmpresa: false, filas: lista }
  }
  return {
    conEmpresa: true,
    filas: lista.filter((r) => r && r.empresa_id === empresaId)
  }
}

// Descarga un maestro desde la API y lo devuelve listo para guardar
// en la empresa activa. Nunca mezcla empresas:
//  - API con multiempresa -> solo los de esta empresa,
//  - API sin multiempresa -> solo si ninguna otra empresa ya tiene datos.
// Devuelve [] cuando no hay nada seguro que importar.
export async function cargarListaDesdeApi({ path, clave, guardar, aviso }) {
  let crudos
  try {
    const res = await getJson(path)
    crudos = (res && res[clave]) || []
  } catch {
    return []
  }
  if (!Array.isArray(crudos) || !crudos.length) return []

  const empresaId = (empresaActiva() || {}).id || null
  const { conEmpresa, filas } = filtrarPorEmpresa(crudos, empresaId)

  let aGuardar
  if (conEmpresa) {
    aGuardar = filas
  } else {
    // API sin contexto de empresa: no contaminar si ya hay datos
    // de otra empresa en esta instalación.
    if (await hayDatosEnOtraEmpresa()) return []
    aGuardar = crudos.map((r) => ({ ...(r || {}), empresa_id: empresaId }))
  }
  if (!aGuardar.length) return []

  if (guardar) {
    try {
      await guardar(aGuardar)
    } catch {
      // El aviso lo decide el llamador (texto propio de su módulo).
      if (aviso) aviso()
      // Se devuelven igual: los datos están en pantalla aunque
      // falle la copia local.
    }
  }
  return aGuardar
}
