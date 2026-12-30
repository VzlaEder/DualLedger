// ============================================================
// DualLedger - Ciclo de vida del asiento contable
// ============================================================
// El asiento es una entidad persistente: se crea al registrar el
// documento y de él se derivan el Libro Diario y los libros de
// Compras/Ventas (services/contabilizar.js son las reglas puras;
// aquí está la orquestación con IndexedDB).
//
// Cadena de una sola fuente de verdad:
//
//   factura ──► asiento ──┬──► Libro Diario   (libroDiario())
//                         ├──► Libro Compras  (libroPorAmbito 'compras')
//                         └──► Libro Ventas   (libroPorAmbito 'ventas')
//
// Como todo se proyecta desde los asientos, el diario y los libros no
// pueden divergir entre sí ni del asiento que los originó.
// ============================================================

import {
  generarAsientosPeriodo,
  libroDiario,
  libroPorAmbito,
  ambitoDeAsiento
} from './contabilizar.js'
import {
  getAsiento,
  getAsientos,
  getAsientosPorOrigen,
  guardarAsientos,
  setEstadoAsiento,
  borrarAsiento,
  borrarAsientosPorOrigen
} from '../stores/maestrosDb.js'

/**
 * Genera los asientos de los documentos/nóminas dados y los persiste.
 *
 * - Un documento ya guardado con asiento se SOBRESCRIBE (mismo uid),
 *   conservando su estado 'contabilizado'/'anulado' si lo tenía.
 * - Un asiento EDITADO a mano no se toca: queda tal como lo dejó el
 *   usuario (va marcado con `modificado` y esto lo respeta).
 * - Un documento nuevo añade su asiento.
 * - Si al corregir una factura desaparece una retención, su asiento
 *   se elimina: no quedan filas huérfanas en el Libro Diario.
 * - Se devuelve la lista completa de asientos del período ya con
 *   estado aplicado, lista para pintar.
 *
 * @param {Array} documentos
 * @param {Array} nominas
 * @param {object} opciones cuentas del plan
 */
export async function generarYGuardarAsientos(documentos, nominas, opciones = {}) {
  const { asientos, errores } = generarAsientosPeriodo(documentos, nominas, opciones)

  // Los asientos que el usuario editó a mano quedan como están: ya
  // no se regeneran desde el documento (él lo confirmó al editarlos).
  const editados = new Set()
  for (const a of asientos) {
    try {
      const previo = await getAsiento(a.uid)
      if (previo && previo.modificado) editados.add(a.uid)
    } catch { /* sin IndexedDB no hay nada que preservar */ }
  }
  await guardarAsientos(asientos.filter((a) => !editados.has(a.uid)))

  // Limpieza de huérfanos por origen: lo que existía para un documento
  // y ya no se genera (p. ej. se quitó la retención) se borra.
  const nuevos = new Set(asientos.map((a) => a.uid))
  const origenes = new Set([
    ...(documentos || []).map((d) => d && d.uid).filter(Boolean),
    ...(nominas || []).map((n) => n && n.uid).filter(Boolean)
  ])
  for (const uidOrigen of origenes) {
    try {
      const previos = await getAsientosPorOrigen(uidOrigen)
      for (const p of previos) {
        if (!nuevos.has(p.uid)) await borrarAsiento(p.uid)
      }
    } catch { /* sin IndexedDB no hay nada que limpiar */ }
  }

  return { asientos, errores }
}

/**
 * Asientos persistidos, ordenados por fecha. Es la fuente que leen
 * Contabilizar, el Libro Diario y los libros por apartado.
 */
export async function listarAsientosPersistidos() {
  const lista = await getAsientos()
  return lista.sort((a, b) =>
    String(a.fecha || '').localeCompare(String(b.fecha || '')) ||
    String(a.uid || '').localeCompare(String(b.uid || ''))
  )
}

/**
 * Regenera y guarda los asientos de los documentos dados, y devuelve
 * el conjunto completo persistido ya con su estado, más los errores de
 * generación. Flujo habitual al entrar a Contabilizar y al abrir el
 * Libro Diario.
 *
 * @returns {Promise<{asientos: Array, errores: Array}>}
 */
export async function sincronizarAsientos(documentos, nominas, opciones = {}) {
  const { errores } = await generarYGuardarAsientos(documentos, nominas, opciones)
  const asientos = await listarAsientosPersistidos()
  return { asientos, errores }
}

/** Marca un asiento como contabilizado (persiste en asientos + estados). */
export async function contabilizarAsiento(uid) {
  return setEstadoAsiento(uid, 'contabilizado')
}

/** Anula un asiento (persiste; no borra: el historial se conserva). */
export async function anularAsiento(uid) {
  return setEstadoAsiento(uid, 'anulado')
}

/** Elimina los asientos derivados de un documento borrado. */
export async function eliminarAsientosDeDocumento(uidDocumento) {
  return borrarAsientosPorOrigen(uidDocumento)
}

/** Libro Diario (vista sobre los asientos). */
export function obtenerLibroDiario(asientos, filtros = {}) {
  return libroDiario(asientos, filtros)
}

/** Libro de Compras o de Ventas (vista sobre los asientos). */
export function obtenerLibro(asientos, ambito = 'compras') {
  return libroPorAmbito(asientos, ambito)
}

export { ambitoDeAsiento }
