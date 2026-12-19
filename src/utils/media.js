// ============================================================
// DualLedger - Límites de medios (puro y testeable)
// ============================================================
// El preprocesado OCR escala la imagen ×3 y trabaja con varios
// canvas del mismo tamaño: una foto grande (4000×3000 -> 12000×9000)
// pediría ~400 MB por copia y puede tumbar la pestaña. Igual pasa al
// renderizar TODAS las páginas de un PDF de golpe. Estos cálculos
// viven aquí para poder probarlos sin DOM.

// Presupuesto de píxeles para una copia del canvas de OCR (~64 MB).
export const MAX_PIXELES_OCR = 16 * 1000 * 1000

// Escala de trabajo: la deseada (3), reducida si la imagen supera el
// presupuesto. Nunca menos de 1 (no se reduce la imagen original).
export function escalaParaDimensiones(ancho, alto, maxPixeles = MAX_PIXELES_OCR, escalaDeseada = 3) {
  const px = (Number(ancho) || 0) * (Number(alto) || 0)
  if (px <= 0) return escalaDeseada
  const maxima = Math.sqrt(maxPixeles / px)
  return Math.max(1, Math.min(escalaDeseada, maxima))
}

// Máximo de páginas que se renderizan de un PDF a la vez.
export const MAX_PAGINAS_PDF = 100

// Valida y devuelve la cantidad de páginas a procesar. Lanza un error
// claro si el PDF excede el máximo (mejor un aviso que tumbar la app).
export function paginasAProcesar(numPages, max = MAX_PAGINAS_PDF) {
  const n = Math.max(0, Math.trunc(Number(numPages) || 0))
  if (n > max) {
    throw new Error(`El PDF tiene ${n} páginas (máximo ${max}). Divídelo en partes más pequeñas.`)
  }
  return n
}
