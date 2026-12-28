// ============================================================
// DualLedger - Clave OCR en el servidor (por usuario). Corre en
// Node con localStorage de memoria y un fetch falso: se verifica
// qué se pide al servidor y qué queda guardado en el equipo
// (mismo patrón que apiKey.test.mjs).
// ============================================================
import test from 'node:test'
import assert from 'node:assert/strict'

// localStorage de memoria (se instala antes de importar).
function localStorageMemoria() {
  const datos = new Map()
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => datos.set(k, String(v)),
    removeItem: (k) => datos.delete(k),
    clear: () => datos.clear()
  }
}
globalThis.localStorage = localStorageMemoria()

// Sesión de prueba: la clave del servidor se pide con el JWT de
// esta sesión (el username identifica al dueño).
function abrirSesion(username = 'admin') {
  localStorage.setItem(
    'dualledger:session',
    JSON.stringify({ token: 'token-de-prueba', user: { username, rol: 'Administrador' } })
  )
}

// Respuestas del servidor: la última configurada por cada test.
let respuestas = []
let llamadas = []
globalThis.fetch = async (url, opciones = {}) => {
  llamadas.push({ url: String(url), opciones })
  const r = respuestas.shift() || { ok: false, status: 500, body: { error: 'sin respuestas' } }
  return {
    ok: r.status >= 200 && r.status < 300,
    status: r.status,
    json: async () => r.body
  }
}

function responder(status, body) {
  respuestas.push({ status, body })
}

const { sincronizarClaveOcr, guardarClaveOcrEnServidor } = await import('../src/utils/ocrRemoto.js')
const { getApiKey, getAiProvider, setApiKey, setAiProvider, iaProbada } = await import(
  '../src/utils/apiKey.js'
)

const CLAVE_NVIDIA = 'nvapi-clave-de-prueba-123456'
const CLAVE_GEMINI = 'AIzaSyClaveLocalDePrueba1234567'

function reiniciar() {
  localStorage.clear()
  respuestas = []
  llamadas = []
  abrirSesion('admin')
}

// === Baja desde el servidor ===

test('la clave del servidor reemplaza la local al iniciar sesión', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  responder(200, { ok: true, clave: CLAVE_NVIDIA, proveedor: 'nvidia', probada: true })

  const llego = await sincronizarClaveOcr()

  assert.equal(llego, true)
  assert.equal(getAiProvider(), 'nvidia')
  assert.equal(getApiKey('nvidia'), CLAVE_NVIDIA)
  assert.equal(iaProbada('nvidia'), true, 'la clave probada en otra máquina no vuelve a avisar')
  assert.match(llamadas[0].url, /\/ocr-key$/)
  assert.equal(llamadas[0].opciones.method, 'GET')
})

test('sin clave en el servidor la local NO se borra', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  responder(200, { ok: true, clave: '', proveedor: '', probada: false })

  const llego = await sincronizarClaveOcr()

  assert.equal(llego, false)
  assert.equal(getApiKey('gemini'), CLAVE_GEMINI, 'la copia local sigue intacta')
})

// === Subida desde el equipo ===

test('clave local sin subir: se sube al usuario de la sesión', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  responder(200, { ok: true, clave: '', proveedor: '', probada: false })
  responder(200, { ok: true })

  await sincronizarClaveOcr()

  assert.equal(llamadas.length, 2, 'GET y después PUT')
  const put = llamadas[1]
  assert.equal(put.opciones.method, 'PUT')
  assert.deepEqual(JSON.parse(put.opciones.body), {
    clave: CLAVE_GEMINI,
    proveedor: 'gemini',
    probada: false
  })
})

test('la clave de OTRO usuario no se sube a la cuenta actual', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  localStorage.setItem('dualledger:ocr_dueno', 'richard') // dueña: otra persona
  responder(200, { ok: true, clave: '', proveedor: '', probada: false })

  const llego = await sincronizarClaveOcr()

  assert.equal(llego, false)
  assert.equal(llamadas.length, 1, 'solo el GET; nada de PUT')
  assert.equal(getApiKey('gemini'), CLAVE_GEMINI, 'la clave local no se toca')
})

test('guardarClaveOcrEnServidor: PUT con la clave y registro del dueño', async () => {
  reiniciar()
  responder(200, { ok: true })

  const ok = await guardarClaveOcrEnServidor({ clave: CLAVE_NVIDIA, proveedor: 'nvidia', probada: true })

  assert.equal(ok, true)
  assert.equal(llamadas[0].opciones.method, 'PUT')
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), {
    clave: CLAVE_NVIDIA,
    proveedor: 'nvidia',
    probada: true
  })
  assert.equal(localStorage.getItem('dualledger:ocr_dueno'), 'admin')
})

// === Fallos ===

test('si el servidor falla, la clave local sigue vigente y no se lanza', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  responder(500, { error: 'No se pudo leer la clave OCR' })

  const llego = await sincronizarClaveOcr()

  assert.equal(llego, false)
  assert.equal(getApiKey('gemini'), CLAVE_GEMINI)
  assert.equal(iaProbada('gemini'), false, 'sin clave probada el aviso de inicio insiste')
})

test('sin red (fetch rechaza) no se lanza y no se borra nada', async () => {
  reiniciar()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  globalThis.fetch = async () => {
    throw new Error('red caída')
  }

  const llego = await sincronizarClaveOcr()
  const subio = await guardarClaveOcrEnServidor({ clave: CLAVE_GEMINI, proveedor: 'gemini' })

  assert.equal(llego, false)
  assert.equal(subio, false)
  assert.equal(getApiKey('gemini'), CLAVE_GEMINI)
  // Restaura el fetch falso para los demás tests del archivo.
  globalThis.fetch = async (url, opciones = {}) => {
    llamadas.push({ url: String(url), opciones })
    const r = respuestas.shift() || { ok: false, status: 500, body: {} }
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body }
  }
})
