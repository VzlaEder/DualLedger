import * as XLSX_NS from 'xlsx-js-style'

// Interop con el CJS de SheetJS: en navegador (Vite) y en Node (tests)
// el objeto real queda en `default`; con fallback al namespace.
const XLSX = XLSX_NS.default || XLSX_NS

// El .xls original guarda ciertos caracteres con codepage dañado (¢ = ó).
const REEMPLAZOS_ENC = { '¢': 'ó' }

export function normalizarNombre(input) {
  let s = String(input == null ? '' : input)
  for (const [de, a] of Object.entries(REEMPLAZOS_ENC)) {
    s = s.split(de).join(a)
  }
  return s.replace(/\s+/g, ' ').trim()
}

export function parseCodigoCuenta(raw) {
  const c = String(raw == null ? '' : raw).trim()
  if (!c) return null
  // Ej: "1. ACTIVO", "6.1.1.01. GASTOS DEL PERSONAL", "1.1.1.01.001 Cajas Y Bancos"
  const m = c.match(/^(\d[\d.]*)[.\s]+(.+)$/)
  if (!m) return null
  const codigo = m[1].replace(/\.+$/, '')
  return { codigo, nivel: codigo.split('.').length, nombre: normalizarNombre(m[2]) }
}

export function parsePlanDeCuentasBuf(buf) {
  const wb = XLSX.read(buf, { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })

  const crudas = []
  for (const row of rows) {
    const celda = String(row[0] == null ? '' : row[0]).trim()
    if (!celda) continue
    if (/^cuenta\s+contable/i.test(celda)) continue
    const parsed = parseCodigoCuenta(celda)
    if (!parsed) continue
    crudas.push({
      codigo: parsed.codigo,
      nombre: parsed.nombre,
      nivel: parsed.nivel,
      saldoInicial: Number(row[1]) || 0,
      debe: Number(row[2]) || 0,
      haber: Number(row[3]) || 0,
      saldoFinal: Number(row[4]) || 0
    })
  }

  // Resolución de jerarquía: cada cuenta cuelga de la última vista de nivel n-1.
  const ultimoPorNivel = new Map()
  for (const a of crudas) {
    const padre = a.nivel > 1 ? ultimoPorNivel.get(a.nivel - 1) : null
    for (const k of [...ultimoPorNivel.keys()]) {
      if (k >= a.nivel) ultimoPorNivel.delete(k)
    }
    ultimoPorNivel.set(a.nivel, a)
    a.codigoPadre = padre ? padre.codigo : ''
    a.grupo = a.codigo.split('.')[0]
  }

  // Grupo (raíz de nivel 1) y hoja (cuenta sin hijos)
  const raices = new Map()
  for (const c of crudas) {
    if (c.nivel === 1) raices.set(c.codigo, c.nombre)
  }
  const grupos = new Set()
  for (const c of crudas) {
    grupos.add(c.grupo)
    c.grupoNombre = raices.get(c.grupo) || ''
  }
  const codigosPadre = new Set(crudas.filter(c => c.codigoPadre).map(c => c.codigoPadre))
  for (const c of crudas) {
    c.esMovimiento = !codigosPadre.has(c.codigo)
  }

  const porNivel = {}
  for (const c of crudas) porNivel[c.nivel] = (porNivel[c.nivel] || 0) + 1

  const resumen = {
    total: crudas.length,
    porNivel,
    grupos: grupos.size,
    hojas: crudas.filter(c => c.esMovimiento).length
  }

  return { cuentas: crudas, resumen }
}

// ============================================================
// Correcciones del Plan de Cuentas — §7 de DISENO-PLAN-CUENTAS.md
// ============================================================
//
// Tier 1 — texto: erratas y tildes faltantes. Se aplica SIEMPRE.
// Tier 2 — reubicaciones estructurales: las 9 aprobadas por el
//          contador el 2026-12-12. Se pueden desactivar con
//          `corregirPlan(cuentas, { aplicarTier2: false })` para
//          obtener el plan tal cual viene en el `.xls`.
//
// `corregirPlan` es PURA: no muta la entrada y devuelve una lista
// nueva en orden de recorrido en profundidad (raíz → descendientes),
// con `nivel`, `codigoPadre`, `grupo`, `grupoNombre`, `esMovimiento`,
// `orden`, `naturaleza` y `activa` resueltos.

// --- Tier 1a: sustituciones por palabra completa -------------------------
// Se aplican con límites de palabra (\b) para no tocar subcadenas:
// "GRESOS" NO se toca por aquí (ver TIER1_POR_CODIGO) porque es
// subcadena de "EGRESOS".
const TIER1_PALABRAS = {
  // Erratas
  Utencilios: 'Utensilios',
  Adionales: 'Adicionales',
  Indennizaciones: 'Indemnizaciones',
  // Tildes faltantes
  Administracion: 'Administración',
  Articulos: 'Artículos',
  Basicas: 'Básicas',
  Credito: 'Crédito',
  Debito: 'Débito',
  Declaracion: 'Declaración',
  Depreciacion: 'Depreciación',
  Dias: 'Días',
  Economica: 'Económica',
  Importacion: 'Importación',
  Instalacion: 'Instalación',
  Logistica: 'Logística',
  Nacionalizacion: 'Nacionalización',
  Publicos: 'Públicos',
  Tecnica: 'Técnica',
  Transformacion: 'Transformación',
  Vehiculo: 'Vehículo',
  Vehiculos: 'Vehículos'
}

// --- Tier 1b: correcciones que dependen del código -----------------------
// Se aplican DESPUÉS de TIER1_PALABRAS (ganan ellas).
const TIER1_POR_CODIGO = {
  // Fila 178: errata ("GRESOS" es subcadena de "EGRESOS", no se arregla
  // por palabra) y el nombre debe coincidir con su padre 7.1.1.
  '7.1.1.01': 'EGRESOS EXTRAORDINARIOS',
  // Fila 29: el proyecto usa la sigla SENIAT, no "I.s.l.r".
  '1.2.1.01.007': 'ISLR Declaración Estimada De Rentas'
}

// --- Tier 2a: reubicaciones (código origen → código destino) ------------
// Colisión resuelta con el sufijo libre más bajo: `1.1.1.01.007` y
// `1.2.1.01.007` apuntaban ambos a `.007`, así que el segundo entra
// como `.010`.
const TIER2_MOVER = {
  // T2-1 — solo `001 Cajas Y Bancos` es efectivo real: .002–.009 salen
  '1.1.1.01.002': '1.1.2.01.002',
  '1.1.1.01.003': '1.1.2.01.003',
  '1.1.1.01.004': '1.1.2.01.004',
  '1.1.1.01.005': '1.1.2.01.005',
  '1.1.1.01.006': '1.1.2.01.006',
  '1.1.1.01.007': '1.1.2.01.007',
  '1.1.1.01.008': '1.1.2.01.008',
  '1.1.1.01.009': '1.1.2.01.009',
  // T2-2 — anticipo tributario, no Propiedad Planta y Equipo
  '1.2.1.01.007': '1.1.2.01.010',
  // T2-4 — proveedores es pasivo corriente (corrige la razón corriente)
  '2.2.1.01.001': '2.1.1.01.013',
  // T2-5 — NIC 1 prohíbe comisiones bancarias en extraordinarios
  '7.1.1.01.001': '6.1.1.12.001',
  // T2-6 — intereses y recargos son gasto financiero
  '6.1.1.09.004': '6.1.1.12.004',
  // T2-7 — publicidad / transporte / logística son gasto de venta
  '6.1.1.05.008': '6.2.1.01.008',
  '6.1.1.05.009': '6.2.1.01.009',
  '6.1.1.05.010': '6.2.1.01.010',
  // T2-8 — cierra el hueco 3.1.1.01.003 → .005
  '3.1.1.01.005': '3.1.1.01.004'
}

// --- Tier 2b: cabeceras nuevas -----------------------------------------
// Repiten el nombre por nivel, igual que ya hacen 5.1 / 5.1.1 / 5.1.1.01.
const TIER2_NUEVAS = [
  { codigo: '1.1.2', nombre: 'OTROS ACTIVOS CORRIENTES' },
  { codigo: '1.1.2.01', nombre: 'OTROS ACTIVOS CORRIENTES' },
  { codigo: '6.1.1.12', nombre: 'GASTOS FINANCIEROS' },
  { codigo: '6.2', nombre: 'GASTOS DE VENTA' },
  { codigo: '6.2.1', nombre: 'GASTOS DE VENTA' },
  { codigo: '6.2.1.01', nombre: 'GASTOS DE VENTA' }
]

// --- Tier 2c: depreciaciones acumuladas = contra-activo (T2-3) ----------
const TIER2_CONTRA_ACTIVO = new Set([
  '1.2.1.01.008',
  '1.2.1.01.009',
  '1.2.1.01.010',
  '1.2.1.01.011',
  '1.2.1.01.012',
  '1.2.1.01.013'
])

// --- Tier 2d: duplicidad patrimonial (T2-9) -----------------------------
// `3.1.1.01.004` (antes `.005 Ganancias Y Perdidas`) duplica el
// concepto de `.003 Resultado Del Ejercicio`: queda inactiva.
const TIER2_INACTIVAS = ['3.1.1.01.004']

// --- Naturaleza de la cuenta (columna `naturaleza` del §3.1) ------------
// A = Activo · P = Pasivo/Patrimonio (saldo acreedor) ·
// E = Egreso (costo o gasto) · R = Ingreso · C = Contra-activo
export function naturalezaPorCodigo(codigo) {
  const c = String(codigo)
  const clase = c.split('.')[0]
  if (clase === '1') return 'A'
  if (clase === '2' || clase === '3') return 'P'
  if (clase === '4') return 'R'
  if (clase === '5' || clase === '6') return 'E'
  if (clase === '7') return c.startsWith('7.2') ? 'R' : 'E'
  return null
}

// --- Utilidades de jerarquía --------------------------------------------

// Padre = código sin su último segmento. Válido para todo el plan:
// verificado 179/179 contra la resolución "último visto del nivel n-1".
export function calcularCodigoPadre(codigo) {
  const partes = String(codigo == null ? '' : codigo).split('.')
  return partes.length > 1 ? partes.slice(0, -1).join('.') : ''
}

// Orden natural entre códigos jerárquicos: compara segmento a segmento
// numéricamente ("1.1.2" < "1.1.10", no "1.1.10" < "1.1.2").
export function compararCodigos(a, b) {
  const A = String(a == null ? '' : a).split('.')
  const B = String(b == null ? '' : b).split('.')
  const n = Math.max(A.length, B.length)
  for (let i = 0; i < n; i++) {
    const x = A[i] ?? ''
    const y = B[i] ?? ''
    if (x === y) continue
    if (x === '' || y === '') return x === '' ? -1 : 1
    const nx = Number(x)
    const ny = Number(y)
    if (Number.isFinite(nx) && Number.isFinite(ny)) return nx - ny
    return x < y ? -1 : 1
  }
  return 0
}

function aplicarTier1Texto(nombre) {
  let s = String(nombre == null ? '' : nombre)
  for (const [de, a] of Object.entries(TIER1_PALABRAS)) {
    s = s.replace(new RegExp(`\\b${de}\\b`, 'g'), a)
  }
  return s.replace(/\s+/g, ' ').trim()
}

/**
 * Aplica las correcciones aprobadas del plan de cuentas.
 *
 * @param {Array} cuentas salida de `parsePlanDeCuentasBuf().cuentas`
 * @param {{ aplicarTier2?: boolean }} [opciones]
 * @returns {{ cuentas: Array, resumen: object, cambios: object }}
 */
export function corregirPlan(cuentas, { aplicarTier2 = true } = {}) {
  const cambios = {
    tier1: [],
    tier2: { movidas: [], nuevas: [], contraActivo: [], inactivas: [] }
  }

  // --- Tier 1: texto (sobre los códigos ORIGINALES) ---
  const lista = (cuentas || []).map((c) => ({ ...c }))
  for (const c of lista) {
    const antes = c.nombre
    const despues =
      TIER1_POR_CODIGO[c.codigo] ?? aplicarTier1Texto(antes)
    if (despues !== antes) {
      c.nombre = despues
      cambios.tier1.push({ codigo: c.codigo, antes, despues })
    }
  }

  if (aplicarTier2) {
    // --- Tier 2a: mover ---
    for (const c of lista) {
      const destino = TIER2_MOVER[c.codigo]
      if (!destino) continue
      cambios.tier2.movidas.push({ desde: c.codigo, hasta: destino })
      c.codigo = destino
    }

    // --- Tier 2c / 2d ---
    for (const c of lista) {
      if (TIER2_CONTRA_ACTIVO.has(c.codigo)) {
        c.naturaleza = 'C'
        cambios.tier2.contraActivo.push(c.codigo)
      }
      if (TIER2_INACTIVAS.includes(c.codigo)) {
        c.activa = false
        cambios.tier2.inactivas.push(c.codigo)
      }
    }
  }

  // --- Tier 2b: cabeceras nuevas, SOLO bajo demanda ---------------
  // Se crea una cabecera únicamente si algún movimiento la necesita
  // como ancestro. Así un plan parcial (o una rama suelta) no arrastra
  // ramas incompletas que después fallen como huérfanas.
  {
    const presentes = new Set(lista.map((c) => c.codigo))
    const plantillas = new Map(TIER2_NUEVAS.map((n) => [n.codigo, n]))
    const asegurarAncestros = (codigo) => {
      const padre = calcularCodigoPadre(codigo)
      if (!padre || presentes.has(padre)) return
      const plantilla = plantillas.get(padre)
      if (!plantilla) return // se denuncia como huérfano más abajo
      presentes.add(padre)
      lista.push({ ...plantilla, saldoInicial: 0, debe: 0, haber: 0, saldoFinal: 0 })
      cambios.tier2.nuevas.push(plantilla.codigo)
      asegurarAncestros(padre)
    }
    // Snapshot: `lista` crece durante la creación en cascada.
    for (const codigo of lista.map((c) => c.codigo)) asegurarAncestros(codigo)
    cambios.tier2.nuevas.sort(compararCodigos)
  }

  // --- Jerarquía recomputada desde el código ---
  for (const c of lista) {
    c.nivel = String(c.codigo).split('.').length
    c.codigoPadre = calcularCodigoPadre(c.codigo)
    c.grupo = String(c.codigo).split('.')[0]
  }
  const raices = new Map()
  for (const c of lista) if (c.nivel === 1) raices.set(c.codigo, c.nombre)
  for (const c of lista) c.grupoNombre = raices.get(c.grupo) || ''

  // --- Detección de duplicados y huérfanos (falla ruidosamente) ---
  const vistos = new Set()
  const duplicados = []
  for (const c of lista) {
    if (vistos.has(c.codigo)) duplicados.push(c.codigo)
    vistos.add(c.codigo)
  }
  if (duplicados.length) {
    throw new Error(`corregirPlan: códigos duplicados → ${duplicados.join(', ')}`)
  }
  const huerfanos = lista
    .filter((c) => c.codigoPadre && !vistos.has(c.codigoPadre))
    .map((c) => `${c.codigo} (padre ${c.codigoPadre} no existe)`)
  if (huerfanos.length) {
    throw new Error(`corregirPlan: cuentas huérfanas → ${huerfanos.join(', ')}`)
  }

  // --- Orden entre hermanos (seeds con el orden de código) ---
  const porPadre = new Map()
  for (const c of lista) {
    const k = c.codigoPadre || ''
    if (!porPadre.has(k)) porPadre.set(k, [])
    porPadre.get(k).push(c)
  }
  for (const grupo of porPadre.values()) {
    grupo.sort((a, b) => compararCodigos(a.codigo, b.codigo))
    grupo.forEach((c, i) => {
      c.orden = i
    })
  }

  // --- esMovimiento / naturaleza / activa ---
  const conHijos = new Set(lista.map((c) => c.codigoPadre).filter(Boolean))
  for (const c of lista) {
    c.esMovimiento = !conHijos.has(c.codigo)
    if (c.naturaleza == null) c.naturaleza = naturalezaPorCodigo(c.codigo)
    if (c.activa == null) c.activa = true
  }

  // --- Salida en recorrido en profundidad (raíz → descendientes) ---
  const salida = []
  const visitar = (padre) => {
    for (const c of porPadre.get(padre) || []) {
      salida.push(c)
      visitar(c.codigo)
    }
  }
  visitar('')

  if (salida.length !== lista.length) {
    const emitidos = new Set(salida.map((c) => c.codigo))
    const fuera = lista.filter((c) => !emitidos.has(c.codigo)).map((c) => c.codigo)
    throw new Error(`corregirPlan: no se pudieron ordenar → ${fuera.join(', ')}`)
  }

  const porNivel = {}
  for (const c of salida) porNivel[c.nivel] = (porNivel[c.nivel] || 0) + 1

  return {
    cuentas: salida,
    resumen: {
      total: salida.length,
      porNivel,
      grupos: salida.filter((c) => c.nivel === 1).length,
      hojas: salida.filter((c) => c.esMovimiento).length,
      activas: salida.filter((c) => c.activa).length
    },
    cambios
  }
}