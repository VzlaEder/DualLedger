// ============================================================
// DualLedger - Nómina (lógica pura, offline-first)
// Helpers puros: cálculo de asignaciones, deducciones, ISLR trabajadores.
// ============================================================

function num(v, def = 0) {
  const n = Number(v)
  return isFinite(n) ? n : def
}

function red(v, d = 2) {
  const f = Math.pow(10, d)
  return Math.round(num(v) * f) / f
}

function texto(v) {
  return String(v == null ? '' : v).trim()
}

// Tipos de conceptos
export const TIPOS_CONCEPTO = [
  { value: 'asignacion', label: 'Asignación' },
  { value: 'deduccion', label: 'Deducción' }
]

// Formas de cálculo
export const CALCULOS_CONCEPTO = [
  { value: 'fijo', label: 'Monto fijo' },
  { value: 'porcentual', label: 'Porcentual sobre base' },
  { value: 'formula', label: 'Fórmula personalizada' }
]

// Estados de nómina
export const ESTADOS_NOMINA = [
  { value: 'borrador', label: 'Borrador' },
  { value: 'calculada', label: 'Calculada' },
  { value: 'pagada', label: 'Pagada' },
  { value: 'anulada', label: 'Anulada' }
]

// Conceptos semilla (comunes en Venezuela)
export const CONCEPTOS_NOMINA_SEED = [
  // Asignaciones
  { codigo: 'SAL_BASE', nombre: 'Salario Base', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'salario_base', afectaIslr: true, activo: true },
  { codigo: 'SAL_INTEGRAL', nombre: 'Salario Integral', tipo: 'asignacion', calculo: 'porcentual', montoFijo: 0, porcentaje: 30, baseCalculo: 'salario_base', afectaIslr: true, activo: true },
  { codigo: 'ALIMENTACION', nombre: 'Cestaticket / Alimentación', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: false, activo: true },
  { codigo: 'TRANSPORTE', nombre: 'Transporte', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: false, activo: true },
  { codigo: 'BONO_PROD', nombre: 'Bono de Producción', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: true, activo: true },
  { codigo: 'BONO_ANTIG', nombre: 'Bono de Antigüedad', tipo: 'asignacion', calculo: 'porcentual', montoFijo: 0, porcentaje: 5, baseCalculo: 'salario_base', afectaIslr: true, activo: true },
  { codigo: 'HORAS_EXTRA', nombre: 'Horas Extra', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: true, activo: true },
  { codigo: 'UTILIDADES', nombre: 'Utilidades', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: true, activo: true },
  { codigo: 'VACACIONES', nombre: 'Vacaciones', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: true, activo: true },
  { codigo: 'BONO_NAV', nombre: 'Bono Navideño / Aguinaldo', tipo: 'asignacion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: true, activo: true },

  // Deducciones
  { codigo: 'SEG_SOCIAL', nombre: 'Seguro Social (IVSS) - Empleado', tipo: 'deduccion', calculo: 'porcentual', montoFijo: 0, porcentaje: 4, baseCalculo: 'salario_base', afectaIslr: false, activo: true },
  { codigo: 'FAOV', nombre: 'FAOV - Empleado', tipo: 'deduccion', calculo: 'porcentual', montoFijo: 0, porcentaje: 1, baseCalculo: 'salario_base', afectaIslr: false, activo: true },
  { codigo: 'INCES', nombre: 'INCES - Empleado', tipo: 'deduccion', calculo: 'porcentual', montoFijo: 0, porcentaje: 0.5, baseCalculo: 'salario_base', afectaIslr: false, activo: true },
  { codigo: 'ISLR_EMPL', nombre: 'Retención ISLR Trabajador', tipo: 'deduccion', calculo: 'formula', montoFijo: 0, porcentaje: 0, baseCalculo: 'ingreso_gravable', afectaIslr: false, formula: 'islr_trabajador', activo: true },
  { codigo: 'ADELANTO', nombre: 'Adelanto de Sueldo', tipo: 'deduccion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: false, activo: true },
  { codigo: 'PRESTAMO', nombre: 'Préstamo / Cuota', tipo: 'deduccion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: false, activo: true },
  { codigo: 'OTRAS_DED', nombre: 'Otras Deducciones', tipo: 'deduccion', calculo: 'fijo', montoFijo: 0, porcentaje: 0, baseCalculo: 'ninguna', afectaIslr: false, activo: true }
]

/**
 * Estructura de un empleado
 */
export function empleadoVacio() {
  return {
    uid: '',
    cedula: '',
    nombre: '',
    apellido: '',
    fechaNacimiento: '',
    sexo: 'M',
    estadoCivil: 'S',
    direccion: '',
    telefono: '',
    email: '',
    // Laborales
    cargo: '',
    departamento: '',
    fechaIngreso: '',
    tipoContrato: 'indefinido', // indefinido | temporal | aprendizaje
    salarioBase: 0,
    salarioIntegral: 0,
    diasTrabajados: 30,
    // Bancarios
    banco: '',
    tipoCuenta: 'corriente',
    numeroCuenta: '',
    // ISLR
    retencionIslr: false,
    sustraendoIslr: 0,
    // Control
    activo: true,
    observaciones: ''
  }
}

/**
 * Estructura de un concepto de nómina
 */
export function conceptoNominaVacio() {
  return {
    codigo: '',
    nombre: '',
    tipo: 'asignacion',        // 'asignacion' | 'deduccion'
    calculo: 'fijo',           // 'fijo' | 'porcentual' | 'formula'
    montoFijo: 0,              // para calculo='fijo'
    porcentaje: 0,             // para calculo='porcentual'
    baseCalculo: 'salario_base', // 'salario_base' | 'salario_integral' | 'ingreso_gravable' | 'ninguna'
    formula: '',               // para calculo='formula' (nombre de función registrada)
    afectaIslr: true,          // si suma a base gravable ISLR
    activo: true
  }
}

/**
 * Estructura de una nómina (cabecera)
 */
export function nominaVacia() {
  return {
    uid: '',
    periodo: '',               // 'YYYY-MM'
    fechaProceso: '',
    fechaPago: '',
    estado: 'borrador',        // 'borrador' | 'calculada' | 'pagada' | 'anulada'
    observaciones: '',
    totalAsignaciones: 0,
    totalDeducciones: 0,
    totalNeto: 0,
    totalIslr: 0,
    empleadosProcesados: 0
  }
}

/**
 * Estructura de una línea de nómina (detalle por empleado)
 */
export function nominaLineaVacia() {
  return {
    uid: '',
    nominaUid: '',
    empleadoUid: '',
    empleadoCedula: '',
    empleadoNombre: '',
    cargo: '',
    departamento: '',
    salarioBase: 0,
    salarioIntegral: 0,
    diasTrabajados: 30,
    lineas: [],                // [{ conceptoCodigo, conceptoNombre, tipo, monto, baseCalculo }]
    totalAsignaciones: 0,
    totalDeducciones: 0,
    ingresoGravableIslr: 0,
    retencionIslr: 0,
    neto: 0
  }
}

/**
 * Calcula el monto de un concepto para un empleado según su configuración.
 */
export function calcularConceptoEmpleado(concepto, empleado, contexto = {}) {
  const c = { ...conceptoNominaVacio(), ...concepto }
  const emp = { ...empleadoVacio(), ...empleado }

  const salarioBase = num(emp.salarioBase)
  const salarioIntegral = num(emp.salarioIntegral) || salarioBase * 1.3
  const diasTrab = Math.max(1, Math.min(30, num(emp.diasTrabajados, 30)))
  const factorDias = diasTrab / 30

  let monto = 0
  let base = 0

  switch (c.calculo) {
    case 'fijo':
      monto = num(c.montoFijo) * factorDias
      base = c.montoFijo
      break

    case 'porcentual':
      switch (c.baseCalculo) {
        case 'salario_integral':
          base = salarioIntegral
          break
        case 'ingreso_gravable':
          base = contexto.ingresoGravable || salarioBase
          break
        case 'salario_base':
        default:
          base = salarioBase
          break
      }
      monto = red(base * num(c.porcentaje) / 100 * factorDias)
      break

    case 'formula':
      if (c.formula === 'islr_trabajador') {
        // ISLR trabajador: usa tabla progresiva (similar a ISLR proveedores pero con otras tablas)
        const ingresoGravable = num(contexto.ingresoGravable)
        const ut = num(contexto.unidadTributaria)
        // Tabla simplificada: tramos (base, %, sustraendo UT)
        // En producción se usaría tabla oficial del SENIAT para trabajadores
        const tramos = [
          { hasta: 1000, pct: 0, sustr: 0 },
          { hasta: 5000, pct: 6, sustr: 0 },
          { hasta: 10000, pct: 9, sustr: 100 },
          { hasta: Infinity, pct: 12, sustr: 300 }
        ]
        let islr = 0
        for (const t of tramos) {
          if (ingresoGravable <= t.hasta) {
            islr = red(Math.max(0, ingresoGravable * t.pct / 100 - t.sustr * ut))
            break
          }
        }
        monto = islr
        base = ingresoGravable
      } else {
        monto = 0
        base = 0
      }
      break
  }

  return {
    conceptoCodigo: c.codigo,
    conceptoNombre: c.nombre,
    tipo: c.tipo,
    monto: red(monto),
    baseCalculo: base,
    afectaIslr: c.afectaIslr
  }
}

/**
 * Calcula la nómina completa de un empleado (todas sus líneas).
 * Retorna { lineas, totalAsignaciones, totalDeducciones, ingresoGravableIslr, retencionIslr, neto }
 */
export function calcularNominaEmpleado(empleado, conceptos, parametros = {}) {
  const emp = { ...empleadoVacio(), ...empleado }
  const listaConceptos = (conceptos || []).filter(c => c.activo !== false)

  // Primero calculamos asignaciones para saber ingreso gravable
  const asignaciones = []
  let totalAsignaciones = 0

  for (const c of listaConceptos.filter(x => x.tipo === 'asignacion')) {
    const calc = calcularConceptoEmpleado(c, emp, {})
    if (calc.monto > 0) {
      asignaciones.push(calc)
      totalAsignaciones = red(totalAsignaciones + calc.monto)
    }
  }

  // Ingreso gravable ISLR = asignaciones que afectan ISLR + variables
  const ingresoGravable = red(asignaciones
    .filter(a => a.afectaIslr)
    .reduce((s, a) => s + a.monto, 0))

  // Ahora calculamos deducciones (algunas dependen de ingreso gravable)
  const deducciones = []
  let totalDeducciones = 0
  let retencionIslr = 0

  for (const c of listaConceptos.filter(x => x.tipo === 'deduccion')) {
    const calc = calcularConceptoEmpleado(c, emp, {
      ingresoGravable,
      unidadTributaria: num(parametros.unidadTributaria)
    })
    if (calc.monto > 0) {
      deducciones.push(calc)
      totalDeducciones = red(totalDeducciones + calc.monto)
      if (c.codigo === 'ISLR_EMPL' || c.formula === 'islr_trabajador') {
        retencionIslr = calc.monto
      }
    }
  }

  const neto = red(totalAsignaciones - totalDeducciones)

  return {
    lineas: [...asignaciones, ...deducciones],
    totalAsignaciones,
    totalDeducciones,
    ingresoGravableIslr: ingresoGravable,
    retencionIslr,
    neto
  }
}

/**
 * Calcula una nómina completa (cabecera + líneas de todos los empleados activos).
 */
export function calcularNominaCompleta(periodo, empleados, conceptos, parametros = {}) {
  const listaEmpleados = (empleados || []).filter(e => e.activo !== false)
  const fechaHoy = new Date().toISOString().slice(0, 10)

  const lineas = []
  let totalAsignacionesGlobal = 0
  let totalDeduccionesGlobal = 0
  let totalIslrGlobal = 0

  for (const emp of listaEmpleados) {
    const calc = calcularNominaEmpleado(emp, conceptos, parametros)
    const linea = {
      ...nominaLineaVacia(),
      uid: `nlin_${periodo}_${emp.uid}`,
      nominaUid: `nom_${periodo}`,
      empleadoUid: emp.uid,
      empleadoCedula: emp.cedula,
      empleadoNombre: `${emp.nombre} ${emp.apellido}`.trim(),
      cargo: emp.cargo,
      departamento: emp.departamento,
      salarioBase: num(emp.salarioBase),
      salarioIntegral: num(emp.salarioIntegral),
      diasTrabajados: num(emp.diasTrabajados, 30),
      lineas: calc.lineas,
      totalAsignaciones: calc.totalAsignaciones,
      totalDeducciones: calc.totalDeducciones,
      ingresoGravableIslr: calc.ingresoGravableIslr,
      retencionIslr: calc.retencionIslr,
      neto: calc.neto
    }
    lineas.push(linea)

    totalAsignacionesGlobal = red(totalAsignacionesGlobal + calc.totalAsignaciones)
    totalDeduccionesGlobal = red(totalDeduccionesGlobal + calc.totalDeducciones)
    totalIslrGlobal = red(totalIslrGlobal + calc.retencionIslr)
  }

  const nomina = {
    ...nominaVacia(),
    uid: `nom_${periodo}`,
    periodo,
    fechaProceso: fechaHoy,
    estado: 'calculada',
    totalAsignaciones: totalAsignacionesGlobal,
    totalDeducciones: totalDeduccionesGlobal,
    totalNeto: red(totalAsignacionesGlobal - totalDeduccionesGlobal),
    totalIslr: totalIslrGlobal,
    empleadosProcesados: listaEmpleados.length
  }

  return { nomina, lineas }
}

/**
 * Valida un empleado antes de guardar.
 */
export function validarEmpleado(emp) {
  const e = emp || {}
  if (!texto(e.cedula)) return 'La cédula es obligatoria.'
  if (!/^[VE]-\d{7,8}-\d$/.test(e.cedula) && !/^\d{7,8}$/.test(e.cedula)) return 'Formato de cédula inválido (ej. V-12345678-9).'
  if (!texto(e.nombre)) return 'El nombre es obligatorio.'
  if (!texto(e.apellido)) return 'El apellido es obligatorio.'
  if (!texto(e.cargo)) return 'El cargo es obligatorio.'
  if (num(e.salarioBase) <= 0) return 'El salario base debe ser mayor que cero.'
  if (!/^\d{4}-\d{2}$/.test(e.fechaIngreso || '')) return 'Fecha de ingreso inválida (YYYY-MM).'
  return ''
}

/**
 * Valida un concepto de nómina.
 */
export function validarConceptoNomina(c) {
  const o = c || {}
  if (!texto(o.codigo)) return 'El código es obligatorio.'
  if (!texto(o.nombre)) return 'El nombre es obligatorio.'
  if (!['asignacion', 'deduccion'].includes(o.tipo)) return 'Tipo debe ser "asignacion" o "deduccion".'
  if (!['fijo', 'porcentual', 'formula'].includes(o.calculo)) return 'Cálculo inválido.'
  if (o.calculo === 'fijo' && num(o.montoFijo) <= 0) return 'Monto fijo debe ser mayor que cero.'
  if (o.calculo === 'porcentual' && (num(o.porcentaje) <= 0 || num(o.porcentaje) > 100)) return 'Porcentaje debe ser 1-100.'
  return ''
}