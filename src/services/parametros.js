import { getParametro, setParametro } from '../stores/maestrosDb.js'

// Parámetros globales del módulo de compras.
// La empresa por defecto es GRUPO HIERROCA, C.A. / J500821484 y
// alimenta el encabezado del Excel (excelTemplate.js:headerRows),
// el comprobante de retenciones y la vista de Maestros: aquí se
// edita una sola vez y se propaga a todos.
export const PARAMETROS_DEFECTO = {
  empresa: {
    razonSocial: 'GRUPO HIERROCA, C.A.',
    rif: 'J500821484',
    direccion: 'Av 2 San Juan, entre calle 4 y 3 local nro s/n sector frente al teatro municipal Municipio Carache Edo Trujillo',
    telefono: '',
    actividadEconomica: ''
  },
  unidadTributaria: 0,
  tasaIVA: 16,
  tasaIGTF: 3
}

function merge(defaults, guardado) {
  const merged = { ...defaults }
  for (const key of Object.keys(merged)) {
    const val = guardado ? guardado[key] : undefined
    if (val === undefined) continue
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      merged[key] = { ...(merged[key] && typeof merged[key] === 'object' ? merged[key] : {}), ...val }
    } else {
      merged[key] = val
    }
  }
  return merged
}

export function mergeConDefecto(guardado) {
  return merge(PARAMETROS_DEFECTO, guardado)
}

export async function cargarParametros() {
  const guardado = await getParametro('configuracion')
  return guardado ? mergeConDefecto(guardado) : mergeConDefecto({})
}

export async function guardarParametros(parametros) {
  await setParametro('configuracion', parametros)
  return parametros
}

export function parametrosAArray(parametros) {
  return [{ clave: 'configuracion', valor: { ...parametros } }]
}