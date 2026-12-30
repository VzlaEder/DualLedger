import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cuentaVacio,
  normalizarCuenta,
  validarCuenta,
  calcularCodigoHijo,
  descendientes,
  refrescarJerarquia,
  planAJerarquia,
  gruposDelPlan,
  crearCuenta,
  editarCuenta,
  moverCuenta,
  reordenarCuentas,
  buscarUsos,
  repararReferencias,
  eliminarCuenta,
  filtrarCuentas,
  filasVisiblesArbol,
  hayFiltroActivo,
  exportarCsv,
  exportarXlsx,
  corregirPlan,
  CAMPOS_REFERENCIA,
  COLUMNAS_PLAN,
  MAX_NIVEL
} from '../src/services/planCuentas.js'

// ---------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------

/** Plan mínimo con la forma real: 2 ramas, 5 niveles. */
function planBase() {
  return refrescarJerarquia([
    { codigo: '1', nombre: 'ACTIVO' },
    { codigo: '1.1', nombre: 'ACTIVO CORRIENTE' },
    { codigo: '1.1.1', nombre: 'EFECTIVO Y EQUIVALENTE' },
    { codigo: '1.1.1.01', nombre: 'EFECTIVO Y EQUIVALENTE' },
    { codigo: '1.1.1.01.001', nombre: 'Cajas Y Bancos' },
    { codigo: '6', nombre: 'EGRESOS' },
    { codigo: '6.1', nombre: 'GASTOS' },
    { codigo: '6.1.1', nombre: 'GASTOS DE OPERACION' },
    { codigo: '6.1.1.05', nombre: 'GASTOS ADMINISTRATIVOS' },
    { codigo: '6.1.1.05.008', nombre: 'Publicidad' },
    { codigo: '6.1.1.05.009', nombre: 'Transporte' }
  ])
}

function codigos(cuentas) {
  return cuentas.map((c) => c.codigo)
}

/** Referencias vivas hacia `6.1.1.05.008` y hacia `1.1.1.01.001`. */
function referenciasBase() {
  return {
    articulos: [
      { uid: 'a1', codigo: 'ART-1', centroCostoCompra: '6.1.1.05.008', centroCostoVenta: '' },
      { uid: 'a2', codigo: 'ART-2', centroCostoCompra: '', centroCostoVenta: '6.1.1.05.008' },
      { uid: 'a3', codigo: 'ART-3', centroCostoCompra: '1.1.1.01.001', centroCostoVenta: '' }
    ],
    proveedores: [
      { rif: 'J123', codigoCuenta: '6.1.1.05.008' },
      { rif: 'J456', codigoCuenta: '1.1.1.01.001' }
    ],
    activosFijos: [
      { uid: 'af1', cuentaActivo: '1.1.1.01.001', cuentaDepreciacionAcumulada: '', cuentaGastoDepreciacion: '' }
    ],
    documentosNoFiscales: [
      { uid: 'dnf1', codigoCuenta: '6.1.1.05.008' }
    ]
  }
}

// ---------------------------------------------------------------------
// Normalización y validación
// ---------------------------------------------------------------------

test('cuentaVacio trae los defaults del modelo', () => {
  const c = cuentaVacio()
  assert.equal(c.nivel, 1)
  assert.equal(c.esMovimiento, true)
  assert.equal(c.activa, true)
  assert.equal(c.orden, 0)
  assert.equal(c.naturaleza, 'A')
})

test('normalizarCuenta deriva nivel, padre y grupo desde el código', () => {
  const c = normalizarCuenta({ codigo: '6.1.1.05.008', nombre: 'Publicidad' }, { existentes: planBase() })
  assert.equal(c.nivel, 5)
  assert.equal(c.codigoPadre, '6.1.1.05')
  assert.equal(c.grupo, '6')
  assert.equal(c.grupoNombre, 'EGRESOS', 'el nombre de la raíz se busca en el plan')
  assert.equal(c.esMovimiento, true, 'no tiene hijos')
})

test('normalizarCuenta marca como cabecera a la que sí tiene hijos', () => {
  const c = normalizarCuenta({ codigo: '6.1.1.05', nombre: 'x' }, { existentes: planBase() })
  assert.equal(c.esMovimiento, false, '6.1.1.05 tiene .008 y .009')
})

test('normalizarCuenta deriva la naturaleza por clase', () => {
  assert.equal(normalizarCuenta({ codigo: '1.1.1.01.001' }).naturaleza, 'A')
  assert.equal(normalizarCuenta({ codigo: '6.1.1.05.008' }).naturaleza, 'E')
  assert.equal(normalizarCuenta({ codigo: '4.1.1.01.001' }).naturaleza, 'R')
})

test('validarCuenta devuelve el mensaje o la cadena vacía', () => {
  const existentes = planBase()
  assert.match(validarCuenta({ codigo: '1.1.1.01.001' }, { existentes }), /nombre/)
  assert.match(validarCuenta({ nombre: 'X' }, { existentes }), /código/)
  assert.match(validarCuenta({ codigo: 'abc', nombre: 'X' }, { existentes }), /numérico/)
  assert.match(validarCuenta({ codigo: '9.9.9.9.9.9', nombre: 'X' }, { existentes }), /5 niveles/)
  assert.match(
    validarCuenta({ codigo: '1.1.1.01.001', nombre: 'Duplicada' }, { existentes, esNuevo: true }),
    /Ya existe/
  )
  assert.match(
    validarCuenta({ codigo: '1.9.1', nombre: 'Sin padre' }, { existentes, esNuevo: true }),
    /padre 1.9 no existe/
  )
  assert.equal(validarCuenta({ codigo: '1.1.1.01.002', nombre: 'Nueva' }, { existentes, esNuevo: true }), '')
})

test('validarCuenta permite editar la cuenta en su sitio sin verlo como duplicado', () => {
  const existentes = planBase()
  assert.equal(
    validarCuenta(
      { codigo: '1.1.1.01.001', nombre: 'Cajas y Bancos' },
      { existentes, esNuevo: false, codigoOriginal: '1.1.1.01.001' }
    ),
    '',
    'editar sin cambiar código no debe chocar consigo misma'
  )
})

// ---------------------------------------------------------------------
// calcularCodigoHijo
// ---------------------------------------------------------------------

test('calcularCodigoHijo propone el siguiente libre con el ancho del hermano', () => {
  const existentes = planBase()
  assert.equal(calcularCodigoHijo('1.1.1.01', existentes), '1.1.1.01.002', 'ya existe .001')
  assert.equal(calcularCodigoHijo('6.1.1.05', existentes), '6.1.1.05.010', 'existen .008 y .009')
})

test('calcularCodigoHijo usa el ancho por defecto del nivel cuando no hay hermanos', () => {
  const existentes = planBase()
  assert.equal(calcularCodigoHijo('1.1.1', existentes), '1.1.1.02', 'nivel 4 → 2 dígitos')
  assert.equal(calcularCodigoHijo('6.1.1.09', existentes), '6.1.1.09.001', 'nivel 5 → 3 dígitos')
  assert.equal(calcularCodigoHijo('6.2', existentes), '6.2.1', 'niveles 2-3 → 1 dígito')
})

test('calcularCodigoHijo nunca reutiliza un código ya emitido', () => {
  const existentes = planBase()
  // Con .008, .009 y .011 el siguiente es .012 (no se rellena el
  // hueco .010: reutilizarlo re-enlazaría referencias antiguas).
  const conHueco = [...existentes, { codigo: '6.1.1.05.011', nombre: 'Otro' }]
  assert.equal(calcularCodigoHijo('6.1.1.05', conHueco), '6.1.1.05.012')
  assert.equal(calcularCodigoHijo('', existentes), '7', 'la última raíz es 6')
})

// ---------------------------------------------------------------------
// Jerarquía
// ---------------------------------------------------------------------

test('descendientes devuelve la rama entera sin incluir la raíz', () => {
  const plan = planBase()
  const rama = descendientes(plan, '6.1.1.05')
  assert.deepEqual(codigos(rama), ['6.1.1.05.008', '6.1.1.05.009'])
  assert.deepEqual(descendientes(plan, '1.1.1.01.001'), [], 'una hoja no tiene descendientes')
  assert.equal(descendientes(plan, '6.1.1').length, 3)
})

test('refrescarJerarquia recalcula los campos derivados', () => {
  const plan = planBase().map((c) => ({ ...c, esMovimiento: true, grupoNombre: '', nivel: 0 }))
  const refrescado = refrescarJerarquia(plan)
  const cabecera = refrescado.find((c) => c.codigo === '6.1.1.05')
  assert.equal(cabecera.esMovimiento, false, 'vuelve a detectar que tiene hijos')
  assert.equal(cabecera.nivel, 4)
  assert.equal(cabecera.grupoNombre, 'EGRESOS')
})

test('planAJerarquia convierte la lista plana en árbol ordenado', () => {
  const arbol = planAJerarquia(planBase())
  assert.deepEqual(arbol.map((n) => n.codigo), ['1', '6'])
  assert.deepEqual(arbol[0].hijos.map((n) => n.codigo), ['1.1'])
  assert.deepEqual(arbol[1].hijos[0].hijos[0].hijos.map((n) => n.codigo), ['6.1.1.05'])
  assert.equal(arbol[1].hijos[0].hijos[0].hijos[0].hijos.length, 2)
  // No muta la entrada: los nodos son copias con `hijos`.
  assert.equal(arbol[0].hijos, arbol[0].hijos)
  assert.ok(!('hijos' in planBase()[0]), 'la lista plana no gana la propiedad hijos')
})

test('gruposDelPlan lista las raíces', () => {
  assert.deepEqual(gruposDelPlan(planBase()), [
    { codigo: '1', nombre: 'ACTIVO' },
    { codigo: '6', nombre: 'EGRESOS' }
  ])
})

// ---------------------------------------------------------------------
// crearCuenta
// ---------------------------------------------------------------------

test('crearCuenta sugiere el código bajo el padre indicado', () => {
  const plan = planBase()
  const r = crearCuenta(plan, { codigoPadre: '1.1.1.01', nombre: 'Anticipo Proveedor' })

  assert.equal(r.ok, true, r.error)
  assert.equal(r.cuenta.codigo, '1.1.1.01.002')
  assert.equal(r.cuenta.nivel, 5)
  assert.equal(r.cuenta.codigoPadre, '1.1.1.01')
  assert.equal(r.cuenta.orden, 1, 'va después de .001')
  assert.equal(r.cuentas.length, plan.length + 1)
})

test('crearCuenta vuelve cabecera a la cuenta padre que era hoja', () => {
  // Plan aparte: aquí `6.1.1.09` NO tiene hijos (es hoja).
  const plan = refrescarJerarquia([
    { codigo: '6', nombre: 'EGRESOS' },
    { codigo: '6.1', nombre: 'GASTOS' },
    { codigo: '6.1.1', nombre: 'GASTOS DE OPERACION' },
    { codigo: '6.1.1.09', nombre: 'OTROS GASTOS' }
  ])
  assert.equal(plan.find((c) => c.codigo === '6.1.1.09').esMovimiento, true, 'empieza como hoja')

  const r = crearCuenta(plan, { codigoPadre: '6.1.1.09', nombre: 'Nueva' })
  assert.equal(r.ok, true, r.error)
  assert.equal(r.cuentas.find((c) => c.codigo === '6.1.1.09').esMovimiento, false, 'ya tiene una hija')
  assert.equal(r.cuenta.codigo, '6.1.1.09.001')
})

test('crearCuenta no muta la lista de entrada', () => {
  const plan = planBase()
  const copia = JSON.parse(JSON.stringify(plan))
  crearCuenta(plan, { codigoPadre: '1.1.1.01', nombre: 'X' })
  assert.deepEqual(plan, copia)
})

test('crearCuenta rechaza código duplicado y no añade nada', () => {
  const plan = planBase()
  const r = crearCuenta(plan, { codigo: '1.1.1.01.001', nombre: 'Duplicada' })
  assert.equal(r.ok, false)
  assert.match(r.error, /Ya existe/)
  assert.equal(r.cuentas.length, plan.length)
})

test('crearCuenta acepta un código escrito a mano', () => {
  const r = crearCuenta(planBase(), { codigo: '6.1.1.05.020', nombre: 'Personalizada' })
  assert.equal(r.ok, true, r.error)
  assert.equal(r.cuenta.codigo, '6.1.1.05.020')
  assert.equal(r.cuenta.codigoPadre, '6.1.1.05')
})

// ---------------------------------------------------------------------
// editarCuenta
// ---------------------------------------------------------------------

test('editarCuenta cambia datos sin tocar el código (DEC-1)', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '6.1.1.05.008', { nombre: 'Publicidad y Propaganda', naturaleza: 'E' })

  assert.equal(r.ok, true, r.error)
  assert.equal(r.cuenta.codigo, '6.1.1.05.008', 'la identidad no cambia')
  assert.equal(r.cuenta.nombre, 'Publicidad y Propaganda')
  assert.equal(r.cuentas.length, plan.length)
})

test('editarCuenta valida los cambios y rechaza los inválidos', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '6.1.1.05.008', { nombre: '' })
  assert.equal(r.ok, false)
  assert.match(r.error, /nombre/)
})

test('editarCuenta con código distinto reapadrona (misma máquina que Mover a…)', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '6.1.1.05.008', { codigo: '1.1.1.01.008' })

  assert.equal(r.ok, true, r.error)
  assert.ok(!codigos(r.cuentas).includes('6.1.1.05.008'))
  assert.ok(codigos(r.cuentas).includes('1.1.1.01.008'))
  assert.equal(r.cambios.length, 1)
})

test('editarCuenta sobre una cuenta inexistente falla sin romper', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '9.9.9', { nombre: 'X' })
  assert.equal(r.ok, false)
  assert.match(r.error, /No existe/)
  assert.equal(r.cuentas.length, plan.length)
})

test('editarCuenta rechaza editar una cuenta cabecera (inmutable)', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '6.1.1.05', { nombre: 'NOMBRE NUEVO' })

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida')
  assert.match(r.error, /inmutable/)
  assert.equal(
    r.cuentas.find((c) => c.codigo === '6.1.1.05').nombre,
    'GASTOS ADMINISTRATIVOS',
    'el nombre original no cambia'
  )
})

test('editarCuenta rechaza reapadronar una cuenta cabecera', () => {
  const plan = planBase()
  const r = editarCuenta(plan, '6.1.1.05', { codigo: '1.1.1.05' })

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida')
  assert.deepEqual(codigos(r.cuentas), codigos(plan))
})

// ---------------------------------------------------------------------
// moverCuenta — cascada de códigos
// ---------------------------------------------------------------------

test('moverCuenta recoloca la cuenta bajo el nuevo padre conservando su segmento', () => {
  const plan = planBase()
  const r = moverCuenta(plan, { codigo: '6.1.1.05.008', nuevoPadre: '1.1.1.01' })

  assert.equal(r.ok, true, r.error)
  assert.ok(codigos(r.cuentas).includes('1.1.1.01.008'))
  assert.ok(!codigos(r.cuentas).includes('6.1.1.05.008'))

  const movida = r.cuentas.find((c) => c.codigo === '1.1.1.01.008')
  assert.equal(movida.nombre, 'Publicidad', 'conserva el nombre')
  assert.equal(movida.codigoPadre, '1.1.1.01')
  assert.equal(movida.nivel, 5)
  assert.equal(movida.grupo, '1', 'cambia de grupo contable')
  assert.equal(movida.grupoNombre, 'ACTIVO')
  assert.deepEqual(r.cambios, [{ desde: '6.1.1.05.008', hasta: '1.1.1.01.008' }])
})

test('moverCuenta rechaza mover una cuenta cabecera (inmutable)', () => {
  const plan = planBase()
  const r = moverCuenta(plan, { codigo: '6.1.1.05', nuevoPadre: '1.1.1' })

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida')
  assert.match(r.error, /inmutable/)
  assert.deepEqual(codigos(r.cuentas), codigos(plan), 'no cambia nada')
})

test('moverCuenta actualiza esMovimiento de los padres de origen y destino', () => {
  const plan = refrescarJerarquia([
    ...planBase().map(({ codigo, nombre }) => ({ codigo, nombre })),
    { codigo: '1.2', nombre: 'OTROS ACTIVOS' }
  ])
  // Se mueve una HOJA (las cabeceras son inmutables): 1.1.1.01
  // pierde su única subcuenta y 1.2 gana una.
  const r = moverCuenta(plan, { codigo: '1.1.1.01.001', nuevoPadre: '1.2' })

  assert.equal(r.ok, true, r.error)
  // El origen (1.1.1.01) queda sin hijos → pasa a hoja.
  assert.equal(r.cuentas.find((c) => c.codigo === '1.1.1.01').esMovimiento, true)
  // El destino (1.2) gana subcuenta → pasa a cabecera.
  assert.equal(r.cuentas.find((c) => c.codigo === '1.2').esMovimiento, false)
})

test('moverCuenta rechaza colgarse de un descendiente (ciclo)', () => {
  const plan = planBase()
  const r = moverCuenta(plan, { codigo: '6.1.1', nuevoPadre: '6.1.1.05' })

  assert.equal(r.ok, false)
  assert.match(r.error, /descendientes/)
  assert.equal(r.cuentas.length, plan.length, 'no cambia nada')
})

test('moverCuenta rechaza superar los 5 niveles', () => {
  const plan = planBase()
  const r = moverCuenta(plan, { codigo: '6.1.1.05', nuevoPadre: '1.1.1.01' })

  assert.equal(r.ok, false)
  assert.match(r.error, /5 niveles/)
  assert.equal(MAX_NIVEL, 5)
})

test('moverCuenta rechaza chocar con una cuenta existente ajena a la rama', () => {
  const plan = refrescarJerarquia([
    ...planBase().map(({ codigo, nombre }) => ({ codigo, nombre })),
    { codigo: '1.1.1.01.008', nombre: 'Ocupada' }
  ])
  const r = moverCuenta(plan, { codigo: '6.1.1.05.008', nuevoPadre: '1.1.1.01' })

  assert.equal(r.ok, false)
  assert.match(r.error, /chocaría/)
})

test('moverCuenta rechaza un padre inexistente y una cuenta inexistente', () => {
  const plan = planBase()
  assert.equal(moverCuenta(plan, { codigo: '6.1.1.05.008', nuevoPadre: '9.9' }).ok, false)
  assert.equal(moverCuenta(plan, { codigo: '9.9.9', nuevoPadre: '1.1' }).ok, false)
})

test('moverCuenta no permite bajar una subcuenta a la raíz', () => {
  const plan = planBase()
  const r = moverCuenta(plan, { codigo: '6.1.1.05.008', nuevoPadre: '' })
  assert.equal(r.ok, false)
  assert.match(r.error, /nivel 1/)
})

test('moverCuenta no muta la lista de entrada', () => {
  const plan = planBase()
  const copia = JSON.parse(JSON.stringify(plan))
  moverCuenta(plan, { codigo: '6.1.1.05.008', nuevoPadre: '1.1.1.01' })
  assert.deepEqual(plan, copia)
})

// ---------------------------------------------------------------------
// reordenarCuentas (DEC-1: `orden`, no el código)
// ---------------------------------------------------------------------

test('reordenarCuentas cambia el orden entre hermanos sin tocar códigos', () => {
  const plan = planBase()
  const r = reordenarCuentas(plan, '6.1.1.05.009', 0)

  assert.equal(r.ok, true, r.error)
  const hermanos = r.cuentas
    .filter((c) => c.codigoPadre === '6.1.1.05')
    .sort((a, b) => a.orden - b.orden)
  assert.deepEqual(hermanos.map((c) => c.codigo), ['6.1.1.05.009', '6.1.1.05.008'])
  assert.deepEqual(codigos(r.cuentas).sort(), codigos(plan).sort(), 'ningún código cambió')
  assert.equal(r.cambios.length, 0, 'no hay reapadronar')
})

test('reordenarCuentas respeta los límites de la posición', () => {
  const plan = planBase()
  const r = reordenarCuentas(plan, '6.1.1.05.008', 99)
  const hermanos = r.cuentas
    .filter((c) => c.codigoPadre === '6.1.1.05')
    .sort((a, b) => a.orden - b.orden)
  assert.deepEqual(hermanos.map((c) => c.codigo), ['6.1.1.05.009', '6.1.1.05.008'], 'va al final')
})

test('reordenarCuentas rechaza reordenar una cuenta cabecera (inmutable)', () => {
  const plan = planBase()
  const r = reordenarCuentas(plan, '6.1.1.05', 0)

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida')
  assert.deepEqual(codigos(r.cuentas), codigos(plan), 'no cambia nada')
})

// ---------------------------------------------------------------------
// Referencias: buscarUsos y repararReferencias
// ---------------------------------------------------------------------

test('buscarUsos agrupa por tabla y campo', () => {
  const usos = buscarUsos(referenciasBase(), ['6.1.1.05.008'])
  const porclave = usos.map((u) => `${u.tabla}.${u.campo}=${u.codigo}`).sort()

  assert.deepEqual(porclave, [
    'articulos.centroCostoCompra=6.1.1.05.008',
    'articulos.centroCostoVenta=6.1.1.05.008',
    'documentosNoFiscales.codigoCuenta=6.1.1.05.008',
    'proveedores.codigoCuenta=6.1.1.05.008'
  ])

  const compra = usos.find((u) => u.tabla === 'articulos' && u.campo === 'centroCostoCompra')
  assert.equal(compra.cantidad, 1)
  assert.deepEqual(compra.ejemplos, ['a1'])
})

test('buscarUsos con varias cuentas no mezcla las que no interesan', () => {
  const usos = buscarUsos(referenciasBase(), ['1.1.1.01.001'])
  assert.equal(usos.length, 3, 'artículo a3, proveedor J456 y activo af1')
  assert.ok(!usos.some((u) => u.codigo === '6.1.1.05.008'))
})

test('repararReferencias reescribe solo los campos afectados', () => {
  const cambios = [{ desde: '6.1.1.05.008', hasta: '1.1.1.01.008' }]
  const { referencias, reparaciones, porTabla } = repararReferencias(cambios, referenciasBase())

  assert.equal(reparaciones, 4, 'a1, a2, J1 y dnf1')
  assert.deepEqual(porTabla, {
    articulos: 2,
    proveedores: 1,
    activosFijos: 0,
    documentosNoFiscales: 1
  })

  assert.equal(referencias.articulos[0].centroCostoCompra, '1.1.1.01.008')
  assert.equal(referencias.articulos[1].centroCostoVenta, '1.1.1.01.008')
  assert.equal(referencias.proveedores[0].codigoCuenta, '1.1.1.01.008')
  assert.equal(referencias.documentosNoFiscales[0].codigoCuenta, '1.1.1.01.008')

  // Las que no apuntaban al código viejo quedan intactas.
  assert.equal(referencias.articulos[2].centroCostoCompra, '1.1.1.01.001')
  assert.equal(referencias.proveedores[1].codigoCuenta, '1.1.1.01.001')
  assert.equal(referencias.activosFijos[0].cuentaActivo, '1.1.1.01.001')
})

test('repararReferencias sin cambios devuelve la entrada tal cual', () => {
  const refs = referenciasBase()
  const r = repararReferencias([], refs)
  assert.equal(r.reparaciones, 0)
  assert.equal(r.referencias, refs, 'misma referencia, sin copia inútil')
})

test('repararReferencias no muta la entrada', () => {
  const refs = referenciasBase()
  const copia = JSON.parse(JSON.stringify(refs))
  repararReferencias([{ desde: '6.1.1.05.008', hasta: 'x' }], refs)
  assert.deepEqual(refs, copia)
})

test('CAMPOS_REFERENCIA cubre las 4 tablas del §4', () => {
  assert.deepEqual(Object.keys(CAMPOS_REFERENCIA).sort(), [
    'activosFijos',
    'articulos',
    'documentosNoFiscales',
    'proveedores'
  ])
  assert.deepEqual(CAMPOS_REFERENCIA.articulos, ['centroCostoCompra', 'centroCostoVenta'])
})

// ---------------------------------------------------------------------
// eliminarCuenta — guardas del §4
// ---------------------------------------------------------------------

test('eliminarCuenta rechaza eliminar una cuenta cabecera (inmutable)', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05'])

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida')
  assert.match(r.error, /inmutable/)
  assert.equal(r.cuentas.length, plan.length)
})

test('eliminarCuenta rechaza el borrado en cascada de una cabecera', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05', '6.1.1.05.008', '6.1.1.05.009'])

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'cabecera_protegida', 'ni siquiera con las subcuentas en el lote')
  assert.equal(r.cuentas.length, plan.length, 'no borra nada')
})

test('eliminarCuenta rechaza si está referenciada y no se indica qué hacer', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05.008'], { referencias: referenciasBase() })

  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'referenciada')
  assert.ok(r.usos.length > 0)
  assert.ok(r.usos.some((u) => u.tabla === 'articulos'))
  assert.equal(r.cuentas.length, plan.length)
})

test('eliminarCuenta con reasignarA mueve las referencias a otra cuenta', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05.008'], {
    referencias: referenciasBase(),
    reasignarA: '1.1.1.01.001'
  })

  assert.equal(r.ok, true, r.error)
  assert.ok(!codigos(r.cuentas).includes('6.1.1.05.008'))
  assert.equal(r.referencias.articulos[0].centroCostoCompra, '1.1.1.01.001')
  assert.equal(r.referencias.proveedores[0].codigoCuenta, '1.1.1.01.001')
  assert.equal(r.referencias.articulos[2].centroCostoCompra, '1.1.1.01.001', 'ya apuntaba ahí')
})

test('eliminarCuenta con limpiar vacía las referencias', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05.008'], { referencias: referenciasBase(), limpiar: true })

  assert.equal(r.ok, true, r.error)
  assert.equal(r.referencias.articulos[0].centroCostoCompra, '')
  assert.equal(r.referencias.articulos[1].centroCostoVenta, '')
  assert.equal(r.referencias.proveedores[0].codigoCuenta, '')
  assert.equal(r.referencias.articulos[2].centroCostoCompra, '1.1.1.01.001', 'las ajenas no se tocan')
})

test('eliminarCuenta valida la cuenta destino de la reasignación', () => {
  const plan = planBase()
  const refs = referenciasBase()
  assert.match(
    eliminarCuenta(plan, ['6.1.1.05.008'], { referencias: refs, reasignarA: '9.9.9' }).error,
    /no existe/
  )
  assert.match(
    eliminarCuenta(plan, ['6.1.1.05.008'], { referencias: refs, reasignarA: '6.1.1.05.008' }).error,
    /no puede ser una de las que se eliminan/
  )
})

test('eliminarCuenta sin referencias ni hijos borra directamente', () => {
  const plan = planBase()
  const r = eliminarCuenta(plan, ['6.1.1.05.009'])
  assert.equal(r.ok, true, r.error)
  assert.ok(!codigos(r.cuentas).includes('6.1.1.05.009'))
  assert.equal(r.cuentas.length, plan.length - 1)
})

test('eliminarCuenta sin objetivos falla con mensaje claro', () => {
  const r = eliminarCuenta(planBase(), [])
  assert.equal(r.ok, false)
  assert.match(r.error, /No hay cuentas/)
})

// ---------------------------------------------------------------------
// filtrarCuentas
// ---------------------------------------------------------------------

test('filtrarCuentas aplica búsqueda, nivel, grupo y estado', () => {
  const plan = planBase()

  assert.equal(filtrarCuentas(plan, { busqueda: 'public' }).length, 1)
  assert.equal(filtrarCuentas(plan, { busqueda: '6.1.1' }).length, 4)
  assert.equal(filtrarCuentas(plan, { nivel: 5 }).length, 3)
  assert.equal(filtrarCuentas(plan, { grupo: '1' }).length, 5)
  assert.equal(filtrarCuentas(plan, { soloMovimiento: true }).length, 3)
  assert.equal(filtrarCuentas(plan, {}).length, plan.length, 'sin filtros lo devuelve todo')
})

test('filtrarCuentas distingue inactivas', () => {
  const plan = planBase().map((c) => ({ ...c, activa: c.codigo !== '6.1.1.05.009' }))

  assert.equal(filtrarCuentas(plan, { soloInactivas: true }).length, 1)
  assert.equal(filtrarCuentas(plan, { ocultarInactivas: true }).length, plan.length - 1)
  assert.equal(filtrarCuentas(plan, {}).length, plan.length, 'por defecto se ven todas (auditoría)')
})

// ---------------------------------------------------------------------
// filasVisiblesArbol — árbol colapsable de la vista
// ---------------------------------------------------------------------

test('filasVisiblesArbol sin filtros y sin expandir muestra solo las raíces', () => {
  const filas = filasVisiblesArbol(planBase())
  assert.deepEqual(filas.map((f) => f.codigo), ['1', '6'])
  assert.ok(filas.every((f) => f.coincide && f.profundidad === 1))
})

test('filasVisiblesArbol desciende solo por las ramas abiertas', () => {
  const plan = planBase()

  // Las raíces siempre se ven; solo desciende la rama abierta.
  const una = filasVisiblesArbol(plan, { expandidos: new Set(['1']) })
  assert.deepEqual(una.map((f) => f.codigo), ['1', '1.1', '6'])

  const dos = filasVisiblesArbol(plan, { expandidos: new Set(['1', '1.1']) })
  assert.deepEqual(dos.map((f) => f.codigo), ['1', '1.1', '1.1.1', '6'])

  // Abrir 6.1 sin abrir 6 no muestra nada de esa rama.
  const cerrada = filasVisiblesArbol(plan, { expandidos: new Set(['6.1']) })
  assert.deepEqual(cerrada.map((f) => f.codigo), ['1', '6'])
})

test('filasVisiblesArbol con búsqueda arma la ruta hasta las coincidencias', () => {
  const plan = planBase()
  const filas = filasVisiblesArbol(plan, { filtros: { busqueda: 'publicidad' } })

  assert.deepEqual(filas.map((f) => f.codigo), ['6', '6.1', '6.1.1', '6.1.1.05', '6.1.1.05.008'])
  const contexto = filas.filter((f) => !f.coincide).map((f) => f.codigo)
  assert.deepEqual(contexto, ['6', '6.1', '6.1.1', '6.1.1.05'], 'los padres son contexto')
  assert.ok(filas.find((f) => f.codigo === '6.1.1.05.008').coincide)
  // El hermano .009 (Transporte) no coincide y no tiene hijos → fuera.
  assert.ok(!filas.some((f) => f.codigo === '6.1.1.05.009'))
})

test('filasVisiblesArbol con búsqueda no despliega hijos de una coincidencia', () => {
  const plan = planBase()
  const filas = filasVisiblesArbol(plan, { filtros: { busqueda: 'efectivo' } })

  // Coinciden 1.1.1 y 1.1.1.01 (nombre); su hijo .001 "Cajas Y
  // Bancos" no y la raíz queda como contexto.
  assert.deepEqual(filas.map((f) => f.codigo), ['1', '1.1', '1.1.1', '1.1.1.01'])
  assert.ok(filas.find((f) => f.codigo === '1.1.1.01').coincide)
  assert.ok(!filas.find((f) => f.codigo === '1').coincide, 'la raíz es contexto')
  assert.ok(!filas.some((f) => f.codigo === '1.1.1.01.001'), 'el hijo no coincide')
})

test('filasVisiblesArbol con filtro de nivel deja los padres como contexto', () => {
  const plan = planBase()
  const filas = filasVisiblesArbol(plan, { filtros: { nivel: '5' } })

  // El planBase completo: todas las hojas + su ruta (11 cuentas),
  // sin depender del estado de expansión.
  assert.equal(filas.length, plan.length)
  assert.ok(filas.every((f) => !f.coincide || f.nivel === 5))
  assert.ok(filas.filter((f) => !f.coincide).every((f) => f.nivel < 5))
})

test('filasVisiblesArbol ignora la expansión cuando hay filtros', () => {
  const plan = planBase()
  const sinAbrir = filasVisiblesArbol(plan, { filtros: { busqueda: 'publicidad' } })
  const conAbiertas = filasVisiblesArbol(plan, {
    expandidos: new Set(['1']),
    filtros: { busqueda: 'publicidad' }
  })
  assert.deepEqual(conAbiertas.map((f) => f.codigo), sinAbrir.map((f) => f.codigo))
})

test('filasVisiblesArbol sin coincidencias devuelve vacío', () => {
  const filas = filasVisiblesArbol(planBase(), { filtros: { busqueda: 'zzz-no-existe' } })
  assert.deepEqual(filas, [])
})

test('hayFiltroActivo detecta si hay algún filtro de la vista', () => {
  assert.equal(hayFiltroActivo({}), false)
  assert.equal(hayFiltroActivo({ busqueda: '  ' }), false, 'espacios no son filtro')
  assert.equal(hayFiltroActivo({ busqueda: 'x' }), true)
  assert.equal(hayFiltroActivo({ nivel: '' }), false)
  assert.equal(hayFiltroActivo({ nivel: '3' }), true)
  assert.equal(hayFiltroActivo({ grupo: '6' }), true)
  assert.equal(hayFiltroActivo({ soloMovimiento: true }), true)
  assert.equal(hayFiltroActivo({ soloInactivas: true }), true)
})

// ---------------------------------------------------------------------
// Exportación
// ---------------------------------------------------------------------

test('exportarCsv respeta la convención del repo (BOM, ; y comillas)', () => {
  const csv = exportarCsv(planBase())

  assert.ok(csv.startsWith('\uFEFF'), 'BOM para que Excel lea UTF-8')
  assert.ok(csv.includes('\r\n'), 'fin de línea Windows')
  assert.ok(csv.includes(`"${COLUMNAS_PLAN.join('";"')}"`), 'cabecera con las columnas del plan')
  assert.ok(csv.includes('"6.1.1.05.008";"Publicidad"'), 'fila de datos')

  const lineas = csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean)
  assert.equal(lineas.length, planBase().length + 1, 'cabecera + una fila por cuenta')
})

test('exportarCsv escapa las comillas dobles', () => {
  const plan = refrescarJerarquia([{ codigo: '1', nombre: 'Dice "hola"' }])
  const csv = exportarCsv(plan)
  assert.ok(csv.includes('"Dice ""hola"""'))
})

test('exportarCsv con soloRama exporta solo esa rama', () => {
  const csv = exportarCsv(planBase(), { soloRama: '6.1.1.05' })
  const lineas = csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean)

  assert.equal(lineas.length, 4, 'cabecera + 6.1.1.05 + .008 + .009')
  assert.ok(csv.includes('"6.1.1.05"'))
  assert.ok(!csv.includes('"1. ACTIVO"') && !csv.includes('"ACTIVO"'), 'no arrastra otras ramas')
})

test('exportarXlsx devuelve un buffer no vacío', () => {
  const buf = exportarXlsx(planBase())
  assert.ok(buf instanceof ArrayBuffer, 'ArrayBuffer listo para descargar')
  assert.ok(buf.byteLength > 100, `demasiado pequeño: ${buf.byteLength}`)
  // La firma de un .xlsx es el ZIP "PK".
  const firma = new Uint8Array(buf.slice(0, 2))
  assert.equal(String.fromCharCode(firma[0], firma[1]), 'PK')
})

// ---------------------------------------------------------------------
// corregirPlan (re-exportado desde importAccounts)
// ---------------------------------------------------------------------

test('planCuentas re-exporta corregirPlan', () => {
  assert.equal(typeof corregirPlan, 'function')
})

test('corregirPlan aplica Tier 1 (erratas) sin tocar códigos', () => {
  const crudas = [
    { codigo: '1', nombre: 'ACTIVO' },
    { codigo: '1.1', nombre: 'ACTIVO CORRIENTE' },
    { codigo: '1.1.1', nombre: 'EFECTIVO' },
    { codigo: '1.1.1.01', nombre: 'EFECTIVO' },
    { codigo: '1.1.1.01.002', nombre: 'Utencilios' },
    { codigo: '6', nombre: 'EGRESOS' },
    { codigo: '6.1', nombre: 'GASTOS' },
    { codigo: '6.1.1', nombre: 'GASTOS DE OPERACION' },
    { codigo: '6.1.1.01', nombre: 'GASTOS DEL PERSONAL' },
    { codigo: '6.1.1.01.026', nombre: 'Dias Adionales Vacaciones Basicas' }
  ]

  const { cuentas, cambios } = corregirPlan(crudas, { aplicarTier2: false })

  assert.equal(cuentas.find((c) => c.codigo === '1.1.1.01.002').nombre, 'Utensilios')
  assert.equal(
    cuentas.find((c) => c.codigo === '6.1.1.01.026').nombre,
    'Días Adicionales Vacaciones Básicas'
  )
  assert.equal(cambios.tier1.length, 2)
  assert.equal(cambios.tier2.movidas.length, 0, 'aplicarTier2:false no mueve nada')
  assert.ok(codigos(cuentas).includes('1.1.1.01.002'), 'el código no cambió')
})
