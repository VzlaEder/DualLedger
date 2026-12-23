// ============================================================
// DualLedger - Empresas contra el servidor
// ============================================================
// La lista de empresas vive en el servidor (tabla `empresas` de la
// API). El front mantiene una copia en localStorage para arrancar
// sin conexión, pero el servidor es la fuente de verdad:
//
//   - al iniciar sesión: sincronizarEmpresas() descarga la lista y
//     re-sube las empresas creadas offline;
//   - cada alta/edición/baja/matriz se empuja en segundo plano
//     (si falla, se reintenta en la próxima sincronización).
// ============================================================

import { getJson, postJson, putJson, deleteJson } from '../utils/api.js'
import { listarEmpresas, aplicarEmpresasDesdeServidor } from '../utils/empresa.js'
import { publicarCambio } from './tiempoReal.js'

// Datos que viajan al servidor (sin el id de la matriz se conserva).
function aPayload(e) {
  return {
    id: e.id,
    nombre: e.nombre,
    rif: e.rif,
    ejercicioDesde: e.ejercicioDesde,
    ejercicioHasta: e.ejercicioHasta,
    matrizId: e.matrizId || null,
    logo: e.logo,
    firma: e.firma,
    sello: e.sello
  }
}

async function traerEmpresas() {
  const res = await getJson('/empresas')
  const lista = (res && res.empresas) || []
  recordarEnServidor(lista.map((e) => e.id))
  return lista
}

// === ¿Qué empresas están en el servidor? ===
// Se recuerda la última lista conocida del servidor para poder avisar en
// la UI de las que solo existen en este equipo (pendientes de subir).
const CLAVE_SERVIDOR = 'dualledger.empresasServidor.v1'

function recordarEnServidor(ids) {
  try {
    localStorage.setItem(CLAVE_SERVIDOR, JSON.stringify([...new Set(ids.filter(Boolean))]))
  } catch {
    /* sin espacio: solo es informativo */
  }
}

export function empresasEnServidor() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_SERVIDOR) || '[]')
    return Array.isArray(lista) ? lista : []
  } catch {
    return []
  }
}

// Descarga la lista del servidor y devuelve cuántas quedaron.
// Las empresas que solo existen en este navegador se re-suben.
export async function sincronizarEmpresas() {
  let delServidor
  try {
    delServidor = await traerEmpresas()
  } catch {
    return { ok: false, error: 'Sin conexión con la API' }
  }
  const ids = new Set(delServidor.map((e) => e.id))
  const locales = listarEmpresas()
  let subidas = 0
  for (const e of locales) {
    if (ids.has(e.id)) continue
    if (await subirEmpresa(e)) subidas++
  }
  if (subidas) {
    try {
      delServidor = await traerEmpresas()
    } catch {
      /* se queda con la última lista buena */
    }
  }
  const r = aplicarEmpresasDesdeServidor(delServidor)
  return { ...r, subidas }
}

// Empuja una empresa nueva (alta). Si ya existe, el back hace upsert.
export async function subirEmpresa(e) {
  if (!e) return false
  try {
    await postJson('/empresas', aPayload(e))
    recordarEnServidor([...empresasEnServidor(), e.id])
    publicarCambio('empresas')
    return true
  } catch (err) {
    console.warn('[empresasApi] no se pudo subir la empresa:', err.message)
    // Visible para el usuario: la empresa queda en local y se
    // reintenta al iniciar sesión (nunca se pierde por un fallo de red).
    try {
      const { showToast } = await import('../utils/dialog.js')
      const motivo = (err && err.message) ? `: ${err.message}` : '.'
      showToast(`No se pudo guardar la empresa "${e.nombre}" en el servidor${motivo} Se reintentará.`, { type: 'warning' })
    } catch { /* sin UI (tests) */ }
    return false
  }
}

// Empuja una edición (nombre, RIF, ejercicio, imágenes).
export async function actualizarEnServidor(e) {
  if (!e) return false
  try {
    await putJson(`/empresas/${encodeURIComponent(e.id)}`, aPayload(e))
    publicarCambio('empresas')
    return true
  } catch (err) {
    console.warn('[empresasApi] no se pudo actualizar la empresa:', err.message)
    return false
  }
}

export async function eliminarDelServidor(id) {
  if (!id) return false
  try {
    await deleteJson(`/empresas/${encodeURIComponent(id)}`)
    recordarEnServidor(empresasEnServidor().filter((x) => x !== id))
    publicarCambio('empresas')
    return true
  } catch (err) {
    console.warn('[empresasApi] no se pudo eliminar la empresa:', err.message)
    return false
  }
}

export async function marcarMatrizEnServidor(id, esMatriz) {
  if (!id) return false
  try {
    await postJson(`/empresas/${encodeURIComponent(id)}/matriz`, { esMatriz: !!esMatriz })
    publicarCambio('empresas')
    return true
  } catch (err) {
    console.warn('[empresasApi] no se pudo cambiar la matriz:', err.message)
    return false
  }
}
