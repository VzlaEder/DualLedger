import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PESTANAS_ARTICULO,
  TIPOS_ARTICULO,
  aplicarConfigAlArticulo,
  articuloVacio,
  articulosDesdeCuentas,
  codigoArticulo,
  configDesdePlan,
  filtrarArticulos,
  normalizarArticulo,
  valoresUnicos,
  validarArticulo
} from '../src/services/articulos.js'

test('articuloVacio trae los valores del manual', () => {
  const a = articuloVacio()
  assert.equal(a.tipo, 'Servicio')
  assert.equal(a.iva, 'No aplica')
  assert.equal(a.factorConversion, 1)
  assert.equal(a.precioVenta, 0)
  assert.equal(a.centroCostoCompra, '')
})

test('TIPOS_ARTICULO y pestañas coinciden con las capturas', () => {
  assert.deepEqual(TIPOS_ARTICULO, ['Producto', 'Servicio'])
  assert.deepEqual(PESTANAS_ARTICULO.map(p => p.label), [
    'Producto', 'Análisis', 'Productos Compuestos', 'Lista de Precios', 'Avanzado'
  ])
})

test('codigoArticulo genera códigos de 8 dígitos', () => {
  assert.equal(codigoArticulo(0), '00000001')
  assert.equal(codigoArticulo(41), '00000042')
})

test('normalizarArticulo limpia texto y números', () => {
  const a = normalizarArticulo({
    codigo: '  ART-001 ',
    descripcion: '  Servicio de mantenimiento  ',
    nombre: ' Mantenimiento ',
    tipo: 'Producto',
    paraVenta: true,
    iva: '16%',
    grupoArticulos: ' Servicios ',
    presentacionModelo: ' Unidad ',
    almacenInicial: ' Principal ',
    medida: ' Und ',
    factorConversion: '2.5',
    marca: ' GENÉRICA ',
    precioVenta: '125.567',
    stockMaximo: '10.9',
    stockMinimo: '2',
    existencia: '7.456',
    centroCostoVenta: ' 4.1.01 ',
    centroCostoCompra: ' 5.1.01 '
  })

  assert.equal(a.codigo, 'ART-001')
  assert.equal(a.descripcion, 'Servicio de mantenimiento')
  assert.equal(a.nombre, 'Mantenimiento')
  assert.equal(a.tipo, 'Producto')
  assert.equal(a.paraVenta, true)
  assert.equal(a.iva, '16%')
  assert.equal(a.grupoArticulos, 'Servicios')
  assert.equal(a.presentacionModelo, 'Unidad')
  assert.equal(a.almacenInicial, 'Principal')
  assert.equal(a.medida, 'Und')
  assert.equal(a.factorConversion, 2.5)
  assert.equal(a.marca, 'GENÉRICA')
  assert.equal(a.precioVenta, 125.57)
  assert.equal(a.stockMaximo, 10.9)
  assert.equal(a.stockMinimo, 2)
  assert.equal(a.existencia, 7.46)
  assert.equal(a.centroCostoVenta, '4.1.01')
  assert.equal(a.centroCostoCompra, '5.1.01')
})

test('normalizarArticulo corrige valores inválidos', () => {
  const a = normalizarArticulo({ tipo: 'Raro', iva: '30%', precioVenta: -4, factorConversion: 0 })
  assert.equal(a.tipo, 'Servicio')
  assert.equal(a.iva, 'No aplica')
  assert.equal(a.precioVenta, 0)
  assert.equal(a.factorConversion, 1)
})

test('validarArticulo exige código y descripción y evita duplicados', () => {
  const valido = { codigo: 'A-1', nombre: 'Papel' }
  assert.equal(validarArticulo(valido), '')
  assert.match(validarArticulo({ ...valido, codigo: '' }), /código/)
  assert.match(validarArticulo({ ...valido, nombre: '' }), /descripción/)
  assert.match(
    validarArticulo(valido, { existentes: [{ codigo: 'A-1' }] }),
    /Ya existe/
  )
})

test('filtrarArticulos aplica los cinco filtros del manual', () => {
  const articulos = [
    { codigo: '1', nombre: 'Inventario de Mercancía', grupoArticulos: 'Activo', presentacionModelo: 'Caja', almacenInicial: 'Principal', medida: 'Und', tipo: 'Servicio', marca: 'X' },
    { codigo: '2', nombre: 'Iva Retenido', grupoArticulos: 'Pasivo', presentacionModelo: 'Unidad', almacenInicial: 'Secundario', medida: 'Kg', tipo: 'Producto', marca: 'Y' }
  ]
  assert.equal(filtrarArticulos(articulos, { busqueda: 'inventario' }).length, 1)
  assert.equal(filtrarArticulos(articulos, { articulo: 'Iva' }).length, 1)
  assert.equal(filtrarArticulos(articulos, { grupoArticulos: 'Activo' }).length, 1)
  assert.equal(filtrarArticulos(articulos, { presentacionModelo: 'Caja' }).length, 1)
  assert.equal(filtrarArticulos(articulos, { almacenInicial: 'Secundario' }).length, 1)
  assert.equal(filtrarArticulos(articulos, { medida: 'Kg' }).length, 1)
})

test('valoresUnicos devuelve opciones ordenadas para los filtros', () => {
  assert.deepEqual(valoresUnicos([{ medida: 'Kg' }, { medida: 'Und' }, { medida: 'Kg' }], 'medida'), ['Kg', 'Und'])
})

test('articulosDesdeCuentas importa el plan de cuentas una sola vez', () => {
  const cuentas = [
    { codigo: '1.1.1.01.004', nombre: 'Inventario De Mercancía', esMovimiento: true },
    { codigo: '1.1.1.01.005', nombre: 'Iva Retenido Por Terceros', esMovimiento: true },
    { codigo: '1.1.1.01.004', nombre: 'Inventario De Mercancía', esMovimiento: true }
  ]
  const nuevos = articulosDesdeCuentas(cuentas, [{ codigo: '1.1.1.01.005' }])
  assert.equal(nuevos.length, 1)
  assert.equal(nuevos[0].codigo, '1.1.1.01.004')
  assert.equal(nuevos[0].nombre, 'Inventario De Mercancía')
  assert.equal(nuevos[0].tipo, 'Servicio')
  assert.equal(nuevos[0].centroCostoCompra, '1.1.1.01.004')
})

// ------------------------------------------------------------
// Fase 5 · Herencia de config desde el plan (DEC-2)
// ------------------------------------------------------------

function planConConfig() {
  return [
    { codigo: '5', nombre: 'Costos Y Gastos', config: { tipo: 'Producto', iva: '16%', paraVenta: true } },
    { codigo: '5.1', nombre: 'Costos De Ventas', config: null },
    { codigo: '5.1.1', nombre: 'Costo De La Mercancía Vendida', config: { grupoArticulos: 'MATERIA PRIMA' } },
    { codigo: '5.1.1.01.002', nombre: 'Mercancía Vendida', config: null },
    { codigo: '1', nombre: 'Activo', config: null }
  ]
}

test('configDesdePlan devuelve la config de la propia cuenta', () => {
  const r = configDesdePlan('5.1.1', planConConfig())
  assert.equal(r.origen, '5.1.1')
  assert.equal(r.nombre, 'Costo De La Mercancía Vendida')
  assert.equal(r.heredado, false)
  assert.deepEqual(r.config, { grupoArticulos: 'MATERIA PRIMA' })
})

test('configDesdePlan sube por la cadena de padres (herencia hacia arriba)', () => {
  const r = configDesdePlan('5.1.1.01.002', planConConfig())
  assert.equal(r.origen, '5.1.1')
  assert.equal(r.heredado, true)
  assert.equal(r.config.grupoArticulos, 'MATERIA PRIMA')
  // No arrastra la config del nivel superior (5.1.1 manda).
  assert.equal(r.config.tipo, undefined)
})

test('configDesdePlan devuelve null cuando ningún nivel tiene config', () => {
  const cuentas = [
    { codigo: '1', nombre: 'Activo', config: null },
    { codigo: '1.1', nombre: 'Circulante' }
  ]
  assert.equal(configDesdePlan('1.1', cuentas), null)
  assert.equal(configDesdePlan('', cuentas), null)
  assert.equal(configDesdePlan('9.9.9', cuentas), null)
})

test('configDesdePlan no se cuelga con padres ciclicos o desconocidos', () => {
  const ciclico = [
    { codigo: '1.1', nombre: 'A', config: null, codigo_padre: '1.1' }
  ]
  assert.equal(configDesdePlan('1.1', ciclico), null)
  // Padre derivado del código: 1.1 → 1 (que no existe) → ''.
  assert.equal(configDesdePlan('1.1.1.1.1', ciclico), null)
})

test('aplicarConfigAlArticulo rellena solo las claves que la config trae', () => {
  const form = articuloVacio()
  const tocados = aplicarConfigAlArticulo(form, { iva: '16%', paraVenta: true, inexistente: 'x' })
  assert.equal(form.iva, '16%')
  assert.equal(form.paraVenta, true)
  // Claves ajenas al artículo se ignoran.
  assert.equal('inexistente' in form, false)
  // `tipo` no venía: se conserva el valor por defecto.
  assert.equal(form.tipo, 'Servicio')
  assert.deepEqual(tocados.sort(), ['iva', 'paraVenta'])

  // Sin cambios no reporta nada.
  assert.deepEqual(aplicarConfigAlArticulo(form, { iva: '16%', paraVenta: true }), [])
  assert.deepEqual(aplicarConfigAlArticulo(form, null), [])
})

test('aplicarConfigAlArticulo solo rellena centroCosto* vacíos', () => {
  const vacio = { ...articuloVacio(), centroCostoCompra: '' }
  aplicarConfigAlArticulo(vacio, { centroCostoCompra: '5.1.1', centroCostoVenta: '4.1.1' })
  assert.equal(vacio.centroCostoCompra, '5.1.1')
  assert.equal(vacio.centroCostoVenta, '4.1.1')

  const ocupado = { ...articuloVacio(), centroCostoCompra: '6.1.1' }
  aplicarConfigAlArticulo(ocupado, { centroCostoCompra: '5.1.1' })
  assert.equal(ocupado.centroCostoCompra, '6.1.1')
})

test('articulosDesdeCuentas hereda la config de la rama', () => {
  const cuentas = [
    { codigo: '5.1', nombre: 'Costos De Ventas', config: { tipo: 'Producto', iva: '16%' } },
    { codigo: '5.1.1.01.002', nombre: 'Mercancía Vendida', config: null }
  ]
  const lista = articulosDesdeCuentas(cuentas, [{ codigo: '5.1' }])
  const articulo = lista.find((a) => a.codigo === '5.1.1.01.002')
  assert.ok(articulo)
  assert.equal(articulo.tipo, 'Producto')
  assert.equal(articulo.iva, '16%')
  // Su propio centro de compra sigue siendo la cuenta importada.
  assert.equal(articulo.centroCostoCompra, '5.1.1.01.002')
})

test('articulosDesdeCuentas: uid �nico por cuenta (no se pisan en IndexedDB)', () => {
  const cuentas = [
    { codigo: '1.1.1.01.001', nombre: 'Caja' },
    { codigo: '1.1.1.01.002', nombre: 'Banco' },
    { codigo: '5.1.1.01.001', nombre: 'Gastos' }
  ]
  const arts = articulosDesdeCuentas(cuentas, [])
  assert.equal(arts.length, 3)
  assert.ok(arts.every((a) => a.uid), 'todos tienen uid')
  assert.equal(new Set(arts.map((a) => a.uid)).size, 3, 'uids distintos: no se sobrescriben')
  // Estable: re-importar la misma cuenta da el mismo uid.
  assert.equal(articulosDesdeCuentas([cuentas[0]], []).arts, undefined)
  assert.equal(articulosDesdeCuentas([cuentas[0]], [])[0].uid, arts[0].uid)
})

test('filtrarArticulos: clic en un c�digo muestra su rama completa', () => {
  const lista = [
    { codigo: '1', nombre: 'ACTIVO' },
    { codigo: '1.1', nombre: 'ACTIVO CORRIENTE' },
    { codigo: '1.1.1', nombre: 'EFECTIVO' },
    { codigo: '1.1.1.01', nombre: 'EFECTIVO Y EQUIVALENTE' },
    { codigo: '1.2', nombre: 'ACTIVO NO CORRIENTE' },
    { codigo: '11', nombre: 'OTRO GRUPO PARECIDO' },
    { codigo: '2', nombre: 'PASIVO' }
  ]
  const rama1 = filtrarArticulos(lista, { prefijo: '1' })
  assert.deepEqual(rama1.map((a) => a.codigo), ['1', '1.1', '1.1.1', '1.1.1.01', '1.2'],
    'incluye la cuenta y sus descendientes, no "11" ni "2"')
  // Sub-rama
  assert.deepEqual(filtrarArticulos(lista, { prefijo: '1.1.1' }).map((a) => a.codigo), ['1.1.1', '1.1.1.01'])
  // Sin filtro devuelve todo
  assert.equal(filtrarArticulos(lista, {}).length, lista.length)
  // Se combina con la b�squeda de texto
  assert.deepEqual(filtrarArticulos(lista, { prefijo: '1', busqueda: 'no corriente' }).map((a) => a.codigo), ['1.2'])
})
