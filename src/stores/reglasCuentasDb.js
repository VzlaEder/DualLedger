// ============================================================
// DualLedger - Store de las reglas del motor (§8)
// ============================================================
// IndexedDB (store `reglasCuentas`, creado en maestrosDb con
// DB_VERSION 6) + encolado del sync hacia
// POST /reglas-cuentas/sync (tipo `reglas_cuentas`).
//
// Regla offline-first igual que el resto de maestros: guardar
// local → encolar → la cola reenvía cuando vuelve el servidor.
// ============================================================

import { getDB, agregarPendiente } from './maestrosDb.js'
import { idRegla, mismaCondicion } from '../services/motorReglas.js'

const COLECCION = 'reglasCuentas'

// IndexedDB rechaza los proxies de Vue (DataCloneError): se
// copian las claves planas antes del `put`.
function aPlano(regla) {
  return {
    id: regla.id,
    ambito: regla.ambito,
    origen: regla.origen || 'aprendida',
    prioridad: Number(regla.prioridad) || 0,
    condicion: { ...(regla.condicion || {}) },
    cuentaCodigo: regla.cuentaCodigo || '',
    peso: Number(regla.peso) || 1,
    ultimaCuenta: regla.ultimaCuenta || null,
    activa: regla.activa !== false,
    actualizadaEn: regla.actualizadaEn || new Date().toISOString()
  }
}

export async function getReglas() {
  const db = await getDB()
  return db.getAll(COLECCION)
}

export async function getRegla(id) {
  const db = await getDB()
  return db.get(COLECCION, id) || null
}

export async function saveReglas(reglas) {
  const db = await getDB()
  const tx = db.transaction(COLECCION, 'readwrite')
  for (const r of reglas || []) tx.store.put(aPlano(r))
  await tx.done
}

/**
 * Guarda UNA regla (aprendida o descartada) y la encola para
 * sincronizar con el servidor.
 */
export async function guardarRegla(regla) {
  const plana = aPlano(regla)
  const db = await getDB()
  await db.put(COLECCION, plana)
  await agregarPendiente('reglas_cuentas', { reglas: [plana] }, { motivo: 'motor_reglas' })
  return plana
}

/**
 * Siembra en bloque el fallback de arranque
 * (`reglasDesdeHistorial`) con UN solo pendiente de sync.
 */
export async function sembrarReglas(reglas) {
  const planas = (reglas || []).map(aPlano)
  if (!planas.length) return []
  await saveReglas(planas)
  await agregarPendiente('reglas_cuentas', { reglas: planas }, { motivo: 'motor_reglas_historial' })
  return planas
}

/**
 * ¿Hay ya una regla para esa condición? (Para no re-sembrar el
 * histórico en cada arranque.)
 */
export async function hayReglas() {
  const db = await getDB()
  return (await db.count(COLECCION)) > 0
}

/** Busca la regla equivalente a la que devuelve el motor. */
export async function buscarRegla({ ambito, condicion } = {}) {
  const todas = await getReglas()
  return todas.find((r) => r.ambito === ambito && mismaCondicion(r.condicion, condicion)) || null
}

/** Id canónico para una condición (misma fórmula que el back). */
export { idRegla }
