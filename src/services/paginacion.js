// ============================================================
// DualLedger - Paginación de tablas (servicio puro)
// ============================================================
// Sin Vue, sin DOM: funciones que la vista usa como computed.
// Diseño:
//   · `filasDePagina` devuelve solo la ventana de la página pedida.
//   · `paginaSegura` recorta cualquier página fuera de rango (tras
//     borrar o filtrar, la página actual puede dejar de existir).
//   · `rangoPaginas` arma los botones numerados con puntos suspensivos:
//     [1, '…', 4, 5, 6, '…', 20] — siempre incluye la primera y la
//     última, y `ventana` páginas alrededor de la actual.
// ============================================================

// Filas por página ofrecidas en el selector de la vista.
export const OPCIONES_PAGINA = [25, 50, 100]

// Respaldo cuando llega un porPagina inválido (0, NaN, negativo).
export const POR_PAGINA_DEFECTO = 25

// Normaliza porPagina: entero >= 1 o el respaldo.
function normalizarPorPagina(porPagina) {
  const n = Math.floor(Number(porPagina))
  return Number.isFinite(n) && n >= 1 ? n : POR_PAGINA_DEFECTO
}

// Total de páginas (mínimo 1, aunque no haya filas).
export function totalPaginas(total, porPagina) {
  const t = Math.max(0, Math.floor(Number(total) || 0))
  return Math.max(1, Math.ceil(t / normalizarPorPagina(porPagina)))
}

// Recorta `pagina` al rango válido 1..paginas.
export function paginaSegura(pagina, paginas) {
  const p = Math.floor(Number(pagina) || 1)
  const t = Math.max(1, Math.floor(Number(paginas) || 1))
  return Math.min(Math.max(p, 1), t)
}

// Ventana de filas de una página (siempre devuelve un array).
export function filasDePagina(filas, pagina, porPagina) {
  const lista = Array.isArray(filas) ? filas : []
  const n = normalizarPorPagina(porPagina)
  const p = paginaSegura(pagina, totalPaginas(lista.length, n))
  const desde = (p - 1) * n
  return lista.slice(desde, desde + n)
}

// "Mostrando X–Y de Z" para la barra de paginación.
export function rangoMostrado(total, pagina, porPagina) {
  const t = Math.max(0, Math.floor(Number(total) || 0))
  if (!t) return { desde: 0, hasta: 0, total: 0 }
  const n = normalizarPorPagina(porPagina)
  const p = paginaSegura(pagina, totalPaginas(t, n))
  const desde = (p - 1) * n + 1
  return { desde, hasta: Math.min(t, desde + n - 1), total: t }
}

// Botones numerados: números y '…' donde se salta una página.
// Con `ventana` páginas visibles a cada lado de la actual.
export function rangoPaginas(pagina, paginas, ventana = 1) {
  const total = Math.max(1, Math.floor(Number(paginas) || 1))
  const p = paginaSegura(pagina, total)
  // Pocas páginas: se muestran todas (sin puntos).
  if (total <= 2 * ventana + 5) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const centrales = []
  for (let i = p - ventana; i <= p + ventana; i++) {
    if (i >= 2 && i <= total - 1) centrales.push(i)
  }
  const bloques = [[1], centrales, [total]].filter((b) => b.length)
  const salida = []
  let previo = 0
  for (const bloque of bloques) {
    if (previo && bloque[0] - previo > 1) {
      // Un solo hueco: se pinta la página que falta en vez de '…'.
      salida.push(bloque[0] - previo === 2 ? bloque[0] - 1 : '…')
    }
    salida.push(...bloque)
    previo = bloque[bloque.length - 1]
  }
  return salida
}
