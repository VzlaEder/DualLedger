import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseAmount,
  normalizeTipoDocumento,
  applyNotaAdjustments,
  createEmptyRecord,
  sanitizeControlNumber,
  parseReportData,
  normalizeControlNumber
} from '../src/utils/parse.js'
import { labelComponents, countHolesForTest, deslashZeros } from '../src/utils/deslash.js'
import { guardarSesion, leerSesion, leerToken, limpiarSesion } from '../src/utils/session.js'
import { getApiUrl, setApiUrl, clearApiUrl, getWorkerUrl } from '../src/utils/settings.js'

// ============================================================
// Helpers del frontend sin cubrir: parseo de facturas OCR,
// componentes de imagen, sesión (JWT) y settings (URL de API).
// ============================================================

// --- localStorage falso para Node (session.js / settings.js) ---

function conLocalStorage(fn) {
  const original = globalThis.localStorage
  const mapa = new Map()
  globalThis.localStorage = {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k)
  }
  try {
    return fn(mapa)
  } finally {
    if (original === undefined) delete globalThis.localStorage
    else globalThis.localStorage = original
  }
}

// ==================== parse.js ====================

test('parseAmount: separadores venezolanos', () => {
  assert.equal(parseAmount('1.234,56'), 1234.56)
  assert.equal(parseAmount('100,50'), 100.5)
  assert.equal(parseAmount('1,234'), 1234, 'coma de miles sin decimales')
  assert.equal(parseAmount('1234'), 1234)
})

test('parseAmount: monedas y basura', () => {
  assert.equal(parseAmount('Bs. 116,00'), 116)
  assert.equal(parseAmount('$10.00'), 10)
  assert.equal(parseAmount('Bs 1.500,25'), 1500.25)
  assert.equal(parseAmount(''), 0)
  assert.equal(parseAmount(null), 0)
  assert.equal(parseAmount('abc'), 0)
})

test('normalizeTipoDocumento: valores conocidos y desconocidos', () => {
  assert.equal(normalizeTipoDocumento(''), 'factura')
  assert.equal(normalizeTipoDocumento('nota_credito'), 'nota_credito')
  assert.equal(normalizeTipoDocumento('NOTA_DEBITO '), 'nota_debito')
  assert.equal(normalizeTipoDocumento('reporte_z'), 'reporte_z')
  assert.equal(normalizeTipoDocumento('cualquier cosa'), 'factura')
})

test('applyNotaAdjustments: factura no se toca', () => {
  const rec = createEmptyRecord()
  rec.totalComprasIVA = 100
  rec.nroFactura = '00000123'
  applyNotaAdjustments(rec)
  assert.equal(rec.totalComprasIVA, 100)
  assert.equal(rec.nroFactura, '00000123')
})

test('applyNotaAdjustments: nota de crédito niega montos y reubica la factura afectada', () => {
  const rec = createEmptyRecord()
  rec.tipoDocumento = 'nota_credito'
  rec.nroFactura = '00000456'
  rec.totalComprasIVA = 116
  rec.creditoFiscalNac = 16
  applyNotaAdjustments(rec)
  assert.equal(rec.nroFactura, '', 'la nota no es factura')
  assert.equal(rec.nroFacturaAfectada, '00000456')
  assert.equal(rec.totalComprasIVA, -116, 'monto negativo')
  assert.equal(rec.creditoFiscalNac, -16)
  assert.equal(rec.tipoTransaccion, '03 -Ajus', 'la nota no se queda con el "01 -Reg" de las facturas')
})

test('createEmptyRecord: valores por defecto del Libro de Compras', () => {
  const rec = createEmptyRecord()
  assert.equal(rec.tipoDocumento, 'factura')
  assert.equal(rec.alicuotaNac, 16)
  assert.equal(rec.totalComprasIVA, 0)
  assert.equal(rec.tipoTransaccion, '01 -Reg')
})

test('sanitizeControlNumber: serial de máquina fiscal se separa del control', () => {
  const rec = createEmptyRecord()
  rec.nroControl = 'ZZA123456'
  sanitizeControlNumber(rec, '')
  assert.equal(rec.numeroMaquinaFiscal, 'ZZA123456')
  assert.equal(rec.nroControl, '00-0', 'sentinela de control en máquina fiscal')
})

test('sanitizeControlNumber: en documento no fiscal se limpia el número de máquina', () => {
  const rec = createEmptyRecord()
  rec.numeroMaquinaFiscal = 'ZZ123456'
  rec.nroControl = '00-123-456'
  sanitizeControlNumber(rec, 'FACTURA 00-00000123')
  assert.equal(rec.numeroMaquinaFiscal, '')
  assert.notEqual(rec.nroControl, '00-0')
})

test('normalizeControlNumber: el número de control siempre lleva 00- al inicio', () => {
  assert.equal(normalizeControlNumber('005367'), '00-005367')
  assert.equal(normalizeControlNumber('5367'), '00-005367')
  assert.equal(normalizeControlNumber('00-005367'), '00-005367', 'idempotente: ya formateado no cambia')
  assert.equal(normalizeControlNumber('00.5367'), '00-005367')
  assert.equal(normalizeControlNumber('00 5367'), '00-005367')
  assert.equal(normalizeControlNumber('00-0'), '00-0', 'el comodín "sin control" se respeta')
  assert.equal(normalizeControlNumber(''), '')
  assert.equal(normalizeControlNumber(null), '')
  // Un valor con letras no es un número de control común: se deja tal cual.
  assert.equal(normalizeControlNumber('AB-123'), 'AB123')
})

test('sanitizeControlNumber: el control leído del texto queda con el prefijo 00-', () => {
  const rec = createEmptyRecord()
  sanitizeControlNumber(rec, 'NRO CONTROL: 5367')
  assert.equal(rec.nroControl, '00-005367')
  // Con el prefijo completo también funciona y no lo duplica.
  const rec2 = createEmptyRecord()
  sanitizeControlNumber(rec2, 'CONTROL: 00-005367')
  assert.equal(rec2.nroControl, '00-005367')
})

test('parseReportData: factura simple con issuer heredado', () => {
  const lineas = [
    'MI EMPRESA C.A. RIF: J500821484',
    'FACTURA 00-00000456 FECHA 05/12/2026',
    'TOTAL Bs. 116,00'
  ]
  const records = parseReportData(lineas, lineas.join('\n'))
  assert.equal(records.length, 1, 'una factura')
  const r = records[0]
  assert.equal(r.tipoDocumento, 'factura')
  assert.equal(r.rif, 'J500821484', 'RIF heredado del emisor')
  assert.equal(r.fecha, '05/12/2026')
  assert.equal(r.totalComprasIVA, 116)
  assert.equal(r.baseNacional, 100, '116 / 1.16')
  assert.equal(r.creditoFiscalNac, 16, '16% de la base')
})

// ==================== deslash.js ====================

function anillo(width, height) {
  // borde rectangular relleno de 12x12 (>= 15 px, >= 6x6)
  const ink = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) ink[y * width + x] = 1
    }
  }
  return ink
}

test('labelComponents: detecta dos manchas separadas con sus límites', () => {
  const width = 20
  const height = 10
  const ink = new Uint8Array(width * height)
  // mancha A: x 1..3, y 1..3
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) ink[y * width + x] = 1
  // mancha B: x 10..12, y 5..7
  for (let y = 5; y <= 7; y++) for (let x = 10; x <= 12; x++) ink[y * width + x] = 1

  const comps = labelComponents(ink, width, height)
  assert.equal(comps.length, 2)
  const [a, b] = comps
  assert.deepEqual({ x0: a.x0, y0: a.y0, x1: a.x1, y1: a.y1 }, { x0: 1, y0: 1, x1: 3, y1: 3 })
  assert.deepEqual({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }, { x0: 10, y0: 5, x1: 12, y1: 7 })
  assert.equal(a.pixels.length, 9)
})

test('labelComponents: imagen vacía no tiene componentes', () => {
  assert.equal(labelComponents(new Uint8Array(100), 10, 10).length, 0)
})

test('countHolesForTest: un anillo limpio tiene 1 hueco sin islas', () => {
  const ink = anillo(12, 12)
  const counts = countHolesForTest(ink, 12, 12)
  assert.equal(counts.length, 1)
  assert.equal(counts[0].holes, 1)
  assert.equal(counts[0].interiorInk, 0, 'no hay tinta dentro del hueco')
})

test('countHolesForTest: una isla dentro del hueco cuenta como tinta interior', () => {
  const ink = anillo(12, 12)
  // isla central (separate component, <15 px -> no se filtra como comp propio)
  for (let y = 5; y <= 6; y++) for (let x = 5; x <= 6; x++) ink[y * 12 + x] = 1
  const counts = countHolesForTest(ink, 12, 12)
  assert.equal(counts[0].holes, 1)
  assert.equal(counts[0].interiorInk, 4, 'los 4 px de la isla están dentro del hueco')
})

test('deslashZeros: imagen en blanco se devuelve sin cambios', () => {
  const w = 8
  const h = 8
  const rgba = new Uint8ClampedArray(w * h * 4).fill(255)
  const salida = deslashZeros(rgba, w, h)
  assert.equal(salida, rgba)
  assert.ok([...salida].every((v) => v === 255))
})

// ==================== session.js ====================

test('session: guardar y leer una sesión válida', () => {
  conLocalStorage(() => {
    guardarSesion({ token: 'abc.123', user: { username: 'admin' }, expiraEn: Math.floor(Date.now() / 1000) + 3600 })
    const s = leerSesion()
    assert.equal(s.token, 'abc.123')
    assert.equal(s.user.username, 'admin')
    assert.equal(leerToken(), 'abc.123')
  })
})

test('session: sin sesión devuelve null y token vacío', () => {
  conLocalStorage(() => {
    assert.equal(leerSesion(), null)
    assert.equal(leerToken(), '')
  })
})

test('session: una sesión expirada se limpia sola', () => {
  conLocalStorage((mapa) => {
    guardarSesion({ token: 'viejo', user: null, expiraEn: Math.floor(Date.now() / 1000) - 10 })
    assert.equal(leerSesion(), null, 'venció -> null')
    assert.equal(mapa.has('dualledger:session'), false, 'storage limpiado')
    assert.equal(leerToken(), '')
  })
})

test('session: JSON corrupto en storage no explota', () => {
  conLocalStorage((mapa) => {
    mapa.set('dualledger:session', '{esto no es json')
    assert.equal(leerSesion(), null)
  })
})

test('session: limpiarSesion borra el token', () => {
  conLocalStorage(() => {
    guardarSesion({ token: 'x', user: null, expiraEn: Math.floor(Date.now() / 1000) + 60 })
    limpiarSesion()
    assert.equal(leerSesion(), null)
  })
})

// ==================== settings.js ====================

test('settings: sin override la URL de API es la ruta relativa /api', () => {
  conLocalStorage(() => {
    assert.equal(getApiUrl(), '')
  })
})

test('settings: setApiUrl recorta barras finales y clearApiUrl limpia', () => {
  conLocalStorage(() => {
    setApiUrl('https://api.example.com///')
    assert.equal(getApiUrl(), 'https://api.example.com')
    clearApiUrl()
    assert.equal(getApiUrl(), '')
    setApiUrl('   ')
    assert.equal(getApiUrl(), '', 'en blanco no guarda nada')
  })
})

test('settings: migra la clave legacy del worker SENIAT', () => {
  conLocalStorage(() => {
    setApiUrl('')
    globalThis.localStorage.setItem('dualledger:seniatWorkerUrl', 'https://legacy.example.com')
    assert.equal(getApiUrl(), 'https://legacy.example.com', 'lee la clave vieja')
    assert.equal(
      globalThis.localStorage.getItem('dualledger:apiUrl'),
      'https://legacy.example.com',
      'la migra a la clave nueva'
    )
  })
})

test('settings: alias heredado getWorkerUrl === getApiUrl', () => {
  assert.equal(getWorkerUrl, getApiUrl)
})
