import { saveConceptos, getConceptos } from '../stores/maestrosDb.js'
import {
  CONCEPTOS_ISLR_SEED,
  MAPA_CONCEPTOS_LEGACY,
  codigoSeniatDe,
  resolverConcepto
} from './conceptosSeniat.js'

// ============================================================
// Maestro de conceptos de retención ISLR (carga local)
// ============================================================
// El catálogo puro (7 códigos SENIAT del §14.2 + resolución
// tolerante de claves viejas) vive en `conceptosSeniat.js` para
// que los cálculos no arrastren IndexedDB. Aquí solo está la
// carga offline-first (DEC-4) con la migración local.
// ============================================================

export { CONCEPTOS_ISLR_SEED, MAPA_CONCEPTOS_LEGACY, codigoSeniatDe, resolverConcepto }

// Compara solo los campos que el usuario puede tocar; lo demás
// se rellena desde la semilla sin "cambiar" la fila.
function filaMigrada(actual, semilla) {
  return {
    ...actual,
    codigoSeniat: codigoSeniatDe(actual) || (semilla && semilla.codigoSeniat) || '',
    persona: actual.persona || (semilla && semilla.persona) || null,
    notas: actual.notas == null ? ((semilla && semilla.notas) || '') : actual.notas
  }
}

function esLegacy(actual) {
  return !String(actual.codigoSeniat || '').trim() &&
    !CONCEPTOS_ISLR_SEED.some((s) => s.codigo === actual.codigo)
}

/**
 * Carga los conceptos. Si el dispositivo está vacío, siembra el
 * catálogo SENIAT. Si tiene datos viejos (códigos internos):
 *   · se les rellena `codigoSeniat` (para el XML del portal),
 *   · se agregan los 7 códigos oficiales que falten,
 *   · y las filas del usuario NO se borran (así siguen
 *     resolviendo los proveedores/documentos ya guardados).
 */
export async function cargarConceptos() {
  const locales = await getConceptos()
  if (!locales || !locales.length) {
    await saveConceptos(CONCEPTOS_ISLR_SEED)
    return CONCEPTOS_ISLR_SEED.map((c) => ({ ...c }))
  }

  let cambio = false
  const resultado = locales.map((fila) => {
    const semilla = CONCEPTOS_ISLR_SEED.find((s) => s.codigo === fila.codigo)
    if (!esLegacy(fila)) return fila
    cambio = true
    return filaMigrada(fila, semilla)
  })

  // Agregar los códigos oficiales que falten.
  for (const semilla of CONCEPTOS_ISLR_SEED) {
    const existe = resultado.some(
      (c) => c.codigo === semilla.codigo || c.codigoSeniat === semilla.codigoSeniat
    )
    if (!existe) {
      resultado.push({ ...semilla })
      cambio = true
    }
  }

  if (cambio) await saveConceptos(resultado)
  return resultado
}
