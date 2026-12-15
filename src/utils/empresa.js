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
// Marca de sesión del selector inicial: al iniciar la aplicación (o un
// tab nuevo) se pide elegir el cliente/empresa antes de entrar. Se
// guarda en sessionStorage para no repetir el selector en cada recarga.
const CLAVE_ELEGIDA_SESION = 'dualledger.empresaElegidaSesion.v1'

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

// sessionStorage tampoco existe en Node: se usa sin persistencia.
function storageSesion() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null
  } catch {
    return null
  }
}

// ¿El usuario ya eligió empresa en esta sesión del navegador?
// El router lo usa para mostrar el selector inicial "Seleccionar
// Cliente" al iniciar, una sola vez por sesión.
export function empresaElegidaEnSesion() {
  const s = storageSesion()
  try {
    return !!(s && s.getItem(CLAVE_ELEGIDA_SESION))
  } catch {
    return false
  }
}

function marcarEmpresaElegida() {
  const s = storageSesion()
  try {
    if (s) s.setItem(CLAVE_ELEGIDA_SESION, '1')
  } catch {
    // Sin sessionStorage el selector reaparece: tolerable.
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
  if (!s) return
  try {
    s.setItem(CLAVE_LISTA, JSON.stringify(empresas))
    s.setItem(CLAVE_ACTIVA, activaId)
  } catch {
    // Almacenamiento lleno o bloqueado: la app sigue en memoria.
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
  // Elección explícita del usuario: el selector inicial no vuelve a
  // aparecer en esta sesión.
  marcarEmpresaElegida()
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
  persistir()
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
  if (empresas.some((e) => e.id !== id && e.rif.toUpperCase() === rif)) {
    return { ok: false, error: 'Ya existe una empresa con ese RIF' }
  }
  for (const [campo, etiqueta] of [['logo', 'El logo'], ['firma', 'La firma'], ['sello', 'El sello']]) {
    const error = validarImagen(d[campo], etiqueta)
    if (error) return { ok: false, error }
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
