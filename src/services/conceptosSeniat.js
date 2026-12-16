// ============================================================
// DualLedger - Catálogo de conceptos ISLR (§14.2) — PURO
// ============================================================
// Sin IndexedDB ni API: lo usan el maestro, las vistas y los
// cálculos. La carga con migración local vive en
// `services/conceptosIslr.js`.
//
// §14.2: catálogo definitivo de los 7 códigos REALES del SENIAT
// (cruzado XML ↔ libro de retenciones). El portal no acepta los
// códigos internos tipo 'HON-PRO', por eso `codigoSeniat`
// (3 dígitos) es el que viaja en el XML; `codigo` sigue siendo
// la clave del maestro.
//
// La retención se calcula: (base × % / 100) − (sustraendo × UT).
// ============================================================

// Los 7 códigos oficiales. `persona` dice a quién se le retiene:
// natural (V-/E-) o jurídica (J-).
export const CONCEPTOS_ISLR_SEED = [
  { codigo: '001', codigoSeniat: '001', nombre: 'Sueldos y Salarios', porcentaje: 0, sustraendoUt: 0, baseMinimaUt: 0, persona: 'natural', activo: true, notas: 'ISLR salarial: tarifa y sustraendo propios' },
  { codigo: '002', codigoSeniat: '002', nombre: 'Honorarios Profesionales no mercantiles PNR', porcentaje: 3, sustraendoUt: 0, baseMinimaUt: 0, persona: 'natural', activo: true, notas: '' },
  { codigo: '004', codigoSeniat: '004', nombre: 'Actividades Profesionales no mercantiles PJD', porcentaje: 5, sustraendoUt: 0, baseMinimaUt: 0, persona: 'juridica', activo: true, notas: '' },
  { codigo: '053', codigoSeniat: '053', nombre: 'Pago a empresas contratistas PNR', porcentaje: 1, sustraendoUt: 0, baseMinimaUt: 0, persona: 'natural', activo: true, notas: '' },
  { codigo: '055', codigoSeniat: '055', nombre: 'Pago a empresas contratistas PJD', porcentaje: 2, sustraendoUt: 0, baseMinimaUt: 0, persona: 'juridica', activo: true, notas: '' },
  { codigo: '063', codigoSeniat: '063', nombre: 'Canon de Arrendamiento de bienes inmuebles en el país PJD', porcentaje: 5, sustraendoUt: 0, baseMinimaUt: 0, persona: 'juridica', activo: true, notas: '' },
  { codigo: '072', codigoSeniat: '072', nombre: 'Transporte, fletes y gastos de transportación PJD', porcentaje: 3, sustraendoUt: 0, baseMinimaUt: 0, persona: 'juridica', activo: true, notas: '' }
]

// ------------------------------------------------------------
// Migración de los códigos internos que ya están guardados
// ------------------------------------------------------------
// Solo se mapea lo que el catálogo §14.2 permite afirmar; el
// resto se queda como estaba (sin adivinar códigos oficiales).
export const MAPA_CONCEPTOS_LEGACY = {
  'HON-PRO': '002', // Honorarios profesionales → 002
  'ARR-ACT': '063'  // Arrendamiento de inmuebles → 063
}

/**
 * Código SENIAT de un concepto. Si `codigoSeniat` ya está
 * (catálogo nuevo o fila migrada) se usa ese; si no, se intenta
 * el mapa legacy; si tampoco, '' (se conserva el código tal
 * cual, igual que antes de la migración).
 */
export function codigoSeniatDe(concepto) {
  if (!concepto) return ''
  const propio = String(concepto.codigoSeniat || '').trim()
  if (propio) return propio
  const codigo = String(concepto.codigo || '').trim()
  // La clave ya es la oficial (catálogo nuevo).
  if (/^\d{3}$/.test(codigo)) return codigo
  return MAPA_CONCEPTOS_LEGACY[codigo] || ''
}

/**
 * Búsqueda tolerante: primero el código exacto, después el
 * equivalente SENIAT (para documentos/proveedores guardados con
 * claves internas) y por último por `codigoSeniat`.
 */
export function resolverConcepto(codigo, conceptos = []) {
  const cod = String(codigo || '').trim()
  if (!cod) return null
  const lista = conceptos || []
  const directo = lista.find((c) => c.codigo === cod)
  if (directo) return directo

  const seniat = MAPA_CONCEPTOS_LEGACY[cod]
  if (seniat) {
    const equivalente = lista.find((c) => c.codigo === seniat || c.codigoSeniat === seniat)
    if (equivalente) return equivalente
  }
  return lista.find((c) => c.codigoSeniat === cod) || null
}
