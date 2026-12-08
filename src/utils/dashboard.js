// Métricas del Dashboard calculadas desde datos reales del Libro.
// Se mantienen puras para poder probarlas sin Vue ni IndexedDB.

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

export const TIPOS_DONUT = [
  { id: 'factura', label: 'Facturas' },
  { id: 'nota_credito', label: 'Notas de crédito' },
  { id: 'nota_debito', label: 'Notas de débito' },
  { id: 'reporte_z', label: 'Reportes Z' },
  { id: 'otro', label: 'Otros' }
]

export function mesDe(fecha) {
  const s = String(fecha || '')
  const ddmmyyyy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/)
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}`
  const iso = s.match(/^(\d{4})-(\d{2})/)
  return iso ? `${iso[1]}-${iso[2]}` : ''
}

export function ultimosMeses(ahora = new Date(), n = 6) {
  const meses = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1)
    meses.push({
      clave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: MESES[d.getMonth()]
    })
  }
  return meses
}

// Devuelve las series de las gráficas para los últimos 6 meses.
// Los documentos fuera de ese rango cuentan para el donut, pero
// no alteran las barras ni la línea.
export function construirGraficos(documentos = [], ahora = new Date()) {
  const meses = ultimosMeses(ahora)
  const indice = new Map(meses.map((m, i) => [m.clave, i]))
  const compras = new Array(meses.length).fill(0)
  const retenciones = new Array(meses.length).fill(0)
  const totales = new Array(meses.length).fill(0)
  const tipos = new Map()

  for (const doc of documentos || []) {
    if (!doc) continue
    const i = indice.get(mesDe(doc.fecha))
    if (i != null) {
      compras[i] += 1
      retenciones[i] += Number(doc.retIVA) || 0
      totales[i] += Number(doc.totalComprasIVA) || 0
    }
    const tipo = doc.tipoDocumento || 'factura'
    tipos.set(tipo, (tipos.get(tipo) || 0) + 1)
  }

  const redondear = (n) => Math.round(n * 100) / 100
  return {
    barMonths: meses.map((m) => m.label),
    barCompras: compras,
    barRetenciones: retenciones.map(redondear),
    lineMonths: meses.map((m) => m.label),
    lineValues: totales.map(redondear),
    donutData: TIPOS_DONUT
      .filter((t) => tipos.get(t.id))
      .map((t) => ({ label: t.label, count: tipos.get(t.id) }))
  }
}

// KPIs: usa /resumen cuando la API lo devuelve; si no, deriva
// los mismos valores de los documentos disponibles en local.
export function kpisDeResumen(resumen, documentos = [], fmt = String) {
  const r = resumen || {}
  const docs = documentos || []
  const num = (v) => Number(v) || 0
  const suma = (campo) => docs.reduce((acc, d) => acc + (Number(d[campo]) || 0), 0)

  const total = r.totalComprasIVA != null ? num(r.totalComprasIVA) : suma('totalComprasIVA')
  const credito = r.creditoFiscalNac != null || r.creditoFiscalImp != null
    ? num(r.creditoFiscalNac) + num(r.creditoFiscalImp)
    : suma('creditoFiscalNac') + suma('creditoFiscalImp')
  const cantidad = r.documentos != null ? num(r.documentos) : docs.length
  const proveedores = r.proveedores != null
    ? num(r.proveedores)
    : new Set(docs.map((d) => d && d.rif).filter(Boolean)).size

  return [
    { label: 'Documentos del libro', value: String(cantidad), icon: '🛒' },
    { label: 'Crédito fiscal', value: fmt(credito), icon: '📈' },
    { label: 'Monto procesado', value: fmt(total), icon: '💰' },
    { label: 'Proveedores', value: String(proveedores), icon: '🏢' }
  ]
}
