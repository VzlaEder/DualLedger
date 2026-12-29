// === Tipo de transacción del Libro de Compras (columna del SENIAT) ===
// Regla del cliente (28-dic-2026): al ser una compra tiene que salir
// SOLO "01 - Reg"; otro valor solo cuando se trata de una nota de
// débito o de crédito. Los códigos son los del libro real del cliente
// (01 -Reg en facturas, 03 -Ajus en notas); "02 - Affect" queda
// disponible para las notas.
export const TIPOS_TRANSACCION = [
  { value: '01 -Reg', label: '01 - Reg' },
  { value: '02 - Affect', label: '02 - Affect' },
  { value: '03 -Ajus', label: '03 - Ajus' }
]

export function esTipoNota(tipo) {
  return tipo === 'nota_credito' || tipo === 'nota_debito'
}

export function tipoTransaccionPorDefecto(tipo) {
  return esTipoNota(tipo) ? '03 -Ajus' : '01 -Reg'
}

export function esTipoTransaccionValido(valor) {
  const v = String(valor || '').trim()
  return TIPOS_TRANSACCION.some((t) => t.value === v)
}

// Valor a mostrar y a guardar:
//   - factura / exportación / cualquier compra -> SIEMPRE "01 -Reg",
//     aunque el OCR u otro origen haya traído cualquier cosa
//     (p. ej. "CONTADO" o "Crédito", como pasaba con la lectura);
//   - nota de crédito o de débito             -> el valor elegido si es
//     un código válido y si no el suyo ("03 -Ajus").
export function tipoTransaccionDel(record = {}) {
  const tipo = record.tipoDocumento || 'factura'
  if (esTipoNota(tipo)) {
    return esTipoTransaccionValido(record.tipoTransaccion)
      ? String(record.tipoTransaccion).trim()
      : tipoTransaccionPorDefecto(tipo)
  }
  return '01 -Reg'
}

// Al cargar un documento del OCR/lectura: si es una nota, el "01 -Reg"
// que viene por defecto no sirve (es el valor genérico de las facturas)
// y se cambia por el código de la nota. Un código ya elegido a mano se
// respeta.
export function normalizarTipoTransaccionInicial(record = {}) {
  if (!esTipoNota(record.tipoDocumento)) return record.tipoTransaccion || '01 -Reg'
  const actual = String(record.tipoTransaccion || '').trim()
  if (actual && actual !== '01 -Reg' && esTipoTransaccionValido(actual)) return actual
  return tipoTransaccionPorDefecto(record.tipoDocumento)
}
