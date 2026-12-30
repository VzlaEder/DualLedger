import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  OPCIONES_PAGINA,
  totalPaginas,
  paginaSegura,
  filasDePagina,
  rangoMostrado,
  rangoPaginas
} from '../src/services/paginacion.js'

// Réplica de las pruebas que usa la vista de Artículos:
// 185 filas (el maestro real) con 25 por página = 8 páginas.

const filas = (n) => Array.from({ length: n }, (_, i) => ({ uid: `a${i + 1}` }))

test('OPCIONES_PAGINA ofrece 25/50/100', () => {
  assert.deepEqual(OPCIONES_PAGINA, [25, 50, 100])
})

test('totalPaginas redondea hacia arriba y nunca baja de 1', () => {
  assert.equal(totalPaginas(185, 25), 8) // 7.4 -> 8
  assert.equal(totalPaginas(150, 25), 6) // exacto
  assert.equal(totalPaginas(1, 25), 1)
  assert.equal(totalPaginas(0, 25), 1) // sin filas: 1 página vacía
  assert.equal(totalPaginas(185, 0), 8) // porPagina inválido -> respaldo 25
  assert.equal(totalPaginas(185, 'x'), 8)
  assert.equal(totalPaginas('x', 25), 1) // total inválido -> sin filas
})

test('paginaSegura recorta al rango 1..paginas', () => {
  assert.equal(paginaSegura(0, 8), 1)
  assert.equal(paginaSegura(-3, 8), 1)
  assert.equal(paginaSegura(4, 8), 4)
  assert.equal(paginaSegura(99, 8), 8) // página huerfana tras borrar
  assert.equal(paginaSegura('x', 8), 1)
  assert.equal(paginaSegura(5, 0), 1) // paginas invalida -> 1
})

test('filasDePagina devuelve solo la ventana pedida', () => {
  const lista = filas(185)
  assert.equal(filasDePagina(lista, 1, 25).length, 25)
  assert.equal(filasDePagina(lista, 8, 25).length, 10) // 185 = 7*25 + 10
  assert.equal(filasDePagina(lista, 1, 25)[0].uid, 'a1')
  assert.equal(filasDePagina(lista, 2, 25)[0].uid, 'a26')
  assert.equal(filasDePagina(lista, 8, 25)[0].uid, 'a176')
  assert.equal(filasDePagina(lista, 8, 25)[24], undefined) // solo 10 quedan
})

test('filasDePagina tolera página fuera de rango y entradas basura', () => {
  const lista = filas(30)
  // Página 99 -> se recorta a la última (30 / 25 = 2 páginas).
  assert.equal(filasDePagina(lista, 99, 25).length, 5)
  assert.equal(filasDePagina(null, 1, 25).length, 0)
  assert.equal(filasDePagina(undefined, 1, 25).length, 0)
})

test('rangoMostrado calcula el encabezado "Mostrando X–Y de Z"', () => {
  assert.deepEqual(rangoMostrado(185, 1, 25), { desde: 1, hasta: 25, total: 185 })
  assert.deepEqual(rangoMostrado(185, 8, 25), { desde: 176, hasta: 185, total: 185 })
  assert.deepEqual(rangoMostrado(185, 99, 25), { desde: 176, hasta: 185, total: 185 })
  assert.deepEqual(rangoMostrado(30, 2, 25), { desde: 26, hasta: 30, total: 30 })
  assert.deepEqual(rangoMostrado(0, 1, 25), { desde: 0, hasta: 0, total: 0 })
})

test('rangoPaginas pocos resultados: muestra todas sin puntos', () => {
  assert.deepEqual(rangoPaginas(1, 3), [1, 2, 3])
  assert.deepEqual(rangoPaginas(3, 3), [1, 2, 3])
  assert.deepEqual(rangoPaginas(1, 7), [1, 2, 3, 4, 5, 6, 7]) // limite de la regla
})

test('rangoPaginas: extremos + ventana alrededor de la actual, con …', () => {
  // 8 páginas (185 filas / 25): [1, 2, …, 8] en la 1.
  assert.deepEqual(rangoPaginas(1, 8), [1, 2, '…', 8])
  assert.deepEqual(rangoPaginas(8, 8), [1, '…', 7, 8])
  // En el medio: 1, hueco, ventana, hueco, última.
  assert.deepEqual(rangoPaginas(4, 8), [1, 2, 3, 4, 5, '…', 8])
  // Hueco de una sola página: se pinta el número en vez de '…'.
  assert.deepEqual(rangoPaginas(3, 8), [1, 2, 3, 4, '…', 8])
  // Página fuera de rango -> se recorta y responde igual que la última.
  assert.deepEqual(rangoPaginas(99, 8), rangoPaginas(8, 8))
})

test('rangoPaginas con más páginas mantiene primera, última y ventana', () => {
  const pags = 20
  assert.deepEqual(rangoPaginas(10, pags), [1, '…', 9, 10, 11, '…', 20])
  assert.deepEqual(rangoPaginas(2, pags), [1, 2, 3, '…', 20])
  assert.deepEqual(rangoPaginas(19, pags), [1, '…', 18, 19, 20])
  // Nunca repite ni pierde la actual.
  for (let p = 1; p <= pags; p++) {
    const r = rangoPaginas(p, pags)
    assert.ok(r.includes(p), `falta la página ${p}`)
    assert.equal(new Set(r.filter((x) => x !== '…')).size, r.filter((x) => x !== '…').length, 'páginas repetidas')
    assert.equal(r[0], 1)
    assert.equal(r[r.length - 1], pags)
  }
})

test('rangoPaginas acepta ventana mayor', () => {
  // Ventana 2: cinco páginas alrededor de la actual.
  assert.deepEqual(rangoPaginas(10, 30, 2), [1, '…', 8, 9, 10, 11, 12, '…', 30])
})
