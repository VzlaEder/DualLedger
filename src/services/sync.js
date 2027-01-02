// ============================================================
// DualLedger - Cola de sincronización offline (global)
// ============================================================
// Cuando la API no responde, cada módulo encola su operación en
// el object store `syncQueue` de IndexedDB (maestrosDb). Este
// módulo es el ÚNICO punto que vacía esa cola: se ejecuta al
// abrir la app, al recuperar la conexión (evento `online`) y de
// forma periódica.
//
// Contexto (deuda técnica corregida): antes solo MaestrosTab
// reintentaba y solo para maestros (accounts, conceptos, ...),
// así que los documentos de Compras, Artículos, Activos fijos y
// Documentos no fiscales quedaban huérfanos en la cola. Ahora
// todos los tipos tienen destino y se reintentan igual.
//
// La cola, la API y la confirmación se inyectan como
// dependencias para poder probar el ciclo de reintentos en Node
// sin IndexedDB ni red.
// ============================================================

import { listPendientes, borrarPendiente } from '../stores/maestrosDb.js'
import { marcarSincronizado, eliminarDocumentoLocal } from '../stores/comprasDb.js'
import { postJson, deleteJson } from '../utils/api.js'
import { quitarImagen } from '../utils/imagen.js'
import { empresaActiva } from '../utils/empresa.js'

// Empresa activa en este instante (id o ''). La cola, el header
// X-Empresa-Id y las escrituras locales deben apuntar SIEMPRE a la
// misma empresa durante una pasada de sincronización.
export function empresaActualId() {
  return (empresaActiva() || {}).id || ''
}

// Tipos de la cola y su destino en la API, en orden de envío.
// Si un módulo encola un tipo nuevo, debe agregarse aquí.
export const TIPOS_SYNC = [
  // Maestros
  'accounts',
  'accounts_delete',
  'conceptos_islr',
  'parametros',
  'reglas_cuentas',
  'proveedores',
  'proveedores_delete',
  // Módulos operativos
  'articulos',
  'articulos_delete',
  'activosFijos',
  'activosFijos_delete',
  'documentos_no_fiscales',
  'documentos_no_fiscales_delete',
  // Libro de Compras
  'compras_documento',
  'compras_documento_delete'
]

// Mapa tipo -> envío. Los payloads viajan tal cual fueron
// encolados; `compras_documento` es el único caso especial (se
// agrupa en un solo request y por eso no está aquí).
export function crearEnvios({ post = postJson, del = deleteJson } = {}) {
  return {
    accounts: (payload, p, opts) => post('/accounts/sync', payload, opts),
    accounts_delete: (payload, p, opts) => post('/accounts/delete', payload, opts),
    conceptos_islr: (payload, p, opts) => post('/conceptos_islr/sync', payload, opts),
    parametros: (payload, p, opts) => post('/parametros/sync', payload, opts),
    reglas_cuentas: (payload, p, opts) => post('/reglas-cuentas/sync', payload, opts),
    proveedores: (payload, p, opts) => post('/proveedores/sync', payload, opts),
    proveedores_delete: (payload, p, opts) => post('/proveedores/delete', payload, opts),
    articulos: (payload, p, opts) => post('/articulos/sync', payload, opts),
    articulos_delete: (payload, p, opts) => post('/articulos/delete', payload, opts),
    activosFijos: (payload, p, opts) => post('/activos-fijos/sync', payload, opts),
    activosFijos_delete: (payload, p, opts) => post('/activos-fijos/delete', payload, opts),
    documentos_no_fiscales: (payload, p, opts) => post('/documentos-no-fiscales/sync', payload, opts),
    documentos_no_fiscales_delete: (payload, p, opts) => post('/documentos-no-fiscales/delete', payload, opts),
    compras_documento_delete: (payload, p, opts) =>
      del('/compras/documentos/' + encodeURIComponent((payload && payload.uid) || ''), opts)
  }
}

// Los documentos de Compras se reenvían agrupados: un solo POST
// con todos los pendientes en lugar de uno por documento. La imagen
// del documento (punto 13) no viaja: vive solo en IndexedDB.
async function enviarComprasPorDefecto(documentos, opts = {}) {
  return postJson('/compras/documentos/sync', { documentos: quitarImagen(documentos) }, opts)
}

function mensajeDe(e) {
  return (e && e.message) || String(e)
}

// Descarta un documento que el servidor rechazó por duplicado: se
// retira de la copia local junto con su asiento contable, para no
// dejar en el Libro Diario un asiento de una factura que no existe
// en la base. Se inyecta como dependencia para poder probarla sin
// IndexedDB.
export async function descartarDuplicado(uid) {
  await eliminarDocumentoLocal(uid)
  try {
    const { eliminarAsientosDeDocumento } = await import('./asientos.js')
    await eliminarAsientosDeDocumento(uid)
  } catch (e) {
    console.warn('[sync] no se pudieron borrar los asientos de', uid, e)
  }
}

// Un fetch sin respuesta deja `corriendo` fijo en true y mata la
// cola para siempre (ni el evento online ni el intervalo vuelven
// a intentar). Cada envío lleva su propio AbortController y tope.
function conTimeout(ejecutar, ms, etiqueta) {
  return new Promise((resolve, reject) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      ctrl.abort()
      reject(new Error(`Tiempo de espera al sincronizar ${etiqueta}`))
    }, ms)
    Promise.resolve()
      .then(() => ejecutar({ signal: ctrl.signal }))
      .then(resolve, reject)
      .finally(() => clearTimeout(timer))
  })
}

// Recorre la cola entera y reintenta cada operación pendiente.
// - Una entrada que falla se conserva en la cola (se reintentará
//   en la próxima pasada) y no bloquea a las demás.
// - `compras_documento` se envía en lote y solo se borran los
//   documentos que el servidor confirmó.
// Devuelve { sincronizados, errores }.
export async function sincronizarCola(deps = {}) {
  const listar = deps.listar || listPendientes
  const borrar = deps.borrar || borrarPendiente
  const envios = deps.enviar || crearEnvios()
  const enviarCompras = deps.enviarCompras || enviarComprasPorDefecto
  const registrar = deps.registrar || marcarSincronizado
  const tipos = deps.tipos || TIPOS_SYNC
  const timeoutMs = deps.timeoutMs || 30000
  const empresaActual = deps.empresaIdActual || empresaActualId
  const empresaInicial = empresaActual()

  // AISLAMIENTO ENTRE EMPRESAS: si el usuario cambia de empresa a
  // mitad de la pasada, el header X-Empresa-Id y la cola leída dejan
  // de coincidir. Seguir enviando guardaría registros de A en el
  // tenant de B, y `borrar(p.id)` borraría por id un pendiente ajeno
  // de la cola de B (los ids son autoIncrement por base). En ese caso
  // se aborta: lo que falte queda intacto en la cola de su empresa.
  const cambioEmpresa = () => empresaActual() !== empresaInicial
  const abortado = () => ({ sincronizados, errores, abortado: true })

  let sincronizados = 0
  const errores = []

  for (const tipo of tipos) {
    if (cambioEmpresa()) return abortado()
    let pendientes
    try {
      pendientes = await listar(tipo)
    } catch (e) {
      errores.push({ tipo, error: mensajeDe(e) })
      continue
    }
    if (!pendientes.length) continue
    if (cambioEmpresa()) return abortado()

    if (tipo === 'compras_documento') {
      // Lote: se agrupa por uid (el último encolado gana) y se
      // confirma en un solo request.
      try {
        const porUid = new Map()
        for (const p of pendientes) {
          if (p && p.payload && p.payload.uid) porUid.set(p.payload.uid, p)
        }
        const docs = [...porUid.values()].map((p) => p.payload)
        const res = await conTimeout(
          (opts) => enviarCompras(docs, opts), timeoutMs, tipo
        )
        // El request ya salió con la empresa inicial; si cambió antes
        // de escribir localmente, no se toca la cola de la otra empresa.
        if (cambioEmpresa()) return abortado()
        const guardados = (res && res.documentos) || []
        const uids = new Set(guardados.map((d) => d && d.uid))
        for (const d of guardados) {
          if (d && d.uid) await registrar(d.uid, d)
        }
        // Rechazo definitivo: esa factura ya existe en la base (otra
        // computadora la guardó primero). Se descarta el ejemplar
        // local y su asiento y se saca de la cola: reintentarlo sería
        // rechazado siempre.
        const descartar = deps.descartarDuplicado || descartarDuplicado
        for (const e of (res && res.errores) || []) {
          if (!e || !e.duplicado || !e.uid || uids.has(e.uid)) continue
          for (const p of pendientes) {
            if (p && p.payload && p.payload.uid === e.uid) await borrar(p.id)
          }
          try {
            await descartar(e.uid)
          } catch (err) {
            console.warn('[sync] no se pudo descartar el duplicado', e.uid, err)
          }
          errores.push({ tipo, error: String(e.error || 'Ya está registrada esa factura.') })
        }
        for (const p of pendientes) {
          if (p && p.payload && uids.has(p.payload.uid)) {
            await borrar(p.id)
          }
        }
        // Cuenta documentos confirmados (los duplicados de uid
        // resuelven en un solo documento).
        sincronizados += uids.size
      } catch (e) {
        // El servidor sigue inaccesible: todo sigue pendiente.
        errores.push({ tipo, error: mensajeDe(e) })
      }
      continue
    }

    const enviar = envios[tipo]
    if (!enviar) continue
    for (const p of pendientes) {
      if (cambioEmpresa()) return abortado()
      try {
        await conTimeout(
          (opts) => enviar(p.payload, p, opts), timeoutMs, tipo
        )
        if (cambioEmpresa()) return abortado()
        await borrar(p.id)
        sincronizados += 1
      } catch (e) {
        // Una entrada tóxica no detiene el resto del tipo.
        errores.push({ tipo, error: mensajeDe(e) })
      }
    }
  }

  return { sincronizados, errores }
}

// Evita pasadas superpuestas (evento online + intervalo + carga).
let corriendo = false

export async function sincronizarAhora() {
  if (corriendo) return null
  corriendo = true
  try {
    return await sincronizarCola()
  } catch {
    return null
  } finally {
    corriendo = false
  }
}

let detenerAuto = null

// Reintentos automáticos:
//  - al cargar la app (recupera la cola de la sesión anterior),
//  - al volver la conexión (evento `online`),
//  - cada `intervaloMs` (por si la API cae con la red activa,
//    caso en el que el evento `online` no llega).
// Devuelve una función para detenerlo (útil en tests/HMR).
export function iniciarAutoSync({ intervaloMs = 120000, retrasoInicialMs = 3000 } = {}) {
  if (typeof window === 'undefined' || detenerAuto) return () => {}
  const alVolver = () => {
    sincronizarAhora()
  }
  window.addEventListener('online', alVolver)
  const timer = setInterval(alVolver, intervaloMs)
  const inicial = setTimeout(alVolver, retrasoInicialMs)
  detenerAuto = () => {
    window.removeEventListener('online', alVolver)
    clearInterval(timer)
    clearTimeout(inicial)
    detenerAuto = null
  }
  return detenerAuto
}
