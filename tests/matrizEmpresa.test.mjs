import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  STORES_CONFIGURABLES,
  esStoreConfigurable,
  fusionarParametros,
  puedeHeredarDeMatriz,
  copiarConfiguracionDeMatriz
} from '../src/services/matrizEmpresa.js'

// La matriz hereda SOLO configuración: nunca datos operativos.

test('solo los stores configurables se heredan de la matriz', () => {
  for (const s of ['cuentas', 'conceptosIslr', 'conceptosNomina', 'reglasCuentas', 'parametros']) {
    assert.equal(esStoreConfigurable(s), true, s)
  }
  for (const s of ['comprasDocumentos', 'documentosNoFiscales', 'proveedores', 'articulos',
    'activosFijos', 'empleados', 'nominas', 'nominaLineas', 'estadosContables',
    'retencionesTrabajadores', 'syncQueue']) {
    assert.equal(esStoreConfigurable(s), false, s)
  }
  assert.equal(STORES_CONFIGURABLES.length, 5)
})

test('fusionarParametros: hereda lo fiscal pero conserva la identidad de la empresa', () => {
  const destino = [
    {
      clave: 'configuracion',
      valor: {
        empresa: { razonSocial: 'GRUPO HIERROCA, C.A.', rif: 'J500821484', direccion: 'Carache' },
        unidadTributaria: 0,
        tasaIVA: 16,
        tasaIGTF: 3
      }
    },
    { clave: 'seniatConfig', valor: { baseUrl: 'https://apicontri.seniat.gob.ve' } }
  ]
  const matriz = [
    {
      clave: 'configuracion',
      valor: {
        empresa: { razonSocial: 'LA MATRIZ', rif: 'J-999999999', direccion: 'Otra' },
        unidadTributaria: 0.5,
        tasaIVA: 16,
        tasaIGTF: 3
      }
    },
    { clave: 'seniatConfig', valor: { baseUrl: 'https://apicontri.seniat.gob.ve' } },
    { clave: 'nuevoParametro', valor: 42 }
  ]

  const res = fusionarParametros(destino, matriz)
  const cfg = res.find((p) => p.clave === 'configuracion')
  assert.equal(cfg.valor.unidadTributaria, 0.5, 'se hereda el valor de la matriz')
  assert.deepEqual(cfg.valor.empresa, { razonSocial: 'GRUPO HIERROCA, C.A.', rif: 'J500821484', direccion: 'Carache' },
    'la razón social / RIF de la hija NO se pisa')
  assert.equal(res.find((p) => p.clave === 'nuevoParametro').valor, 42)
  // Los parámetros propios del destino que la matriz no tiene, se conservan.
  const soloDestino = fusionarParametros([{ clave: 'propio', valor: 1 }], [])
  assert.deepEqual(soloDestino, [{ clave: 'propio', valor: 1 }])
})

test('fusionarParametros: si la hija no tenía identidad, no se inventa', () => {
  const res = fusionarParametros([], [{ clave: 'configuracion', valor: { tasaIVA: 16 } }])
  const cfg = res.find((p) => p.clave === 'configuracion')
  assert.deepEqual(cfg.valor, { tasaIVA: 16 })
})

// === Solo hereda quien fue creada desde la matriz ===

test('puedeHeredarDeMatriz: exige el vínculo matrizId', () => {
  assert.equal(puedeHeredarDeMatriz({ matrizId: 'm-1' }, 'm-1'), true)
  assert.equal(puedeHeredarDeMatriz({ matrizId: 'm-1' }, 'm-2'), false, 'otra matriz')
  assert.equal(puedeHeredarDeMatriz({}, 'm-1'), false, 'creada sin la opción Matriz')
  assert.equal(puedeHeredarDeMatriz(null, 'm-1'), false)
  assert.equal(puedeHeredarDeMatriz({ matrizId: 'm-1' }, null), false)
})

test('copiarConfiguracionDeMatriz rechaza una empresa no vinculada (sin tocar sus datos)', async () => {
  // En Node, la empresa semilla (emp-1) no es hija de ninguna matriz.
  const r = await copiarConfiguracionDeMatriz('m-1', 'emp-1')
  assert.equal(r.ok, false)
  assert.match(r.error, /matriz/i)
})
