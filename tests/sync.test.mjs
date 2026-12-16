import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearEnvios, sincronizarCola, TIPOS_SYNC } from '../src/services/sync.js'

// Cola en memoria con la misma forma que el object store
// `syncQueue` de IndexedDB (id autoIncrement + índice por tipo).
function crearCola(entradas) {
  let seq = 0
  const items = []
  for (const [tipo, payloads] of Object.entries(entradas)) {
    for (const payload of payloads) {
      items.push({ id: ++seq, tipo, pendiente: true, payload, meta: {}, creadoEn: 0 })
    }
  }
  return {
    items,
    listar: async (tipo) => items.filter((i) => i.tipo === tipo),
    borrar: async (id) => {
      const idx = items.findIndex((i) => i.id === id)
      if (idx >= 0) items.splice(idx, 1)
    }
  }
}

// Envíos falsos que registran las llamadas (sin red).
function enviosRegistrando(llamadas, { fallar = null } = {}) {
  const envios = {}
  for (const tipo of TIPOS_SYNC) {
    if (tipo === 'compras_documento') continue
    envios[tipo] = async (payload) => {
      if (fallar && fallar(tipo, payload)) throw new Error('API caída')
      llamadas.push({ tipo, payload })
      return { ok: true }
    }
  }
  return envios
}

test('TIPOS_SYNC cubre todos los tipos que encola la aplicación', () => {
  assert.deepEqual([...TIPOS_SYNC], [
    'accounts',
    'accounts_delete',
    'conceptos_islr',
    'parametros',
    'reglas_cuentas',
    'proveedores',
    'proveedores_delete',
    'articulos',
    'articulos_delete',
    'activosFijos',
    'activosFijos_delete',
    'documentos_no_fiscales',
    'documentos_no_fiscales_delete',
    'compras_documento',
    'compras_documento_delete'
  ])
})

test('crearEnvios apunta cada tipo a su endpoint de la API', async () => {
  const posts = []
  const dels = []
  const envios = crearEnvios({
    post: async (path, body) => {
      posts.push({ path, body })
      return { ok: true }
    },
    del: async (path) => {
      dels.push(path)
      return { ok: true }
    }
  })

  await envios.accounts({ cuentas: [1] })
  await envios.accounts_delete({ codigos: ['1.1.1.01.900'] })
  await envios.conceptos_islr({ conceptos: [] })
  await envios.parametros({ parametros: [] })
  await envios.reglas_cuentas({ reglas: [] })
  await envios.proveedores({ proveedores: [] })
  await envios.proveedores_delete({ rif: ['J500821484'] })
  await envios.articulos({ articulos: [] })
  await envios.articulos_delete({ uid: ['a1'] })
  await envios.activosFijos({ activos: [] })
  await envios.activosFijos_delete({ uid: ['f1'] })
  await envios.documentos_no_fiscales({ documentos: [] })
  await envios.documentos_no_fiscales_delete({ uid: ['n1'] })
  await envios.compras_documento_delete({ uid: 'doc/1' })

  assert.deepEqual(
    posts.map((p) => p.path),
    [
      '/accounts/sync',
      '/accounts/delete',
      '/conceptos_islr/sync',
      '/parametros/sync',
      '/reglas-cuentas/sync',
      '/proveedores/sync',
      '/proveedores/delete',
      '/articulos/sync',
      '/articulos/delete',
      '/activos-fijos/sync',
      '/activos-fijos/delete',
      '/documentos-no-fiscales/sync',
      '/documentos-no-fiscales/delete'
    ]
  )
  // El uid va codificado para no romper la ruta.
  assert.deepEqual(dels, ['/compras/documentos/doc%2F1'])
})

test('accounts y accounts_delete envían el payload tal cual', async () => {
  const posts = []
  const envios = crearEnvios({
    post: async (path, body) => {
      posts.push({ path, body })
      return { ok: true }
    }
  })

  // `cambios` es el reapadronar que el servidor debe aplicar en
  // la misma transacción; `reasignarA`/`limpiar` resuelven la
  // guarda de "referenciada".
  await envios.accounts({ cuentas: [1], cambios: [{ desde: '1.1', hasta: '2.1' }] })
  await envios.accounts_delete({ codigos: ['1.1'], reasignarA: '2.1' })
  await envios.reglas_cuentas({ reglas: [{ ambito: 'articulo' }] })

  assert.deepEqual(posts, [
    { path: '/accounts/sync', body: { cuentas: [1], cambios: [{ desde: '1.1', hasta: '2.1' }] } },
    { path: '/accounts/delete', body: { codigos: ['1.1'], reasignarA: '2.1' } },
    { path: '/reglas-cuentas/sync', body: { reglas: [{ ambito: 'articulo' }] } }
  ])
})

test('una cola vacía no genera envíos ni errores', async () => {
  const cola = crearCola({})
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas)
  })
  assert.deepEqual(res, { sincronizados: 0, errores: [] })
  assert.equal(llamadas.length, 0)
  assert.equal(cola.items.length, 0)
})

test('vacía la cola de todos los tipos y borra cada entrada enviada', async () => {
  const cola = crearCola({
    accounts: [{ cuentas: [{ codigo: '1' }] }],
    conceptos_islr: [{ conceptos: [{ codigo: 'HON-PRO' }] }],
    parametros: [{ parametros: [] }],
    proveedores: [{ proveedores: [{ rif: 'J1' }] }],
    proveedores_delete: [{ rif: ['J1'] }],
    articulos: [{ articulos: [{ uid: 'a1' }] }],
    articulos_delete: [{ uid: ['a1'] }],
    activosFijos: [{ activos: [{ uid: 'f1' }] }],
    activosFijos_delete: [{ uid: ['f1'] }],
    documentos_no_fiscales: [{ documentos: [{ uid: 'n1' }] }],
    documentos_no_fiscales_delete: [{ uid: ['n1'] }],
    compras_documento_delete: [{ uid: 'd1' }]
  })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas)
  })

  assert.equal(res.errores.length, 0)
  // 11 entradas de tipos simples + 1 delete de compras = 12
  assert.equal(res.sincronizados, 12)
  assert.equal(llamadas.length, 12)
  assert.equal(cola.items.length, 0, 'la cola queda vacía')
})

test('una entrada que falla se conserva y no bloquea a las demás', async () => {
  const cola = crearCola({
    accounts: [{ cuentas: [1] }, { cuentas: [2] }],
    articulos: [{ articulos: [1] }]
  })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas, {
      fallar: (tipo, payload) => tipo === 'accounts' && payload.cuentas[0] === 1
    })
  })

  assert.equal(res.sincronizados, 2, 'la segunda accounts y los articulos sí pasan')
  assert.equal(res.errores.length, 1)
  assert.equal(res.errores[0].tipo, 'accounts')
  assert.match(res.errores[0].error, /API caída/)
  assert.equal(cola.items.length, 1, 'la entrada fallida sigue en la cola')
  assert.equal(cola.items[0].payload.cuentas[0], 1)
})

test('un fallo total de un tipo no impide procesar los demás', async () => {
  const cola = crearCola({
    activosFijos: [{ activos: [] }],
    proveedores: [{ proveedores: [] }]
  })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas, {
      fallar: (tipo) => tipo === 'activosFijos'
    })
  })
  assert.equal(res.sincronizados, 1)
  assert.equal(res.errores.length, 1)
  assert.equal(cola.items.length, 1)
  assert.equal(cola.items[0].tipo, 'activosFijos')
  assert.ok(llamadas.some((l) => l.tipo === 'proveedores'))
})

test('compras_documento viaja en un solo lote y solo se borran los confirmados', async () => {
  const cola = crearCola({
    compras_documento: [{ uid: 'a' }, { uid: 'b' }, { uid: 'a' }]
  })
  const lotes = []
  const registrados = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviarCompras: async (docs) => {
      lotes.push(docs)
      return { documentos: [{ uid: 'a' }] }
    },
    registrar: async (uid) => {
      registrados.push(uid)
    }
  })

  assert.equal(lotes.length, 1, 'un solo request para todos los pendientes')
  assert.deepEqual(
    lotes[0].map((d) => d.uid),
    ['a', 'b'],
    'los duplicados de uid se agrupan (gana el último)'
  )
  assert.deepEqual(registrados, ['a'], 'solo se marca sincronizado lo confirmado')
  assert.equal(res.sincronizados, 1)
  assert.equal(cola.items.length, 1, 'el no confirmado sigue pendiente')
  assert.equal(cola.items[0].payload.uid, 'b')
})

test('si el lote de compras falla, toda la cola de compras queda pendiente', async () => {
  const cola = crearCola({
    compras_documento: [{ uid: 'a' }, { uid: 'b' }],
    accounts: [{ cuentas: [] }]
  })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas),
    enviarCompras: async () => {
      throw new Error('sin conexión')
    }
  })
  assert.equal(res.sincronizados, 1, 'los demás tipos sí se sincronizan')
  assert.equal(res.errores.length, 1)
  assert.equal(res.errores[0].tipo, 'compras_documento')
  assert.equal(cola.items.filter((i) => i.tipo === 'compras_documento').length, 2)
})

test('un error al leer un tipo no detiene el resto de la cola', async () => {
  const cola = crearCola({ articulos: [{ articulos: [] }] })
  const llamadas = []
  const res = await sincronizarCola({
    listar: async (tipo) => {
      if (tipo === 'accounts') throw new Error('IndexedDB roto')
      return cola.listar(tipo)
    },
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas)
  })
  assert.equal(res.errores.length, 1)
  assert.equal(res.errores[0].tipo, 'accounts')
  assert.equal(res.sincronizados, 1, 'los articulos se procesaron igual')
})

test('un env�o colgado se aborta, se reporta y no bloquea los dem�s tipos', async () => {
  const cola = crearCola({
    accounts: [{ cuentas: [1] }],
    articulos: [{ articulos: [2] }]
  })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: {
      ...enviosRegistrando(llamadas),
      accounts: () => new Promise(() => {})
    },
    tipos: ['accounts', 'articulos'],
    timeoutMs: 20
  })
  assert.equal(res.sincronizados, 1, 'los dem�s tipos siguen')
  assert.ok(res.errores.some((e) => e.tipo === 'accounts' && /Tiempo de espera/.test(e.error)))
  assert.ok(llamadas.some((l) => l.tipo === 'articulos'), 'articulos se envi�')
})

test('crearEnvios reenv�a las opciones (signal) al transporte', async () => {
  let visto = null
  const envios = crearEnvios({
    post: async (path, body, opts) => {
      visto = { path, body, opts }
      return { ok: true }
    }
  })
  await envios.accounts({ cuentas: [1] }, null, { signal: 'S' })
  assert.equal(visto.path, '/accounts/sync')
  assert.equal(visto.opts.signal, 'S')
})

// === Aislamiento entre empresas durante la sincronización ===

test('si se cambia de empresa a mitad de la pasada, se aborta sin mezclar', async () => {
  const cola = crearCola({
    accounts: [{ cuentas: [1] }, { cuentas: [2] }, { cuentas: [3] }],
    articulos: [{ articulos: [4] }]
  })
  const llamadas = []
  // Simula: el usuario cambia de empresa justo después del primer envío.
  let empresa = 'emp-A'
  const envios = enviosRegistrando(llamadas)
  const accountsOriginal = envios.accounts
  envios.accounts = async (payload, p, opts) => {
    const r = await accountsOriginal(payload, p, opts)
    empresa = 'emp-B'
    return r
  }

  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: envios,
    tipos: ['accounts', 'articulos'],
    empresaIdActual: () => empresa
  })

  assert.equal(res.abortado, true)
  // El envío en curso ya salió, pero no se confirma localmente: se
  // re-enviará al volver a su empresa (el upsert del back es idempotente).
  assert.equal(res.sincronizados, 0)
  assert.equal(llamadas.filter((l) => l.tipo === 'accounts').length, 1)
  assert.equal(llamadas.filter((l) => l.tipo === 'articulos').length, 0, 'no se toca otra empresa')
  // La cola conserva lo no confirmado (se procesará al volver a su empresa).
  assert.equal(cola.items.filter((i) => i.tipo === 'accounts').length, 3)
  assert.equal(cola.items.filter((i) => i.tipo === 'articulos').length, 1)
})

test('sin cambio de empresa la pasada termina normal (abortado no presente)', async () => {
  const cola = crearCola({ accounts: [{ cuentas: [1] }, { cuentas: [2] }] })
  const llamadas = []
  const res = await sincronizarCola({
    listar: cola.listar,
    borrar: cola.borrar,
    enviar: enviosRegistrando(llamadas),
    tipos: ['accounts'],
    empresaIdActual: () => 'emp-A'
  })
  assert.equal(res.sincronizados, 2)
  assert.equal(res.abortado, undefined)
  assert.equal(cola.items.length, 0, 'la cola queda vacía')
})
