// ============================================================
// DualLedger - Clave OCR en el servidor (por usuario)
// ============================================================
// localStorage es de la COMPUTADORA: al cerrar la sesión o entrar
// desde otro equipo la clave se perdía y había que volver a pegarla.
// Estas funciones la suben al guardarla (PUT /ocr-key) y la bajan
// al entrar (GET /ocr-key), de modo que la clave sigue al usuario.
//
// Reglas:
//  - el servidor solo devuelve la clave del usuario de la sesión,
//  - si el servidor NO tiene clave, la local NO se borra (una clave
//    configurada antes de esta función sigue sirviendo),
//  - la subida es silenciosa: sin conexión la clave queda en el
//    equipo y se vuelve a subir en el próximo guardado.
// ============================================================
import { getJson, putJson } from './api.js'
import {
  getApiKey,
  getAiProvider,
  setApiKey,
  setAiProvider,
  marcarIaProbada,
  iaProbada
} from './apiKey.js'
import { leerSesion } from './session.js'

// Usuario de la clave guardada en ESTE equipo: evita subir la clave
// de una persona a la cuenta de otra cuando se comparte la máquina.
const DUENO_KEY = 'dualledger:ocr_dueno'

function usuarioSesion() {
  try {
    const sesion = leerSesion()
    return ((sesion && sesion.user) || {}).username || ''
  } catch {
    return ''
  }
}

function recordarDueno(usuario) {
  try {
    if (usuario) localStorage.setItem(DUENO_KEY, usuario)
  } catch {
    /* modo privado / sin espacio */
  }
}

function duenoLocal() {
  try {
    return localStorage.getItem(DUENO_KEY) || ''
  } catch {
    return ''
  }
}

// Baja la clave guardada en el servidor para el usuario de la
// sesión. Si el servidor no tiene clave, sube la local cuando es
// de este usuario (para que la que ya estaba configurada también
// quede en la cuenta). Devuelve true si hubo cambio en el equipo.
export async function sincronizarClaveOcr({ timeoutMs = 5000 } = {}) {
  try {
    const control = typeof AbortController === 'function' ? new AbortController() : null
    const reloj = control ? setTimeout(() => control.abort(), timeoutMs) : null
    let r
    try {
      r = await getJson('/ocr-key', control ? { signal: control.signal } : {})
    } finally {
      if (reloj) clearTimeout(reloj)
    }
    if (!r || !r.ok) return false

    if (r.clave) {
      const proveedor = r.proveedor === 'nvidia' ? 'nvidia' : 'gemini'
      setAiProvider(proveedor)
      setApiKey(r.clave, proveedor)
      // La clave del servidor se probó antes de guardarla: si el
      // servidor lo confirma, el aviso de inicio no insiste.
      if (r.probada) marcarIaProbada(proveedor)
      return true
    }

    // Sin clave en el servidor: subir la de este equipo si es del
    // usuario de la sesión (o no se registró dueño: quedó de antes
    // de esta función y la está usando su dueño).
    const usuario = usuarioSesion()
    const clave = getApiKey()
    if (!usuario || !clave) return false
    const dueno = duenoLocal()
    if (dueno && dueno !== usuario) return false
    const subida = await guardarClaveOcrEnServidor({
      clave,
      proveedor: getAiProvider(),
      probada: iaProbada()
    })
    return subida
  } catch {
    // Sin conexión o API vieja (404): la clave local sigue vigente.
    return false
  }
}

// Sube la clave al guardarla o probarla en cualquier pantalla.
// Silenciosa y sin lanzar: el guardado local ya ocurrió.
export async function guardarClaveOcrEnServidor({ clave, proveedor, probada } = {}) {
  try {
    await putJson('/ocr-key', {
      clave: String(clave || ''),
      proveedor: proveedor === 'nvidia' ? 'nvidia' : 'gemini',
      probada: !!probada
    })
    recordarDueno(usuarioSesion())
    return true
  } catch {
    return false
  }
}
