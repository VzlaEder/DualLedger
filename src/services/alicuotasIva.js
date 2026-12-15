// ============================================================
// DualLedger - Maestro de alícuotas IVA con vigencia (H-1)
// ============================================================
// Servicio puro (catálogo + cálculo) + carga offline desde el
// store `parametros` (clave `alicuotas_iva`, DEC-4).
//
// H-1b (§14.5, decidido 2026-12-12): se modelan las TRES
// alícuotas del catálogo con vigencia fechativa, dejando la C
// (31%) INACTIVA hasta que el contador confirme su uso: en los
// 4 libros reales ninguna línea usa 8% ni 31%, solo 16%.
//
//   A = 16%  desde 14/03/2009   vigente
//   B =  8%  desde 14/03/2009   vigente
//   C = 31%  desde 05/08/2025   INACTIVA
//
// Una alícuota se ofrece solo si `activa` Y `desde <= fecha`
// (y `fecha < hasta` cuando `hasta` exista).
// ============================================================

import { getParametro, setParametro } from '../stores/maestrosDb.js'

export const CLAVE_ALICUOTAS = 'alicuotas_iva'

// Catálogo semilla (idéntico a la migración 0010).
export const ALICUOTAS_SEED = [
  { tipo: 'A', valor: 16, desde: '2009-03-14', hasta: null, activa: true },
  { tipo: 'B', valor: 8, desde: '2009-03-14', hasta: null, activa: true },
  // Sin confirmar con el contador (H-1b): se modela pero NO se ofrece.
  { tipo: 'C', valor: 31, desde: '2025-08-05', hasta: null, activa: false }
]

function aTexto(v) {
  return String(v == null ? '' : v).trim()
}

// `0` y `16` conviven con el campo numérico de la línea; las
// opciones de la ficha de artículo son texto ('16%').
export function etiquetaIva(valor) {
  const n = Number(valor)
  if (!Number.isFinite(n)) return ''
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`
}

/**
 * ¿Está vigente la alícuota en `fecha` (ISO 'AAAA-MM-DD')?
 * Sin fecha se toma hoy. `desde`/`hasta` son inclusivo /
 * exclusivo respectivamente (NULL = abierto).
 */
export function vigenteEn(alicuota, fecha = '') {
  if (!alicuota) return false
  const dia = aTexto(fecha) || new Date().toISOString().slice(0, 10)
  const desde = aTexto(alicuota.desde)
  const hasta = aTexto(alicuota.hasta)
  if (desde && dia < desde) return false
  if (hasta && dia >= hasta) return false
  return true
}

/**
 * Alícuotas que la UI debe ofrecer en una fecha: activas y
 * dentro de su vigencia, ordenadas por valor ascendente.
 */
export function alicuotasVigentes(lista = ALICUOTAS_SEED, fecha = '') {
  return (lista || [])
    .filter((a) => a && a.activa !== false && vigenteEn(a, fecha))
    .sort((x, y) => Number(x.valor) - Number(y.valor))
}

/** Valores numéricos para el select de la línea de compra. */
export function valoresIva(lista = ALICUOTAS_SEED, fecha = '') {
  return [0, ...alicuotasVigentes(lista, fecha).map((a) => Number(a.valor))]
}

/**
 * Opciones de texto para la ficha de artículo
 * ('No aplica', 'Exento', '8%', '16%', …) en una fecha.
 */
export function opcionesIvaTexto(lista = ALICUOTAS_SEED, fecha = '') {
  return ['No aplica', 'Exento', ...alicuotasVigentes(lista, fecha).map((a) => etiquetaIva(a.valor))]
}

/** Alícuota vigente por valor (16 → fila A) o null. */
export function alicuotaPorValor(lista, valor, fecha = '') {
  const n = Number(valor)
  return alicuotasVigentes(lista, fecha).find((a) => Number(a.valor) === n) || null
}

// ------------------------------------------------------------
// Carga offline (DEC-4)
// ------------------------------------------------------------

/**
 * Carga el maestro. Si el dispositivo está vacío siembra el
 * catálogo; si ya hay filas se respetan (el contador pudo haber
 * activado la C o cambiar una fecha).
 */
export async function cargarAlicuotas() {
  let guardado
  try {
    guardado = await getParametro(CLAVE_ALICUOTAS)
  } catch {
    guardado = null
  }
  if (Array.isArray(guardado) && guardado.length) return guardado
  await guardarAlicuotas(ALICUOTAS_SEED)
  return ALICUOTAS_SEED.map((a) => ({ ...a }))
}

export async function guardarAlicuotas(lista) {
  const planas = (lista || []).map((a) => ({
    tipo: aTexto(a.tipo),
    valor: Number(a.valor) || 0,
    desde: aTexto(a.desde) || null,
    hasta: aTexto(a.hasta) || null,
    activa: a.activa !== false
  }))
  await setParametro(CLAVE_ALICUOTAS, planas)
  return planas
}
