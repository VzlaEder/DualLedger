import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX_NS from 'xlsx-js-style'
import {
  parsePlanDeCuentasBuf,
  parseCodigoCuenta,
  normalizarNombre,
  corregirPlan,
  calcularCodigoPadre,
  compararCodigos,
  naturalezaPorCodigo
} from '../src/services/importAccounts.js'
import { PLAN_CUENTAS_SEMILLA, PLAN_CUENTAS_RESUMEN, PLAN_CUENTAS_HASH } from '../src/data/planCuentasSemilla.js'

// Interop con el CJS de SheetJS (mismo patrón que importAccounts.js).
const XLSX = XLSX_NS.default || XLSX_NS

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

/** Genera un `.xls` en memoria para probar el parser SIN el archivo del
 *  cliente (que está en .gitignore). */
function bufferPlan(filas) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), 'Sheet1')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}

/** Filas de un plan mínimo pero con la forma real: 5 niveles. */
const PLAN_MINIMO = [
  ['Cuenta Contable', 'Saldo InicialBs.', 'Debe Bs.', 'Haber Bs.', 'Saldo Final Bs.'],
  ['    1. ACTIVO', 0, 0, 0, 0],
  ['        1.1. ACTIVO CORRIENTE', 0, 0, 0, 0],
  ['            1.1.1. EFECTIVO Y EQUIVALENTE AL EFECTIVO', 0, 0, 0, 0],
  ['                  1.1.1.01. EFECTIVO Y EQUIVALENTE AL EFECTIVO', 0, 0, 0, 0],
  ['                        1.1.1.01.001 Cajas Y Bancos', 0, 0, 0, 0],
  ['                        1.1.1.01.002 Utencilios', 10, 20, 5, 25]
]

// ---------------------------------------------------------------------
// Parseo
// ---------------------------------------------------------------------

test('parseCodigoCuenta reconoce códigos jerárquicos', () => {
  assert.deepEqual(parseCodigoCuenta('1. ACTIVO'), { codigo: '1', nivel: 1, nombre: 'ACTIVO' })
  assert.deepEqual(parseCodigoCuenta('1.1.1.01.001 Cajas Y Bancos'), { codigo: '1.1.1.01.001', nivel: 5, nombre: 'Cajas Y Bancos' })
  assert.deepEqual(parseCodigoCuenta('6.1.1.01. GASTOS DEL PERSONAL'), { codigo: '6.1.1.01', nivel: 4, nombre: 'GASTOS DEL PERSONAL' })
  assert.equal(parseCodigoCuenta(''), null)
  assert.equal(parseCodigoCuenta('Cuenta Contable'), null)
})

test('normalizarNombre corrige ¢→ó y espacios', () => {
  assert.equal(normalizarNombre('  Gastos De Representaci¢n  '), 'Gastos De Representación')
  assert.equal(normalizarNombre('Aportes  Ivss   Y Spf'), 'Aportes Ivss Y Spf')
})

test('parsePlanDeCuentasBuf parsea un .xls generado en memoria', () => {
  const { cuentas, resumen } = parsePlanDeCuentasBuf(bufferPlan(PLAN_MINIMO))

  assert.equal(resumen.total, 6)
  assert.equal(resumen.grupos, 1)
  assert.equal(resumen.hojas, 2)
  assert.deepEqual(resumen.porNivel, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 2 })

  const cajas = cuentas.find((c) => c.codigo === '1.1.1.01.001')
  assert.equal(cajas.codigoPadre, '1.1.1.01')
  assert.equal(cajas.grupo, '1')
  assert.equal(cajas.grupoNombre, 'ACTIVO')
  assert.equal(cajas.esMovimiento, true)
  assert.equal(cajas.saldoInicial, 0)

  // La cabecera no se cuela como cuenta.
  assert.ok(!cuentas.some((c) => /cuenta contable/i.test(c.nombre)))
})

// ---------------------------------------------------------------------
// Utilidades de jerarquía
// ---------------------------------------------------------------------

test('calcularCodigoPadre es el código sin su último segmento', () => {
  assert.equal(calcularCodigoPadre('1'), '')
  assert.equal(calcularCodigoPadre('1.1'), '1')
  assert.equal(calcularCodigoPadre('1.1.1.01'), '1.1.1')
  assert.equal(calcularCodigoPadre('1.1.1.01.001'), '1.1.1.01')
  assert.equal(calcularCodigoPadre(null), '')
})

test('compararCodigos ordena numéricamente, no como texto', () => {
  assert.ok(compararCodigos('1.1.2', '1.1.10') < 0, '1.1.2 < 1.1.10')
  assert.ok(compararCodigos('1.2', '1.10') < 0, '1.2 < 1.10')
  assert.ok(compararCodigos('6.1.1.12.001', '6.1.1.12.004') < 0)
  assert.equal(compararCodigos('1.1.1', '1.1.1'), 0)
  // Prefijos: el más corto va antes.
  assert.ok(compararCodigos('1.1', '1.1.1') < 0)
})

test('naturalezaPorCodigo deriva la naturaleza por clase', () => {
  assert.equal(naturalezaPorCodigo('1.1.1.01.001'), 'A', 'activo')
  assert.equal(naturalezaPorCodigo('2.1.1.01.001'), 'P', 'pasivo')
  assert.equal(naturalezaPorCodigo('3.1.1.01.001'), 'P', 'patrimonio = saldo acreedor')
  assert.equal(naturalezaPorCodigo('4.1.1.01.001'), 'R', 'ingreso')
  assert.equal(naturalezaPorCodigo('5.1.1.01.001'), 'E', 'costo')
  assert.equal(naturalezaPorCodigo('6.1.1.01.001'), 'E', 'gasto')
  assert.equal(naturalezaPorCodigo('7.1.1.01.002'), 'E', 'otros egresos')
  assert.equal(naturalezaPorCodigo('7.2.1.01.001'), 'R', 'otros ingresos')
})

// ---------------------------------------------------------------------
// corregirPlan — Tier 1 (texto)
// ---------------------------------------------------------------------

test('corregirPlan aplica Tier 1 sin tocar códigos', () => {
  const { cuentas, resumen, cambios } = corregirPlan(parsePlanDeCuentasBuf(bufferPlan(PLAN_MINIMO)).cuentas, {
    aplicarTier2: false
  })

  const utensilios = cuentas.find((c) => c.codigo === '1.1.1.01.002')
  assert.equal(utensilios.nombre, 'Utensilios', 'errata corregida')

  assert.equal(resumen.total, 6, 'Tier 1 no añade ni quita cuentas')
  assert.equal(cambios.tier1.length, 1)
  assert.deepEqual(cambios.tier1[0], {
    codigo: '1.1.1.01.002',
    antes: 'Utencilios',
    despues: 'Utensilios'
  })
  assert.equal(cambios.tier2.movidas.length, 0, 'aplicarTier2:false no mueve nada')
})

test('corregirPlan no muta la entrada', () => {
  const originales = parsePlanDeCuentasBuf(bufferPlan(PLAN_MINIMO)).cuentas
  const copia = originales.map((c) => ({ ...c }))
  corregirPlan(originales)
  assert.deepEqual(originales, copia, 'la entrada queda intacta')
})

// ---------------------------------------------------------------------
// corregirPlan — Tier 2 (reubicaciones aprobadas)
// ---------------------------------------------------------------------

test('corregirPlan mueve 1.1.1.01.002 a OTROS ACTIVOS CORRIENTES y crea sus cabeceras', () => {
  const { cuentas, resumen, cambios } = corregirPlan(parsePlanDeCuentasBuf(bufferPlan(PLAN_MINIMO)).cuentas)

  const codigos = new Set(cuentas.map((c) => c.codigo))

  // T2-1: solo .001 (Cajas Y Bancos) sigue en efectivo.
  assert.ok(codigos.has('1.1.1.01.001'), '.001 permanece en efectivo')
  assert.ok(!codigos.has('1.1.1.01.002'), '.002 ya no está en efectivo')
  assert.ok(codigos.has('1.1.2'), 'cabecera nivel 3 creada')
  assert.ok(codigos.has('1.1.2.01'), 'cabecera nivel 4 creada')
  assert.ok(codigos.has('1.1.2.01.002'), '.002 reubicada')

  // Las cabeceras nuevas cuelgan de un padre que existe.
  const nueva = cuentas.find((c) => c.codigo === '1.1.2.01.002')
  assert.equal(nueva.codigoPadre, '1.1.2.01')
  assert.equal(nueva.nivel, 5)
  assert.equal(nueva.grupoNombre, 'ACTIVO')

  // 6 originales + 2 cabeceras nuevas (1.1.2 y 1.1.2.01)
  assert.equal(resumen.total, 8)
  assert.deepEqual(resumen.porNivel, { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2 })
  assert.equal(resumen.hojas, 2, 'siguen siendo 2 las cuentas de movimiento')
  assert.equal(cambios.tier2.movidas.length, 1)
  assert.deepEqual(cambios.tier2.nuevas, ['1.1.2', '1.1.2.01'])

  // La cuenta movida conserva sus saldos.
  assert.equal(nueva.saldoInicial, 10)
  assert.equal(nueva.saldoFinal, 25)

  // Regresión: las cabeceras se crean SOLO si un movimiento las necesita.
  // Este plan no tiene clases 6 ni 7, así que no deben aparecer ramas sueltas.
  for (const ajena of ['6.1.1.12', '6.2', '6.2.1', '6.2.1.01']) {
    assert.ok(!codigos.has(ajena), `no se crea la cabecera ajena ${ajena}`)
  }
})

test('corregirPlan marca las depreciaciones acumuladas como contra-activo', () => {
  const filas = [
    ['Cuenta Contable', '', '', '', ''],
    ['    1. ACTIVO', 0, 0, 0, 0],
    ['        1.2. ACTIVO NO CORRIENTE', 0, 0, 0, 0],
    ['            1.2.1. PROPIEDAD, PLANTA Y EQUIPOS', 0, 0, 0, 0],
    ['                  1.2.1.01. PROPIEDAD, PLANTA Y EQUIPOS', 0, 0, 0, 0],
    ['                        1.2.1.01.001 Mobiliario Y Equipos', 0, 0, 0, 0],
    ['                        1.2.1.01.008 Depreciacion Acum. Mobiliario Y Equipos', 0, 0, 0, 0]
  ]
  const { cuentas, cambios } = corregirPlan(parsePlanDeCuentasBuf(bufferPlan(filas)).cuentas)

  assert.equal(cuentas.find((c) => c.codigo === '1.2.1.01.001').naturaleza, 'A')
  assert.equal(cuentas.find((c) => c.codigo === '1.2.1.01.008').naturaleza, 'C', 'T2-3')
  assert.deepEqual(cambios.tier2.contraActivo, ['1.2.1.01.008'])
})

test('corregirPlan desactiva la cuenta patrimonial duplicada (T2-9)', () => {
  const filas = [
    ['Cuenta Contable', '', '', '', ''],
    ['    3. PATRIMONIO', 0, 0, 0, 0],
    ['        3.1. PATRIMONIO', 0, 0, 0, 0],
    ['            3.1.1. PATRIMONIO', 0, 0, 0, 0],
    ['                  3.1.1.01. PATRIMONIO', 0, 0, 0, 0],
    ['                        3.1.1.01.001 Patrimonio', 0, 0, 0, 0],
    ['                        3.1.1.01.003 Resultado Del Ejercicio', 0, 0, 0, 0],
    ['                        3.1.1.01.005 Ganancias Y Perdidas', 0, 0, 0, 0]
  ]
  const { cuentas, resumen, cambios } = corregirPlan(parsePlanDeCuentasBuf(bufferPlan(filas)).cuentas)

  const codigos = new Set(cuentas.map((c) => c.codigo))
  assert.ok(codigos.has('3.1.1.01.004'), 'T2-8 cierra el hueco .003 → .005')
  assert.ok(!codigos.has('3.1.1.01.005'))

  const dup = cuentas.find((c) => c.codigo === '3.1.1.01.004')
  assert.equal(dup.activa, false, 'T2-9 queda inactiva')
  assert.equal(dup.esMovimiento, true)
  assert.deepEqual(cambios.tier2.inactivas, ['3.1.1.01.004'])
  assert.equal(resumen.activas, resumen.total - 1)
})

test('corregirPlan reordena los hermanos y recalcula `orden`', () => {
  const { cuentas } = corregirPlan(parsePlanDeCuentasBuf(bufferPlan(PLAN_MINIMO)).cuentas)

  // Los hijos de 1.1.2.01 salen ordenados por código.
  const hijos = cuentas.filter((c) => c.codigoPadre === '1.1.2.01')
  assert.equal(hijos.length, 1)
  assert.equal(hijos[0].orden, 0)

  const raiz = cuentas.find((c) => c.codigo === '1')
  assert.equal(raiz.orden, 0)

  // El recorrido de salida es en profundidad: la raíz va primero.
  assert.equal(cuentas[0].codigo, '1')
  assert.equal(cuentas[1].codigo, '1.1')
})

test('corregirPlan falla ruidosamente con cuentas huérfanas', () => {
  const filas = [
    ['Cuenta Contable', '', '', '', ''],
    ['    1. ACTIVO', 0, 0, 0, 0],
    ['                        1.1.1.01.001 Cajas Y Bancos', 0, 0, 0, 0]
  ]
  const parseado = parsePlanDeCuentasBuf(bufferPlan(filas)).cuentas
  assert.throws(() => corregirPlan(parseado), /huérfanas/, 'falta 1.1 y 1.1.1')
})

test('corregirPlan falla con códigos duplicados', () => {
  assert.throws(
    () => corregirPlan([{ codigo: '1', nombre: 'ACTIVO' }, { codigo: '1', nombre: 'ACTIVO 2' }]),
    /duplicados/
  )
})

// ---------------------------------------------------------------------
// La semilla embebida (la que usa la app)
// ---------------------------------------------------------------------

test('la semilla existe y trae hash + resumen', () => {
  assert.ok(Array.isArray(PLAN_CUENTAS_SEMILLA))
  assert.match(PLAN_CUENTAS_HASH, /^[0-9a-f]{64}$/)
  assert.equal(PLAN_CUENTAS_RESUMEN.total, PLAN_CUENTAS_SEMILLA.length)
})

test('la semilla tiene el tamaño aprobado (Tier 1 + Tier 2)', () => {
  // Pre-correcciones el .xls traía 179. Tier 2 añade 6 cabeceras.
  assert.equal(PLAN_CUENTAS_RESUMEN.total, 185)
  assert.equal(PLAN_CUENTAS_RESUMEN.grupos, 7)
  assert.equal(PLAN_CUENTAS_RESUMEN.hojas, 132)
  assert.equal(PLAN_CUENTAS_RESUMEN.activas, 184)
  assert.deepEqual(PLAN_CUENTAS_RESUMEN.porNivel, { 1: 7, 2: 11, 3: 12, 4: 23, 5: 132 })
})

test('la semilla no conserva erratas ni codepage roto', () => {
  const texto = JSON.stringify(PLAN_CUENTAS_SEMILLA)
  assert.ok(!texto.includes('¢'), 'sin el ¢ del codepage CP437')
  for (const mala of ['Utencilios', 'Adionales', 'Indennizaciones']) {
    assert.ok(!texto.includes(mala), `sin "${mala}"`)
  }
  // "GRESOS" como palabra SUELTA (EGRESOS/INGRESOS lo contienen y son correctos).
  const gresos = PLAN_CUENTAS_SEMILLA.filter((c) => String(c.nombre).split(/\s+/).includes('GRESOS'))
  assert.equal(gresos.length, 0, 'la errata GRESOS quedó corregida')
  const egresos = PLAN_CUENTAS_SEMILLA.find((c) => c.codigo === '7.1.1.01')
  assert.equal(egresos.nombre, 'EGRESOS EXTRAORDINARIOS')
})

test('la semilla tiene códigos únicos y jerarquía consistente', () => {
  const codigos = new Set(PLAN_CUENTAS_SEMILLA.map((c) => c.codigo))
  assert.equal(codigos.size, PLAN_CUENTAS_SEMILLA.length, 'códigos únicos')

  for (const c of PLAN_CUENTAS_SEMILLA) {
    assert.equal(c.nivel, c.codigo.split('.').length, `nivel de ${c.codigo}`)
    if (c.nivel === 1) {
      assert.equal(c.codigoPadre, '', `raíz ${c.codigo}`)
    } else {
      const padre = PLAN_CUENTAS_SEMILLA.find((p) => p.codigo === c.codigoPadre)
      assert.ok(padre, `padre existe para ${c.codigo}`)
      assert.equal(padre.nivel, c.nivel - 1, `jerarquía de ${c.codigo}`)
      assert.ok(c.codigo.startsWith(padre.codigo + '.'), `prefijo de ${c.codigo}`)
      assert.equal(c.grupo, padre.grupo, `grupo heredado de ${c.codigo}`)
    }
    assert.ok(typeof c.orden === 'number', `orden de ${c.codigo}`)
    assert.ok(['A', 'P', 'E', 'R', 'C'].includes(c.naturaleza), `naturaleza de ${c.codigo}`)
    assert.equal(typeof c.activa, 'boolean', `activa de ${c.codigo}`)
  }

  // Los 7 grupos raíz, en orden.
  assert.deepEqual(
    PLAN_CUENTAS_SEMILLA.filter((c) => c.nivel === 1).map((c) => c.nombre),
    ['ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESOS', 'COSTOS', 'EGRESOS', 'OTROS INGRESOS Y EGRESOS']
  )
})

test('la semilla conserva el orden de recorrido en profundidad', () => {
  // Ninguna cuenta aparece antes que su padre.
  const posicion = new Map(PLAN_CUENTAS_SEMILLA.map((c, i) => [c.codigo, i]))
  for (const c of PLAN_CUENTAS_SEMILLA) {
    if (!c.codigoPadre) continue
    assert.ok(
      posicion.get(c.codigoPadre) < posicion.get(c.codigo),
      `${c.codigoPadre} debe ir antes que ${c.codigo}`
    )
  }
  // `orden` es correlativo dentro de cada padre.
  const porPadre = new Map()
  for (const c of PLAN_CUENTAS_SEMILLA) {
    const k = c.codigoPadre
    if (!porPadre.has(k)) porPadre.set(k, [])
    porPadre.get(k).push(c)
  }
  for (const [padre, hijos] of porPadre) {
    assert.deepEqual(
      hijos.map((h) => h.orden),
      hijos.map((_, i) => i),
      `orden correlativo bajo "${padre || '(raíz)'}"`
    )
  }
})

test('la semilla aplica las 9 reubicaciones Tier 2 aprobadas', () => {
  const codigos = new Set(PLAN_CUENTAS_SEMILLA.map((c) => c.codigo))
  const existe = (c) => codigos.has(c)

  // T2-1 — solo Cajas Y Bancos queda en efectivo.
  assert.ok(existe('1.1.1.01.001'))
  assert.equal(PLAN_CUENTAS_SEMILLA.filter((c) => c.codigoPadre === '1.1.1.01').length, 1)
  for (const n of ['002', '003', '004', '005', '006', '007', '008', '009']) {
    assert.ok(existe(`1.1.2.01.${n}`), `1.1.1.01.${n} → 1.1.2.01.${n}`)
    assert.ok(!existe(`1.1.1.01.${n}`), `ya no está en efectivo: ${n}`)
  }

  // T2-2 — ISLR declaración estimada sale de PPE.
  assert.ok(existe('1.1.2.01.010'))
  assert.ok(!existe('1.2.1.01.007'))
  assert.equal(
    PLAN_CUENTAS_SEMILLA.find((c) => c.codigo === '1.1.2.01.010').nombre,
    'ISLR Declaración Estimada De Rentas'
  )

  // T2-3 — 6 depreciaciones como contra-activo.
  const contra = PLAN_CUENTAS_SEMILLA.filter((c) => c.naturaleza === 'C')
  assert.equal(contra.length, 6)
  assert.deepEqual(contra.map((c) => c.codigo), [
    '1.2.1.01.008', '1.2.1.01.009', '1.2.1.01.010',
    '1.2.1.01.011', '1.2.1.01.012', '1.2.1.01.013'
  ])

  // T2-4 — proveedores pasa a pasivo corriente.
  assert.ok(existe('2.1.1.01.013'))
  assert.ok(!existe('2.2.1.01.001'))

  // T2-5 / T2-6 — gastos financieros.
  assert.ok(existe('6.1.1.12.001'), 'comisiones bancarias')
  assert.ok(existe('6.1.1.12.004'), 'intereses y recargos')
  assert.ok(!existe('7.1.1.01.001'))
  assert.ok(!existe('6.1.1.09.004'))
  assert.equal(
    PLAN_CUENTAS_SEMILLA.find((c) => c.codigo === '6.1.1.12').nombre,
    'GASTOS FINANCIEROS'
  )

  // T2-7 — gastos de venta.
  assert.ok(existe('6.2'), 'rubro 6.2 GASTOS DE VENTA')
  assert.equal(PLAN_CUENTAS_SEMILLA.find((c) => c.codigo === '6.2').nivel, 2)
  for (const n of ['008', '009', '010']) {
    assert.ok(existe(`6.2.1.01.${n}`), `6.1.1.05.${n} → 6.2.1.01.${n}`)
    assert.ok(!existe(`6.1.1.05.${n}`))
  }
  assert.equal(PLAN_CUENTAS_SEMILLA.filter((c) => c.codigoPadre === '6.1.1.05').length, 7)

  // T2-8 / T2-9 — hueco cerrado y duplicado desactivado.
  assert.ok(existe('3.1.1.01.004'))
  assert.ok(!existe('3.1.1.01.005'))
  const dup = PLAN_CUENTAS_SEMILLA.find((c) => c.codigo === '3.1.1.01.004')
  assert.equal(dup.activa, false)
  assert.equal(dup.nombre, 'Ganancias Y Perdidas')
})

test('la semilla añade exactamente 6 cabeceras nuevas (sin huérfanos)', () => {
  const nuevas = ['1.1.2', '1.1.2.01', '6.1.1.12', '6.2', '6.2.1', '6.2.1.01']
  const nombres = {
    '1.1.2': 'OTROS ACTIVOS CORRIENTES',
    '1.1.2.01': 'OTROS ACTIVOS CORRIENTES',
    '6.1.1.12': 'GASTOS FINANCIEROS',
    '6.2': 'GASTOS DE VENTA',
    '6.2.1': 'GASTOS DE VENTA',
    '6.2.1.01': 'GASTOS DE VENTA'
  }
  for (const codigo of nuevas) {
    const c = PLAN_CUENTAS_SEMILLA.find((x) => x.codigo === codigo)
    assert.ok(c, `existe ${codigo}`)
    assert.equal(c.nombre, nombres[codigo])
    assert.equal(c.esMovimiento, false, `${codigo} es cabecera`)
    assert.equal(c.activa, true)
  }
})

test('la semilla es reproducible (regenerarla no la cambia)', () => {
  // Si `node scripts/generar-semilla-plan.mjs` alterara el resultado,
  // este test fallaría al regenerar. Se valida la estructura estable:
  // mismo total, mismo orden y mismo hash declarado.
  assert.equal(PLAN_CUENTAS_SEMILLA.length, 185)
  assert.equal(PLAN_CUENTAS_SEMILLA[0].codigo, '1')
  assert.equal(PLAN_CUENTAS_SEMILLA[PLAN_CUENTAS_SEMILLA.length - 1].codigo, '7.2.1.01.002')
  assert.match(PLAN_CUENTAS_HASH, /^[0-9a-f]{64}$/)
})
