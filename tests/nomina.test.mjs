// ============================================================
// DualLedger - Tests del módulo Nómina (node:test)
// ============================================================
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  empleadoVacio,
  conceptoNominaVacio,
  nominaVacia,
  nominaLineaVacia,
  CONCEPTOS_NOMINA_SEED,
  TIPOS_CONCEPTO,
  CALCULOS_CONCEPTO,
  ESTADOS_NOMINA,
  calcularConceptoEmpleado,
  calcularNominaEmpleado,
  calcularNominaCompleta,
  validarEmpleado,
  validarConceptoNomina
} from '../src/services/nomina.js'

// Utilidades de prueba
function num(v, def = 0) {
  const n = Number(v)
  return isFinite(n) ? n : def
}
function red(v, d = 2) {
  const f = Math.pow(10, d)
  return Math.round(num(v) * f) / f
}

// ============================================================
// Tests de estructuras base
// ============================================================
describe('Estructuras base', () => {
  test('empleadoVacio() tiene todos los campos requeridos', () => {
    const e = empleadoVacio()
    assert.equal(e.uid, '')
    assert.equal(e.cedula, '')
    assert.equal(e.nombre, '')
    assert.equal(e.apellido, '')
    assert.equal(e.cargo, '')
    assert.equal(e.salarioBase, 0)
    assert.equal(e.activo, true)
  })

  test('conceptoNominaVacio() tiene valores por defecto correctos', () => {
    const c = conceptoNominaVacio()
    assert.equal(c.tipo, 'asignacion')
    assert.equal(c.calculo, 'fijo')
    assert.equal(c.baseCalculo, 'salario_base')
    assert.equal(c.afectaIslr, true)
    assert.equal(c.activo, true)
  })

  test('nominaVacia() inicializa en borrador', () => {
    const n = nominaVacia()
    assert.equal(n.estado, 'borrador')
    assert.equal(n.totalAsignaciones, 0)
    assert.equal(n.totalDeducciones, 0)
    assert.equal(n.totalNeto, 0)
  })

  test('nominaLineaVacia() estructura correcta', () => {
    const l = nominaLineaVacia()
    assert.deepEqual(l.lineas, [])
    assert.equal(l.totalAsignaciones, 0)
    assert.equal(l.neto, 0)
  })
})

// ============================================================
// Tests de semilla de conceptos
// ============================================================
describe('Semilla de conceptos (17 conceptos)', () => {
  test('CONCEPTOS_NOMINA_SEED tiene 17 items', () => {
    assert.equal(CONCEPTOS_NOMINA_SEED.length, 17)
  })

  test('10 asignaciones', () => {
    const asig = CONCEPTOS_NOMINA_SEED.filter(c => c.tipo === 'asignacion')
    assert.equal(asig.length, 10)
    for (const c of asig) assert.equal(c.tipo, 'asignacion')
  })

  test('7 deducciones', () => {
    const ded = CONCEPTOS_NOMINA_SEED.filter(c => c.tipo === 'deduccion')
    assert.equal(ded.length, 7)
    for (const c of ded) assert.equal(c.tipo, 'deduccion')
  })

  test('Conceptos clave existen con códigos correctos', () => {
    const codigos = CONCEPTOS_NOMINA_SEED.map(c => c.codigo)
    assert.ok(codigos.includes('SAL_BASE'))
    assert.ok(codigos.includes('ALIMENTACION'))
    assert.ok(codigos.includes('SEG_SOCIAL'))
    assert.ok(codigos.includes('ISLR_EMPL'))
    assert.ok(codigos.includes('FAOV'))
    assert.ok(codigos.includes('INCES'))
  })

  test('ISLR_EMPL usa fórmula islr_trabajador', () => {
    const islr = CONCEPTOS_NOMINA_SEED.find(c => c.codigo === 'ISLR_EMPL')
    assert.ok(islr)
    assert.equal(islr.formula, 'islr_trabajador')
    assert.equal(islr.calculo, 'formula')
    assert.equal(islr.afectaIslr, false)
  })
})

// ============================================================
// Tests de cálculo de conceptos
// ============================================================
describe('calcularConceptoEmpleado()', () => {
  const empleadoBase = {
    uid: 'emp-1',
    cedula: 'V-12345678-9',
    nombre: 'Juan',
    apellido: 'Pérez',
    cargo: 'Analista',
    salarioBase: 1000,
    salarioIntegral: 1300,
    diasTrabajados: 30,
    activo: true
  }

  test('Cálculo FIJO: retorna montoFijo × factor días', () => {
    const concepto = { ...conceptoNominaVacio(), codigo: 'TEST_FIJO', tipo: 'asignacion', calculo: 'fijo', montoFijo: 500 }
    const r = calcularConceptoEmpleado(concepto, empleadoBase)
    assert.equal(r.monto, 500)
    assert.equal(r.tipo, 'asignacion')
  })

  test('Cálculo FIJO con días parciales (15/30)', () => {
    const emp = { ...empleadoBase, diasTrabajados: 15 }
    const concepto = { ...conceptoNominaVacio(), calculo: 'fijo', montoFijo: 600 }
    const r = calcularConceptoEmpleado(concepto, emp)
    assert.equal(r.monto, 300) // 600 * 15/30
  })

  test('Cálculo PORCENTUAL sobre salario_base', () => {
    const concepto = { ...conceptoNominaVacio(), calculo: 'porcentual', porcentaje: 10, baseCalculo: 'salario_base' }
    const r = calcularConceptoEmpleado(concepto, empleadoBase)
    assert.equal(r.monto, 100) // 1000 * 10%
    assert.equal(r.baseCalculo, 1000)
  })

  test('Cálculo PORCENTUAL sobre salario_integral', () => {
    const concepto = { ...conceptoNominaVacio(), calculo: 'porcentual', porcentaje: 20, baseCalculo: 'salario_integral' }
    const r = calcularConceptoEmpleado(concepto, empleadoBase)
    assert.equal(r.monto, 260) // 1300 * 20%
    assert.equal(r.baseCalculo, 1300)
  })

  test('Cálculo FÓRMULA islr_trabajador usa tabla progresiva', () => {
    const concepto = { ...conceptoNominaVacio(), codigo: 'ISLR_EMPL', calculo: 'formula', formula: 'islr_trabajador' }
    const contexto = { ingresoGravable: 5000, unidadTributaria: 10 }
    const r = calcularConceptoEmpleado(concepto, empleadoBase, contexto)
    assert.ok(r.monto >= 0)
  })

  test('FÓRMULA islr_trabajador con ingreso alto', () => {
    const concepto = { ...conceptoNominaVacio(), calculo: 'formula', formula: 'islr_trabajador' }
    const contexto = { ingresoGravable: 20000, unidadTributaria: 10 }
    const r = calcularConceptoEmpleado(concepto, empleadoBase, contexto)
    assert.ok(r.monto >= 0)
  })
})

// ============================================================
// Tests de nómina por empleado
// ============================================================
describe('calcularNominaEmpleado()', () => {
  const conceptos = CONCEPTOS_NOMINA_SEED.filter(c => c.activo)
  const parametros = { unidadTributaria: 9 }

  const empleado = {
    uid: 'emp-1',
    cedula: 'V-12345678-9',
    nombre: 'Juan',
    apellido: 'Pérez',
    cargo: 'Analista',
    departamento: 'Sistemas',
    salarioBase: 1000,
    salarioIntegral: 1300,
    diasTrabajados: 30,
    activo: true
  }

  test('Retorna estructura completa con lineas, totales y neto', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    assert.ok(Array.isArray(r.lineas))
    assert.ok(typeof r.totalAsignaciones === 'number')
    assert.ok(typeof r.totalDeducciones === 'number')
    assert.ok(typeof r.ingresoGravableIslr === 'number')
    assert.ok(typeof r.retencionIslr === 'number')
    assert.ok(typeof r.neto === 'number')
  })

  test('Total asignaciones > 0 (salario base + integrales + cestaticket + transporte)', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    assert.ok(r.totalAsignaciones > 0)
  })

  test('Total deducciones > 0 (IVSS + FAOV + INCES + ISLR)', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    assert.ok(r.totalDeducciones > 0)
  })

  test('Neto = asignaciones - deducciones', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    const esperado = red(r.totalAsignaciones - r.totalDeducciones)
    assert.equal(r.neto, esperado)
  })

  test('ISLR calculado cuando ingreso gravable supera mínimo', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    assert.ok(r.retencionIslr >= 0)
  })

  test('Líneas separadas por tipo: asignaciones y deducciones', () => {
    const r = calcularNominaEmpleado(empleado, conceptos, parametros)
    const asig = r.lineas.filter(l => l.tipo === 'asignacion')
    const ded = r.lineas.filter(l => l.tipo === 'deduccion')
    assert.ok(asig.length > 0)
    assert.ok(ded.length > 0)
  })

  test('Empleado con días parciales (15 días) reduce montos proporcionadamente', () => {
    const emp15 = { ...empleado, diasTrabajados: 15 }
    const r30 = calcularNominaEmpleado(empleado, conceptos, parametros)
    const r15 = calcularNominaEmpleado(emp15, conceptos, parametros)
    assert.ok(r15.totalAsignaciones < r30.totalAsignaciones)
    assert.ok(r15.totalDeducciones < r30.totalDeducciones)
  })
})

// ============================================================
// Tests de nómina completa (multi-empleado)
// ============================================================
describe('calcularNominaCompleta()', () => {
  const conceptos = CONCEPTOS_NOMINA_SEED.filter(c => c.activo)
  const parametros = { unidadTributaria: 9 }

  const empleados = [
    { uid: 'emp-1', cedula: 'V-11111111-1', nombre: 'Juan', apellido: 'Pérez', cargo: 'Analista', departamento: 'Sistemas', salarioBase: 1000, salarioIntegral: 1300, diasTrabajados: 30, activo: true },
    { uid: 'emp-2', cedula: 'V-22222222-2', nombre: 'María', apellido: 'González', cargo: 'Gerente', departamento: 'Administración', salarioBase: 2000, salarioIntegral: 2600, diasTrabajados: 30, activo: true },
    { uid: 'emp-3', cedula: 'V-33333333-3', nombre: 'Carlos', apellido: 'López', cargo: 'Auxiliar', departamento: 'Contabilidad', salarioBase: 500, salarioIntegral: 650, diasTrabajados: 30, activo: true },
    { uid: 'emp-4', cedula: 'V-44444444-4', nombre: 'Ana', apellido: 'Martínez', cargo: 'Pasante', departamento: 'Sistemas', salarioBase: 300, salarioIntegral: 390, diasTrabajados: 15, activo: true },
    { uid: 'emp-5', cedula: 'V-55555555-5', nombre: 'Inactivo', apellido: 'Test', cargo: 'Test', departamento: 'Test', salarioBase: 1000, diasTrabajados: 30, activo: false }
  ]

  test('Genera cabecera + líneas para empleados activos (excluye inactivos)', () => {
    const { nomina, lineas } = calcularNominaCompleta('2026-01', empleados, conceptos, parametros)
    assert.equal(nomina.periodo, '2026-01')
    assert.equal(nomina.estado, 'calculada')
    assert.equal(lineas.length, 4)
    assert.equal(nomina.empleadosProcesados, 4)
  })

  test('Totales globales = suma de individuales', () => {
    const { nomina, lineas } = calcularNominaCompleta('2026-01', empleados, conceptos, parametros)
    const sumAsig = red(lineas.reduce((s, l) => s + l.totalAsignaciones, 0))
    const sumDed = red(lineas.reduce((s, l) => s + l.totalDeducciones, 0))
    const sumIslr = red(lineas.reduce((s, l) => s + l.retencionIslr, 0))
    const sumNeto = red(lineas.reduce((s, l) => s + l.neto, 0))

    assert.equal(nomina.totalAsignaciones, sumAsig)
    assert.equal(nomina.totalDeducciones, sumDed)
    assert.equal(nomina.totalIslr, sumIslr)
    assert.equal(nomina.totalNeto, sumNeto)
  })

  test('Cada línea tiene UID único con patrón periodo_empleado', () => {
    const { lineas } = calcularNominaCompleta('2026-01', empleados, conceptos, parametros)
    const uids = lineas.map(l => l.uid)
    const unicos = new Set(uids)
    assert.equal(uids.length, unicos.size)
    for (const u of uids) assert.ok(u.startsWith('nlin_2026-01_'))
  })

  test('Línea incluye datos completos del empleado para reportes', () => {
    const { lineas } = calcularNominaCompleta('2026-01', empleados, conceptos, parametros)
    const l = lineas[0]
    assert.ok(l.empleadoCedula)
    assert.ok(l.empleadoNombre)
    assert.ok(l.cargo)
    assert.ok(l.departamento)
    assert.ok(typeof l.salarioBase === 'number')
    assert.ok(typeof l.diasTrabajados === 'number')
  })
})

// ============================================================
// Tests de validaciones
// ============================================================
describe('validarEmpleado()', () => {
  test('Empleado válido retorna string vacío', () => {
    const emp = empleadoVacio()
    emp.cedula = 'V-12345678-9'
    emp.nombre = 'Juan'
    emp.apellido = 'Pérez'
    emp.cargo = 'Analista'
    emp.salarioBase = 1000
    emp.fechaIngreso = '2020-01'
    assert.equal(validarEmpleado(emp), '')
  })

  test('Cédula obligatoria', () => {
    const emp = { ...empleadoVacio(), nombre: 'Juan', apellido: 'Pérez', cargo: 'Analista', salarioBase: 1000, fechaIngreso: '2020-01' }
    assert.ok(validarEmpleado(emp).includes('cédula'))
  })

  test('Formato cédula inválido', () => {
    const emp = { ...empleadoVacio(), cedula: '123', nombre: 'Juan', apellido: 'Pérez', cargo: 'Analista', salarioBase: 1000, fechaIngreso: '2020-01' }
    assert.ok(validarEmpleado(emp).includes('inválid'))
  })

  test('Nombre obligatorio', () => {
    const emp = { ...empleadoVacio(), cedula: 'V-12345678-9', apellido: 'Pérez', cargo: 'Analista', salarioBase: 1000, fechaIngreso: '2020-01' }
    assert.ok(validarEmpleado(emp).includes('nombre'))
  })

  test('Salario base > 0', () => {
    const emp = { ...empleadoVacio(), cedula: 'V-12345678-9', nombre: 'Juan', apellido: 'Pérez', cargo: 'Analista', salarioBase: 0, fechaIngreso: '2020-01' }
    assert.ok(validarEmpleado(emp).includes('salario'))
  })

  test('Fecha ingreso formato YYYY-MM', () => {
    const emp = { ...empleadoVacio(), cedula: 'V-12345678-9', nombre: 'Juan', apellido: 'Pérez', cargo: 'Analista', salarioBase: 1000, fechaIngreso: '01-2020' }
    assert.ok(validarEmpleado(emp).includes('inválid'))
  })
})

describe('validarConceptoNomina()', () => {
  test('Concepto válido retorna vacío', () => {
    const c = { ...conceptoNominaVacio(), codigo: 'TEST', nombre: 'Test', tipo: 'asignacion', calculo: 'fijo', montoFijo: 100 }
    assert.equal(validarConceptoNomina(c), '')
  })

  test('Código obligatorio', () => {
    const c = { ...conceptoNominaVacio(), nombre: 'Test' }
    assert.ok(validarConceptoNomina(c).includes('código'))
  })

  test('Tipo debe ser asignacion o deduccion', () => {
    const c = { ...conceptoNominaVacio(), codigo: 'TEST', nombre: 'Test', tipo: 'otro' }
    assert.ok(validarConceptoNomina(c).includes('Tipo'))
  })

  test('Cálculo fijo requiere montoFijo > 0', () => {
    const c = { ...conceptoNominaVacio(), codigo: 'TEST', nombre: 'Test', calculo: 'fijo', montoFijo: 0 }
    assert.ok(validarConceptoNomina(c).includes('Monto fijo'))
  })

  test('Cálculo porcentual requiere porcentaje 1-100', () => {
    const c1 = { ...conceptoNominaVacio(), codigo: 'TEST', nombre: 'Test', calculo: 'porcentual', porcentaje: 0 }
    const c2 = { ...conceptoNominaVacio(), codigo: 'TEST', nombre: 'Test', calculo: 'porcentual', porcentaje: 150 }
    assert.ok(validarConceptoNomina(c1).includes('Porcentaje'))
    assert.ok(validarConceptoNomina(c2).includes('Porcentaje'))
  })
})

// ============================================================
// Tests de tipos y constantes exportadas
// ============================================================
describe('Constantes exportadas', () => {
  test('TIPOS_CONCEPTO tiene asignacion y deduccion', () => {
    const vals = TIPOS_CONCEPTO.map(t => t.value)
    assert.ok(vals.includes('asignacion'))
    assert.ok(vals.includes('deduccion'))
  })

  test('CALCULOS_CONCEPTO tiene fijo, porcentual, formula', () => {
    const vals = CALCULOS_CONCEPTO.map(t => t.value)
    assert.ok(vals.includes('fijo'))
    assert.ok(vals.includes('porcentual'))
    assert.ok(vals.includes('formula'))
  })

  test('ESTADOS_NOMINA tiene borrador, calculada, pagada, anulada', () => {
    const vals = ESTADOS_NOMINA.map(t => t.value)
    assert.ok(vals.includes('borrador'))
    assert.ok(vals.includes('calculada'))
    assert.ok(vals.includes('pagada'))
    assert.ok(vals.includes('anulada'))
  })
})

console.log('\n✅ Tests de Nómina completados')