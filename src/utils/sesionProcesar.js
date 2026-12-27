// ============================================================
// DualLedger - Sesión de procesamiento
// ============================================================
// Los registros escaneados viven en el componente ProcesarPanel.
// Si el usuario navega (botón "atrás", menú, recarga) se perdían.
// Aquí se serializan a sessionStorage (por pestaña) para restaurarlos
// al volver. Las miniaturas son object URLs: no sobreviven y se omiten.
// ============================================================

export const CLAVE_SESION_PROCESAR = 'dualledger:procesarSesion'

export function serializarSesion(records) {
  const lista = (Array.isArray(records) ? records : []).map((r) => {
    if (!r || typeof r !== 'object') return r
    const resto = { ...r }
    delete resto.miniatura // object URL: no sobrevive a la serialización
    return resto
  })
  return JSON.stringify(lista)
}

export function deserializarSesion(raw) {
  try {
    const lista = JSON.parse(raw)
    if (!Array.isArray(lista)) return []
    return lista.filter((r) => r && typeof r === 'object' && r.uid)
  } catch {
    return [] // dato corrupto: se empieza de cero
  }
}
