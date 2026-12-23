// ============================================================
// DualLedger - Contexto de empresa activa
// ============================================================
// La empresa activa decide DÓNDE se guarda todo lo que se
// registre: facturas, proveedores, artículos, parámetros y
// procesos. La sesión (usuario + rol) NO cambia al cambiar de
// empresa: no hay que desloguearse (requisito del cliente: el
// proceso debe ser ágil, a diferencia de su app anterior).
//
// Reglas de permisos (utils/roles.js):
//   - empresa_crear / empresa_editar / empresa_eliminar:
//     solo Administrador.
//   - empresa_ver / empresa_seleccionar: ambos roles.
// ============================================================

import { puede } from './roles.js'

const CLAVE_LISTA = 'dualledger.empresas.v1'
const CLAVE_ACTIVA = 'dualledger.empresaActiva.v1'

const EMPRESA_DEFECTO = Object.freeze({
  id: 'emp-1',
  nombre: 'GRUPO HIERROCA',
  rif: 'J-500821484'
})

let empresas = null
let activaId = null
const oyentes = new Set()

// localStorage no existe en Node (tests): se usa sin persistencia.
function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function cargar() {
  if (empresas) return
  const s = storage()
  let lista = null
  if (s) {
    try {
      lista = JSON.parse(s.getItem(CLAVE_LISTA))
    } catch {
      lista = null
    }
  }
  empresas = Array.isArray(lista)
    ? lista.filter((e) => e && e.id && e.nombre && e.rif)
    : []
  // Copia (no el objeto congelado): las empresas se editan en memoria
  // (marcar matriz, cambiar ejercicio...) antes de persistir.
  if (!empresas.length) empresas = [{ ...EMPRESA_DEFECTO }]
  const guardada = s ? s.getItem(CLAVE_ACTIVA) : null
  activaId = empresas.some((e) => e.id === guardada) ? guardada : empresas[0].id
}

function persistir() {
  const s = storage()
  if (!s) return true
  try {
    s.setItem(CLAVE_LISTA, JSON.stringify(empresas))
    s.setItem(CLAVE_ACTIVA, activaId)
    return true
  } catch (e) {
    // Almacenamiento lleno o bloqueado (p. ej. muchas imágenes de empresa):
    // NO se finge que se guardó, el llamador decide qué hacer.
    console.error('[empresa] no se pudo guardar la lista de empresas:', e)
    return false
  }
}

function notificar() {
  oyentes.forEach((fn) => {
    try {
      fn()
    } catch {
      // Un oyente roto no debe frenar a los demás.
    }
  })
}

// === Imágenes de la empresa (logo, firma y sello) ===
// Se guardan como data URL (base64) dentro de la propia empresa:
// así viajan con ella a localStorage y, más adelante, al servidor.
const RE_ES_DATAURL_IMG = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i
// Límite por imagen. localStorage ronda los 5MB: dos imágenes de
// 400KB dejan holgadamente espacio al resto de la configuración.
export const TAM_MAX_IMAGEN = 400 * 1024

// Devuelve el error (o null si todo bien).
function validarImagen(valor, campo) {
  if (valor == null || valor === '') return null
  if (typeof valor !== 'string' || !RE_ES_DATAURL_IMG.test(valor)) {
    return `${campo} debe ser una imagen PNG, JPG, WEBP o SVG`
  }
  // length ≈ bytes del base64 (1,33x el binario).
  if (valor.length > TAM_MAX_IMAGEN) {
    return `${campo} supera el máximo de 400KB`
  }
  return null
}

function nuevoId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `emp-${crypto.randomUUID().slice(0, 8)}`
  }
  return `emp-${Date.now().toString(36)}`
}

// Mismo formato que exige el SENIAT y la API: letra V, E, J, P, G o C
// seguida de 9 dígitos (se acepta con guiones y dígito de verificación).
export function rifEmpresaValido(rif) {
  const r = String(rif || '').trim().toUpperCase().replace(/[\s-]/g, '')
  if (/^[VEJPGC]\d{9}\d$/.test(r)) return true // J5008214844 (con dígito de verificación)
  return /^[VEJPGC]\d{9}$/.test(r)
}

// Suscripción para que la UI se actualice al cambiar de empresa.
// Devuelve la función para cancelar la suscripción.
export function subscribeEmpresas(fn) {
  oyentes.add(fn)
  return () => oyentes.delete(fn)
}

export function listarEmpresas() {
  cargar()
  return empresas.map((e) => ({ ...e }))
}

export function empresaActiva() {
  cargar()
  const e = empresas.find((x) => x.id === activaId)
  return e ? { ...e } : null
}

// Cambiar de empresa: 2 clics, sin logout. Solo cambia el
// contexto de guardado; el usuario y su rol siguen igual.
export function setEmpresaActiva(id) {
  cargar()
  if (!empresas.some((e) => e.id === id)) {
    return { ok: false, error: 'Empresa no encontrada' }
  }
  activaId = id
  persistir()
  notificar()
  return { ok: true, empresa: empresaActiva() }
}

// Alta de empresa: requiere rol Administrador (además de la
// validación del servidor cuando exista /empresas).
export function crearEmpresa(datos, rol) {
  if (!puede(rol, 'empresa_crear')) {
    return { ok: false, error: 'Requiere rol Administrador' }
  }
  cargar()
  const nombre = String((datos && datos.nombre) || '').trim()
  const rif = String((datos && datos.rif) || '').trim().toUpperCase()
  const ejercicioDesde = (datos && datos.ejercicioDesde) || '01-01'
  const ejercicioHasta = (datos && datos.ejercicioHasta) || '12-31'
  if (!nombre) return { ok: false, error: 'Falta el nombre de la empresa' }
  if (!rif) return { ok: false, error: 'Falta el RIF' }
  if (!rifEmpresaValido(rif)) {
    return { ok: false, error: 'El RIF no tiene un formato válido (letra V, E, J, P, G o C + 9 dígitos)' }
  }
  if (empresas.some((e) => e.rif.toUpperCase() === rif)) {
    return { ok: false, error: 'Ya existe una empresa con ese RIF' }
  }
  // Marcar como matriz es configuración de empresas: solo Administrador.
  const esMatriz = !!(datos && datos.esMatriz)
  if (esMatriz && !puede(rol, 'empresa_editar')) {
    return { ok: false, error: 'Requiere rol Administrador' }
  }
  const matrizId = (datos && datos.matrizId) || null
  if (matrizId) {
    const matriz = empresas.find((e) => e.id === matrizId)
    if (!matriz || !matriz.esMatriz) {
      return { ok: false, error: 'La empresa matriz no existe' }
    }
  }
  // Requisito del cliente: al registrar la empresa son obligatorios
  // el nombre, el RIF, la firma digital y el sello húmedo/digital.
  if (!(datos && datos.firma)) {
    return { ok: false, error: 'Falta la firma digital de la empresa' }
  }
  if (!(datos && datos.sello)) {
    return { ok: false, error: 'Falta el sello húmedo/digital de la empresa' }
  }
  const errorLogo = validarImagen(datos.logo, 'El logo')
  if (errorLogo) return { ok: false, error: errorLogo }
  const errorFirma = validarImagen(datos.firma, 'La firma')
  if (errorFirma) return { ok: false, error: errorFirma }
  const errorSello = validarImagen(datos.sello, 'El sello')
  if (errorSello) return { ok: false, error: errorSello }
  const empresa = {
    id: nuevoId(),
    nombre,
    rif,
    ejercicioDesde,
    ejercicioHasta
  }
  if (datos.logo) empresa.logo = datos.logo
  if (datos.firma) empresa.firma = datos.firma
  if (datos.sello) empresa.sello = datos.sello
  if (esMatriz) {
    // Solo puede haber una matriz: se mueve la marca.
    for (const e of empresas) delete e.esMatriz
    empresa.esMatriz = true
  }
  if (matrizId && !esMatriz) empresa.matrizId = matrizId
  empresas.push(empresa)
  // Si no se pudo guardar (almacenamiento lleno), se deshace el alta:
  // mejor un error claro que una empresa que "desaparece" al recargar.
  if (!persistir()) {
    empresas = empresas.filter((e) => e.id !== empresa.id)
    return { ok: false, error: 'No hay espacio para guardar la empresa. Elimina datos o imágenes y reintenta.' }
  }
  notificar()
  return { ok: true, empresa: { ...empresa } }
}

// Edición de una empresa ya creada: se modifica en sitio (mismo id),
// así conserva todos sus datos (su IndexedDB va por id).
export function actualizarEmpresa(id, datos, rol) {
  if (!puede(rol, 'empresa_editar')) {
    return { ok: false, error: 'Requiere rol Administrador' }
  }
  cargar()
  const empresa = empresas.find((e) => e.id === id)
  if (!empresa) return { ok: false, error: 'Empresa no encontrada' }
  const d = datos || {}
  const nombre = String(d.nombre !== undefined ? d.nombre : empresa.nombre).trim()
  const rif = String(d.rif !== undefined ? d.rif : empresa.rif).trim().toUpperCase()
  if (!nombre) return { ok: false, error: 'Falta el nombre de la empresa' }
  if (!rif) return { ok: false, error: 'Falta el RIF' }
  if (!rifEmpresaValido(rif)) {
    return { ok: false, error: 'El RIF no tiene un formato válido (letra V, E, J, P, G o C + 9 dígitos)' }
  }
  if (empresas.some((e) => e.id !== id && e.rif.toUpperCase() === rif)) {
    return { ok: false, error: 'Ya existe una empresa con ese RIF' }
  }
  for (const [campo, etiqueta] of [['logo', 'El logo'], ['firma', 'La firma'], ['sello', 'El sello']]) {
    const error = validarImagen(d[campo], etiqueta)
    if (error) return { ok: false, error }
  }
  // Vínculo con la matriz: se puede marcar o desmarcar al editar.
  // Desmarcar NO borra datos: la empresa deja de heredar.
  if (d.matrizId !== undefined) {
    if (d.matrizId) {
      if (empresa.esMatriz) {
        return { ok: false, error: 'La matriz no puede heredar de otra empresa' }
      }
      const matriz = empresas.find((e) => e.id === d.matrizId && e.esMatriz)
      if (!matriz) return { ok: false, error: 'La empresa matriz no existe' }
      empresa.matrizId = matriz.id
    } else {
      delete empresa.matrizId
    }
  }
  empresa.nombre = nombre
  empresa.rif = rif
  if (d.ejercicioDesde) empresa.ejercicioDesde = d.ejercicioDesde
  if (d.ejercicioHasta) empresa.ejercicioHasta = d.ejercicioHasta
  for (const campo of ['logo', 'firma', 'sello']) {
    if (d[campo]) empresa[campo] = d[campo]
    else if (d[campo] === '') delete empresa[campo]
  }
  persistir()
  notificar()
  return { ok: true, empresa: { ...empresa } }
}

// La lista de empresas llega del servidor (fuente de verdad): se
// reemplazan las que el servidor conoce y se CONSERVAN las que solo
// existen en este equipo (creadas sin conexión o cuyo envío falló): se
// re-subirán en la próxima sincronización. Nunca se borra nada en
// local por un fallo de red.
export function aplicarEmpresasDesdeServidor(lista) {
  const delServidor = (Array.isArray(lista) ? lista : []).filter(
    (e) => e && e.id && e.nombre && e.rif
  )
  if (!delServidor.length) return { ok: false, error: 'El servidor no devolvió empresas' }
  cargar()
  const ids = new Set(delServidor.map((e) => e.id))
  const soloLocales = empresas.filter((e) => !ids.has(e.id))
  empresas = [...delServidor, ...soloLocales]
  const s = storage()
  // Conserva la activa actual (en memoria o persistida) si sigue existiendo.
  const guardada = s ? s.getItem(CLAVE_ACTIVA) : activaId
  activaId = empresas.some((e) => e.id === guardada) ? guardada : empresas[0].id
  persistir()
  notificar()
  return { ok: true, total: empresas.length, soloLocales: soloLocales.length }
}

// La empresa matriz (o null). Solo hay una.
export function empresaMatriz() {
  cargar()
  const m = empresas.find((e) => e.esMatriz)
  return m ? { ...m } : null
}

// Matriz de la que hereda una empresa (o null).
export function matrizDeEmpresa(empresaId) {
  cargar()
  const e = empresas.find((x) => x.id === empresaId)
  if (!e || !e.matrizId) return null
  const m = empresas.find((x) => x.id === e.matrizId)
  return m ? { ...m } : null
}

// Marca/desmarca una empresa como matriz (solo Administrador).
// Al marcar una, se desmarca la anterior: la matriz es única.
export function marcarEmpresaMatriz(id, esMatriz, rol) {
  if (!puede(rol, 'empresa_editar')) {
    return { ok: false, error: 'Solo el Administrador puede configurar la matriz' }
  }
  cargar()
  const empresa = empresas.find((e) => e.id === id)
  if (!empresa) return { ok: false, error: 'Empresa no encontrada' }
  if (esMatriz) {
    for (const e of empresas) {
      if (e.id !== id) delete e.esMatriz
    }
    empresa.esMatriz = true
    // La matriz no puede ser hija de otra.
    delete empresa.matrizId
  } else {
    delete empresa.esMatriz
  }
  persistir()
  notificar()
  return { ok: true, empresa: { ...empresa } }
}

// Baja de empresa: solo Administrador y nunca la activa.
export function eliminarEmpresa(id, rol) {
  if (!puede(rol, 'empresa_eliminar')) {
    return { ok: false, error: 'Requiere rol Administrador' }
  }
  cargar()
  if (id === activaId) {
    return { ok: false, error: 'No puedes eliminar la empresa activa' }
  }
  if (!empresas.some((e) => e.id === id)) {
    return { ok: false, error: 'Empresa no encontrada' }
  }
  empresas = empresas.filter((e) => e.id !== id)
  // Si era la matriz, las hijas quedan sin herencia (conservan sus datos).
  for (const e of empresas) {
    if (e.matrizId === id) delete e.matrizId
  }
  persistir()
  notificar()
  return { ok: true }
}
