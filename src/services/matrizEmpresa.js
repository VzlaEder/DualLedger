// ============================================================
// DualLedger - Herencia de configuración desde la empresa matriz
// ============================================================
// La matriz es una empresa "modelo": al crear una empresa hija se
// pueden generar sus datos predeterminados copiando la configuración
// de la matriz, y el Administrador puede volver a aplicarla cuando
// la matriz cambie.
//
// Solo se copia lo CONFIGURABLE:
//   cuentas (plan de cuentas), conceptosIslr, conceptosNomina,
//   reglasCuentas y parametros.
// NUNCA datos operativos (documentos, proveedores, artículos,
// empleados, nóminas, retenciones, cola de sincronización...).
//
// La configuración de parámetros conserva la IDENTIDAD de la empresa
// destino (razón social, RIF, dirección...): eso no se hereda.
// ============================================================

import { abrirDbEmpresa } from '../stores/maestrosDb.js'
import { matrizDeEmpresa } from '../utils/empresa.js'

// Stores que hereda una hija de su matriz.
// Incluye el catálogo contable completo (plan de cuentas y los
// artículos derivados de él) y la configuración fiscal: una hija
// debe quedar lista para facturar sin recapturar nada.
export const STORES_CONFIGURABLES = [
  'cuentas',
  'articulos',
  'conceptosIslr',
  'conceptosNomina',
  'reglasCuentas',
  'parametros'
]

export function esStoreConfigurable(nombre) {
  return STORES_CONFIGURABLES.includes(nombre)
}

// REGLA: una empresa solo hereda de la matriz desde la que se creó
// (matrizId). Las empresas creadas sin la opción "Matriz" no se
// actualizan al publicar la matriz.
export function puedeHeredarDeMatriz(empresaDestino, matrizId) {
  if (!empresaDestino || !matrizId) return false
  return empresaDestino.matrizId === matrizId
}

// Parámetros: se hereda todo MENOS la identidad de la empresa
// (razón social, RIF, dirección...), que es propia de cada una.
// `destino` y `matriz` son filas { clave, valor }.
export function fusionarParametros(destino, matriz) {
  const filaDestino = (destino || []).find((p) => p.clave === 'configuracion')
  const empresaPropia = filaDestino && filaDestino.valor ? filaDestino.valor.empresa : undefined

  const mapa = new Map()
  for (const p of destino || []) mapa.set(p.clave, p)
  for (const p of matriz || []) {
    if (!p || !p.clave) continue
    if (p.clave === 'configuracion') {
      const valor = { ...(p.valor || {}) }
      // La identidad de la hija manda sobre la de la matriz.
      if (empresaPropia) valor.empresa = empresaPropia
      mapa.set('configuracion', { clave: 'configuracion', valor })
    } else {
      mapa.set(p.clave, p)
    }
  }
  return [...mapa.values()]
}

// Copia la configuración de la matriz a la empresa destino.
// Devuelve { ok, copiadas: { store: n }, omitidas: [stores] }.
export async function copiarConfiguracionDeMatriz(matrizId, destinoId) {
  if (!matrizId || !destinoId) return { ok: false, error: 'Faltan empresa matriz o destino' }
  if (matrizId === destinoId) return { ok: false, error: 'Una empresa no puede heredar de sí misma' }

  // Solo hereda la empresa creada desde esa matriz. Se valida ANTES
  // de abrir las bases (una empresa ajena no se toca ni un byte).
  const matrizDelDestino = matrizDeEmpresa(destinoId)
  if (!matrizDelDestino || matrizDelDestino.id !== matrizId) {
    return { ok: false, error: 'La empresa destino no fue creada desde esa matriz' }
  }

  const origen = await abrirDbEmpresa(matrizId)
  const destino = await abrirDbEmpresa(destinoId)
  const copiadas = {}
  const omitidas = []
  try {
    for (const store of origen.objectStoreNames) {
      if (!destino.objectStoreNames.contains(store) || !esStoreConfigurable(store)) {
        omitidas.push(store)
        continue
      }

      if (store === 'parametros') {
        // Fusión: no se borra lo propio del destino.
        const filasMatriz = await origen.getAll(store)
        const filasDestino = await destino.getAll(store)
        const fusionadas = fusionarParametros(filasDestino, filasMatriz)
        const tx = destino.transaction(store, 'readwrite')
        for (const f of fusionadas) tx.store.put(f)
        await tx.done
        copiadas[store] = fusionadas.length
        continue
      }

      // El resto se reemplaza completo: la hija queda igual que la matriz.
      const filas = await origen.getAll(store)
      const tx = destino.transaction(store, 'readwrite')
      await tx.store.clear()
      for (const f of filas) tx.store.put(f)
      await tx.done
      copiadas[store] = filas.length
    }
  } finally {
    origen.close()
    destino.close()
  }
  return { ok: true, copiadas, omitidas }
}
