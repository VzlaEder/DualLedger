import test from 'node:test'
import assert from 'node:assert/strict'

// localStorage de memoria para correr en Node (el módulo se apoya en
// localStorage del navegador). Se instala antes de importar.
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

const {
  setApiKey,
  getApiKey,
  hasApiKey,
  setAiProvider,
  marcarIaProbada,
  iaProbada,
  faltaConfigurarIa
} = await import('../src/utils/apiKey.js')

const CLAVE_GEMINI = 'AIzaSyClaveDePrueba1234567890'
const OTRA_GEMINI = 'AIzaSyOtraClaveDistinta987654'
const CLAVE_NVIDIA = 'nvapi-test-clave-nvidia-123456'

test('sin clave: avisa y no está probada', () => {
  globalThis.localStorage.clear()
  assert.equal(hasApiKey('gemini'), false)
  assert.equal(iaProbada('gemini'), false)
  assert.equal(faltaConfigurarIa('gemini'), true)
})

test('clave guardada pero nunca probada: sigue avisando', () => {
  globalThis.localStorage.clear()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  assert.equal(hasApiKey('gemini'), true)
  assert.equal(iaProbada('gemini'), false)
  assert.equal(faltaConfigurarIa('gemini'), true)
})

test('después de probar con éxito: queda registrada y deja de avisar', () => {
  globalThis.localStorage.clear()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  marcarIaProbada('gemini')
  assert.equal(getApiKey('gemini'), CLAVE_GEMINI)
  assert.equal(iaProbada('gemini'), true)
  assert.equal(faltaConfigurarIa('gemini'), false)
})

test('si cambia la clave, hay que volver a probar', () => {
  globalThis.localStorage.clear()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  marcarIaProbada('gemini')
  setApiKey(OTRA_GEMINI, 'gemini')
  assert.equal(iaProbada('gemini'), false)
  assert.equal(faltaConfigurarIa('gemini'), true)
  marcarIaProbada('gemini')
  assert.equal(faltaConfigurarIa('gemini'), false)
})

test('cambiar de proveedor invalida la prueba anterior', () => {
  globalThis.localStorage.clear()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  marcarIaProbada('gemini')
  setAiProvider('nvidia')
  setApiKey(CLAVE_NVIDIA, 'nvidia')
  assert.equal(iaProbada('nvidia'), false)
  assert.equal(faltaConfigurarIa('nvidia'), true)
  marcarIaProbada('nvidia')
  assert.equal(iaProbada('nvidia'), true)
  // Volver a Gemini no reaprovecha la prueba de NVIDIA.
  setAiProvider('gemini')
  assert.equal(iaProbada('gemini'), false)
  assert.equal(faltaConfigurarIa('gemini'), true)
})

test('borrar la clave también desactiva la marca de probada', () => {
  globalThis.localStorage.clear()
  setAiProvider('gemini')
  setApiKey(CLAVE_GEMINI, 'gemini')
  marcarIaProbada('gemini')
  setApiKey('', 'gemini')
  assert.equal(hasApiKey('gemini'), false)
  assert.equal(iaProbada('gemini'), false)
  assert.equal(faltaConfigurarIa('gemini'), true)
})

test('guardar o probar la clave avisa a la interfaz (chapa de estado)', () => {
  // apiKey.js emite dualledger:ia-estado para que la chapa "OCR activo /
  // OCR sin configurar" se actualice sin recargar la página.
  const ventana = new EventTarget()
  globalThis.window = ventana
  let avisos = 0
  ventana.addEventListener('dualledger:ia-estado', () => { avisos++ })
  try {
    globalThis.localStorage.clear()
    setAiProvider('gemini')
    assert.equal(avisos, 1)
    setApiKey(CLAVE_GEMINI, 'gemini')
    assert.equal(avisos, 2)
    marcarIaProbada('gemini')
    assert.equal(avisos, 3)
  } finally {
    delete globalThis.window
  }
})
