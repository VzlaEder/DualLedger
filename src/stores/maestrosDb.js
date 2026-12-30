import { openDB } from 'idb'
import { empresaActiva, listarEmpresas } from '../utils/empresa.js'

// Base IndexedDB dedicada al módulo de compras (maestros + documentos).
// Se mantiene separada de "image-info-pwa" (stores/db.js) para no
// conflictuar con su versión y permitir evolucionar el esquema con idb.
//
// AISLAMIENTO POR EMPRESA (requisito del cliente): cada empresa tiene
// su propia base `dualledger-maestros__<empresa_id>`. Así, al cambiar
// de empresa con un clic (sin logout) se cambia de cajón completo:
// artículos, proveedores, cuentas, documentos y la cola de sync de una
// empresa nunca se mezclan con las de otra. Los 4 stores auxiliares
// (comprasDb, articulosDb, activosFijosDb, documentosNoFiscalesDb)
// delegan en getDB(), por lo que quedan aislados sin más cambios.
const DB_PREFIJO = 'dualledger-maestros'
const DB_VERSION = 10
// BD única anterior a multiempresa: sus datos pertenecen a la empresa
// que estaba activa al migrar (la semilla GRUPO HIERROCA).
const DB_LEGADO = DB_PREFIJO
const MARCA_MIGRACION = 'dualledger.empresasMigradas.v1'

// Nombre de la base para una empresa. Pura y testeable en Node.
export function nombreDbEmpresa(empresaId) {
  const id = String(empresaId || 'sin-empresa').replace(/[^a-zA-Z0-9_-]/g, '_')
  return `${DB_PREFIJO}__${id}`
}

function idEmpresaActiva() {
  const e = empresaActiva()
  return e ? e.id : 'sin-empresa'
}

// Esquema de object stores compartido por la BD multiempresa y la
// legado (misma versión, mismo esquema): una sola fuente de verdad.
//
// Se pasa como callback de `upgrade` de idb, así que recibe
// `(db, oldVersion, newVersion, tx)` donde `tx` es la transacción
// versionchange. `store()` cubre los dos casos:
//   · store NUEVO      → `createObjectStore` + todos sus índices.
//   · store EXISTENTE  → (upgrade v5→v6) no se puede re-crear; se abre
//                        con `tx.objectStore` y se añaden SOLO los
//                        índices que falten. Sin esto, subir de versión
//                        nunca añadiría `orden`/`activa` a `cuentas`.
function crearStores(db, oldVersion, newVersion, tx) {
  function store(nombre, keyPath, indices) {
    let s
    if (!db.objectStoreNames.contains(nombre)) {
      s = db.createObjectStore(nombre, { keyPath })
    } else if (tx) {
      s = tx.objectStore(nombre)
    } else {
      return null // sin transacción de upgrade: no se puede tocar
    }
    for (const [idx, campo] of indices) {
      if (!s.indexNames.contains(idx)) s.createIndex(idx, campo)
    }
    return s
  }

  // `cuentas`: índices base + los nuevos de v6 (`orden`, `activa`).
  store('cuentas', 'codigo', [
    ['nivel', 'nivel'],
    ['codigoPadre', 'codigoPadre'],
    ['grupo', 'grupo'],
    ['esMovimiento', 'esMovimiento'],
    ['orden', 'orden'],
    ['activa', 'activa']
  ])
  store('proveedores', 'rif', [['nombre', 'nombre']])
  store('conceptosIslr', 'codigo', [])
  store('parametros', 'clave', [])
  // `syncQueue` necesita autoIncrement: `agregarPendiente` hace `add`
  // sin id. Si el store ya existe, `createObjectStore` no corre y el
  // flag se conserva solo (no hay que re-declararlo).
  if (!db.objectStoreNames.contains('syncQueue')) {
    const q = db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true })
    q.createIndex('tipo', 'tipo')
    q.createIndex('pendiente', 'pendiente')
  } else if (tx) {
    const q = tx.objectStore('syncQueue')
    if (!q.indexNames.contains('tipo')) q.createIndex('tipo', 'tipo')
    if (!q.indexNames.contains('pendiente')) q.createIndex('pendiente', 'pendiente')
  }
  // Documentos del Libro de Compras (offline-first)
  store('comprasDocumentos', 'uid', [
    ['fecha', 'fecha'],
    ['rif', 'rif'],
    ['estado', 'estado'],
    ['sincronizado', 'sincronizado']
  ])
  // Comprobantes no fiscales: viven aparte del Libro de Compras.
  store('documentosNoFiscales', 'uid', [
    ['fecha', 'fecha'],
    ['numero', 'numero'],
    ['rif', 'rif']
  ])
  // Maestro de artículos (cuentas imputables en las facturas de compra).
  store('articulos', 'uid', [
    ['codigo', 'codigo'],
    ['nombre', 'nombre'],
    ['tipo', 'tipo'],
    ['grupoArticulos', 'grupoArticulos']
  ])
  // Activos fijos: alta, depreciación derivada y cuentas contables.
  store('activosFijos', 'uid', [
    ['codigo', 'codigo'],
    ['categoria', 'categoria'],
    ['estado', 'estado'],
    ['fechaAdquisicion', 'fechaAdquisicion']
  ])
  // Reglas del motor de aprendizaje de cuentas (§8 del diseño).
  store('reglasCuentas', 'id', [
    ['ambito', 'ambito'],
    ['activa', 'activa']
  ])
  // === NÓMINA (v7) ===
  // Empleados: datos personales, laborales y bancarios.
  store('empleados', 'uid', [
    ['cedula', 'cedula'],
    ['nombre', 'nombre'],
    ['activo', 'activo'],
    ['cargo', 'cargo'],
    ['departamento', 'departamento']
  ])
  // Conceptos de nómina: asignaciones, deducciones, fijos, variables.
  store('conceptosNomina', 'codigo', [
    ['tipo', 'tipo'],           // 'asignacion' | 'deduccion'
    ['calculo', 'calculo'],     // 'fijo' | 'porcentual' | 'formula'
    ['afectaIslr', 'afectaIslr'],
    ['activo', 'activo']
  ])
  // Nóminas procesadas (cabecera + líneas por empleado).
  store('nominas', 'uid', [
    ['periodo', 'periodo'],     // 'YYYY-MM'
    ['estado', 'estado'],       // 'borrador' | 'calculada' | 'pagada' | 'anulada'
    ['fechaProceso', 'fechaProceso']
  ])
  // Líneas de nómina (detalle por empleado).
  store('nominaLineas', 'uid', [
    ['nominaUid', 'nominaUid'],
    ['empleadoUid', 'empleadoUid'],
    ['conceptoCodigo', 'conceptoCodigo']
  ])
  // === CONTABILIZAR (v8) ===
  // Estado persistido de cada asiento generado (contabilizado/anulado).
  // Los asientos se regeneran en cada carga; aquí solo se guarda el
  // resultado del ciclo de vida para que no se pierda al recargar.
  store('estadosContables', 'id', [
    ['estado', 'estado']
  ])
  // === ASIENTOS CONTABLES (v10) ===
  // El asiento es una entidad persistente, no un cálculo efímero: se
  // crea al registrar la factura y de él se derivan el Libro Diario y
  // los libros de Compras/Ventas (misma fuente, sin descuadres).
  // `estado` y `uidOrigen` son los índices que sostienen ese flujo.
  store('asientos', 'uid', [
    ['fecha', 'fecha'],
    ['tipo', 'tipo'],
    ['estado', 'estado'],
    ['ambito', 'ambito'],
    ['uidOrigen', 'uidOrigen']
  ])
  // === RETENCIONES A TRABAJADORES (v9) ===
  // Pagos con retención ISLR a personas (fuera de nómina y fuera
  // del Libro de Compras). Ver services/retencionesTrabajadores.js.
  store('retencionesTrabajadores', 'uid', [
    ['fechaPago', 'fechaPago'],
    ['documento', 'documento'],
    ['concepto', 'concepto']
  ])
}

// Copia los datos de la BD única (pre-multiempresa) a la empresa que
// se esté abriendo. Idempotente: `put` sobrescribe por clave y la
// marca en localStorage evita repetirla.
async function migrarLegado(dbNueva) {
  let marca
  try {
    marca = localStorage.getItem(MARCA_MIGRACION)
  } catch {
    return // sin localStorage no hay dónde registrar: se reintenta
  }
  if (marca) return

  // Si el navegador lista las bases, comprobamos existencia sin
  // crear una basura vacía. Sin esa API, la marca de `upgrade` decide.
  let existia = true
  if (typeof indexedDB.databases === 'function') {
    try {
      const lista = await indexedDB.databases()
      existia = lista.some((d) => d && d.name === DB_LEGADO)
    } catch {
      existia = true
    }
  }
  if (!existia) {
    try {
      localStorage.setItem(MARCA_MIGRACION, '1')
    } catch { /* se reintentará en la próxima apertura */ }
    return
  }

  let dbVieja
  let creadaEnVivo = false
  try {
    dbVieja = await openDB(DB_LEGADO, DB_VERSION, {
      upgrade(db, oldVersion, newVersion, transaction) {
        // `oldVersion === 0` significa que la base NO existía y se acaba
        // de crear (no hay nada que copiar). Si era v5 y sube a v6, el
        // upgrade también dispara PERO hay datos: NO marcar como creada
        // en vivo, o se saltaría la migración del legado.
        if (oldVersion === 0) creadaEnVivo = true
        // Pasa la transacción para que `crearStores` pueda añadir los
        // índices de v6 a los stores ya existentes.
        crearStores(db, oldVersion, newVersion, transaction)
      }
    })
  } catch {
    return // BD legado ilegible: no bloquear el arranque
  }

  try {
    if (!creadaEnVivo) {
      for (const nombre of dbVieja.objectStoreNames) {
        if (!dbNueva.objectStoreNames.contains(nombre)) continue
        const filas = await dbVieja.getAll(nombre)
        if (!filas.length) continue
        const tx = dbNueva.transaction(nombre, 'readwrite')
        for (const f of filas) tx.store.put(f)
        await tx.done
      }
    }
  } catch (err) {
    console.warn('[maestrosDb] Migración legado incompleta:', err)
    return // sin marca: se reintenta en la próxima apertura
  } finally {
    dbVieja.close()
  }

  try {
    localStorage.setItem(MARCA_MIGRACION, '1')
  } catch { /* tolerable */ }
}

// Una promesa de conexión por empresa: se reutilizan mientras la
// sesión viva (IndexedDB admite varias conexiones abiertas).
const conexiones = new Map()

async function abrirEmpresa(empresaId) {
  const nombre = nombreDbEmpresa(empresaId)
  const db = await openDB(nombre, DB_VERSION, { upgrade: crearStores })
  // La BD legado solo se migra a la empresa que se abre primero.
  await migrarLegado(db)
  return db
}

// Abre la base de UNA empresa concreta (no necesariamente la activa).
// Lo usa la empresa matriz para copiar configuración a sus hijas.
export { abrirEmpresa as abrirDbEmpresa }

// Borra la base local de una empresa (al eliminarla desde el selector:
// el modal promete "se borrarán todos sus datos locales").
// En Node (tests) no hay indexedDB: no hace nada.
export async function borrarBaseDeEmpresa(empresaId) {
  if (typeof indexedDB === 'undefined') return { ok: false, error: 'IndexedDB no disponible' }
  const nombre = nombreDbEmpresa(empresaId)
  // Cerrar la conexión en caché para no bloquear el delete.
  const conexion = conexiones.get(empresaId)
  if (conexion) {
    try { (await conexion).close() } catch { /* ya cerrada */ }
    conexiones.delete(empresaId)
  }
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(nombre)
    req.onsuccess = () => resolve({ ok: true })
    req.onerror = () => resolve({ ok: false, error: String(req.error || 'Error borrando') })
    // Si otra pestaña la tiene abierta, se deja de borrar sin romper nada.
    req.onblocked = () => resolve({ ok: false, error: 'La base está en uso en otra pestaña' })
  })
}

// Devuelve la conexión de la empresa ACTIVA. Cambiar de empresa
// (2 clics, sin logout) cambia de base: es el punto único de
// aislamiento de datos de la aplicación.
function getDB() {
  const empresaId = idEmpresaActiva()
  if (!conexiones.has(empresaId)) {
    const promesa = abrirEmpresa(empresaId).catch((err) => {
      console.error('[maestrosDb] Error abriendo IndexedDB:', err)
      // Se descarta para que el siguiente intento la reabra.
      conexiones.delete(empresaId)
      throw err
    })
    conexiones.set(empresaId, promesa)
  }
  return conexiones.get(empresaId)
}

export { getDB }

// ¿Otra empresa ya tiene datos locales? Si la respuesta es sí, la
// instalación NO está vacía y el server (que todavía no separa por
// empresa) no debe rellenar esta empresa con registros ajenos.
// Es el guardia de las lecturas que hacen fallback a la API.
export async function hayDatosEnOtraEmpresa() {
  const activa = idEmpresaActiva()
  for (const e of listarEmpresas()) {
    if (e.id === activa) continue
    let db
    let creada = false
    try {
      // Sin versión: nunca actualiza ni borra una base existente;
      // si tuviéramos que crearla, `upgrade` lo delata y se elimina.
      db = await openDB(nombreDbEmpresa(e.id), undefined, {
        upgrade() {
          creada = true
        }
      })
    } catch {
      continue // base ilegible: no bloquea a las demás
    }
    try {
      if (creada) {
        db.close()
        db = null
        try {
          indexedDB.deleteDatabase(nombreDbEmpresa(e.id))
        } catch { /* best effort */ }
        continue
      }
      for (const store of db.objectStoreNames) {
        if ((await db.count(store)) > 0) return true
      }
    } finally {
      if (db) db.close()
    }
  }
  return false
}

// === Cuentas contables ===

// IndexedDB guarda con el algoritmo *structured clone*, que RECHAZA los
// proxies de Vue con `DataCloneError: #<Object> could not be cloned`.
// Cualquier registro leído de una lista reactiva y vuelto a guardar
// (spread, reparación de referencias, reapadronar…) viaja como proxy:
// aquí se devuelve a datos planos antes del `put`.
export function aPlano(v) {
  if (Array.isArray(v)) return v.map(aPlano)
  if (v && typeof v === 'object') {
    if (Object.prototype.toString.call(v) === '[object Date]') return v
    const salida = {}
    for (const k of Object.keys(v)) salida[k] = aPlano(v[k])
    return salida
  }
  return v
}

export async function saveCuentas(cuentas) {
  const db = await getDB()
  const tx = db.transaction('cuentas', 'readwrite')
  for (const c of cuentas) tx.store.put(aPlano(c))
  await tx.done
}

export async function getCuentas() {
  const db = await getDB()
  return db.getAll('cuentas')
}

export async function getCuenta(codigo) {
  const db = await getDB()
  return db.get('cuentas', codigo)
}

export async function getHijas(codigoPadre) {
  const db = await getDB()
  return db.getAllFromIndex('cuentas', 'codigoPadre', codigoPadre)
}

export async function countCuentas() {
  const db = await getDB()
  return db.count('cuentas')
}

// Borrado físico de una cuenta (la guarda de hijos/referencias vive en
// el endpoint `POST /accounts/delete` del back, en una transacción).
export async function borrarCuenta(codigo) {
  const db = await getDB()
  await db.delete('cuentas', codigo)
}

// Borrado en cascada explícito: varios códigos en una sola transacción
// (usado cuando el back acepta un borrado conjunto de rama).
export async function borrarCuentas(codigos) {
  const db = await getDB()
  const tx = db.transaction('cuentas', 'readwrite')
  for (const codigo of codigos) tx.store.delete(codigo)
  await tx.done
}

// === Proveedores ===

export async function saveProveedores(proveedores) {
  const db = await getDB()
  const tx = db.transaction('proveedores', 'readwrite')
  for (const p of proveedores) tx.store.put(aPlano(p))
  await tx.done
}

export async function getProveedores() {
  const db = await getDB()
  return db.getAll('proveedores')
}

export async function getProveedor(rif) {
  const db = await getDB()
  return db.get('proveedores', rif)
}

export async function countProveedores() {
  const db = await getDB()
  return db.count('proveedores')
}

export async function borrarProveedor(rif) {
  const db = await getDB()
  await db.delete('proveedores', rif)
}

// === Conceptos de retención ISLR ===

export async function saveConceptos(conceptos) {
  const db = await getDB()
  const tx = db.transaction('conceptosIslr', 'readwrite')
  for (const c of conceptos) tx.store.put(c)
  await tx.done
}

export async function getConceptos() {
  const db = await getDB()
  return db.getAll('conceptosIslr')
}

export async function countConceptos() {
  const db = await getDB()
  return db.count('conceptosIslr')
}

// === Parámetros (config y meta de importación) ===

export async function getParametro(clave) {
  const db = await getDB()
  const row = await db.get('parametros', clave)
  return row ? row.valor : null
}

export async function setParametro(clave, valor) {
  const db = await getDB()
  await db.put('parametros', { clave, valor })
}

// === Cola de sincronización (reintentos cuando el server está caído) ===

// Cada pendiente guarda la empresa a la que pertenece: aunque la cola
// vive en la base de la empresa, el back necesita el `empresa_id` al
// recibirlo para guardar el registro en el tenant correcto.
export async function agregarPendiente(tipo, payload, meta = {}) {
  const db = await getDB()
  await db.add('syncQueue', {
    tipo,
    empresa_id: idEmpresaActiva(),
    pendiente: true,
    intentos: 0,
    payload,
    meta,
    creadoEn: Date.now()
  })
}

export async function listPendientes(tipo) {
  const db = await getDB()
  return db.getAllFromIndex('syncQueue', 'tipo', tipo)
}

export async function borrarPendiente(id) {
  const db = await getDB()
  await db.delete('syncQueue', id)
}

// === Empleados ===

export async function saveEmpleados(empleados) {
  const db = await getDB()
  const tx = db.transaction('empleados', 'readwrite')
  for (const e of empleados) tx.store.put(aPlano(e))
  await tx.done
}

export async function getEmpleados() {
  const db = await getDB()
  return db.getAll('empleados')
}

export async function getEmpleado(uid) {
  const db = await getDB()
  return db.get('empleados', uid)
}

export async function getEmpleadoPorCedula(cedula) {
  const db = await getDB()
  return db.getFromIndex('empleados', 'cedula', cedula)
}

export async function countEmpleados() {
  const db = await getDB()
  return db.count('empleados')
}

export async function borrarEmpleado(uid) {
  const db = await getDB()
  await db.delete('empleados', uid)
}

// === Conceptos de Nómina ===

export async function saveConceptosNomina(conceptos) {
  const db = await getDB()
  const tx = db.transaction('conceptosNomina', 'readwrite')
  for (const c of conceptos) tx.store.put(aPlano(c))
  await tx.done
}

export async function getConceptosNomina() {
  const db = await getDB()
  return db.getAll('conceptosNomina')
}

export async function getConceptoNomina(codigo) {
  const db = await getDB()
  return db.get('conceptosNomina', codigo)
}

export async function getConceptosNominaPorTipo(tipo) {
  const db = await getDB()
  return db.getAllFromIndex('conceptosNomina', 'tipo', tipo)
}

export async function borrarConceptoNomina(codigo) {
  const db = await getDB()
  await db.delete('conceptosNomina', codigo)
}

// === Nóminas (cabeceras) ===

export async function saveNominas(nominas) {
  const db = await getDB()
  const tx = db.transaction('nominas', 'readwrite')
  for (const n of nominas) tx.store.put(aPlano(n))
  await tx.done
}

export async function getNominas() {
  const db = await getDB()
  return db.getAll('nominas')
}

export async function getNomina(uid) {
  const db = await getDB()
  return db.get('nominas', uid)
}

export async function getNominasPorPeriodo(periodo) {
  const db = await getDB()
  return db.getAllFromIndex('nominas', 'periodo', periodo)
}

export async function borrarNomina(uid) {
  const db = await getDB()
  await db.delete('nominas', uid)
}

// === Líneas de Nómina ===

export async function saveNominaLineas(lineas) {
  const db = await getDB()
  const tx = db.transaction('nominaLineas', 'readwrite')
  for (const l of lineas) tx.store.put(aPlano(l))
  await tx.done
}

export async function getNominaLineas(nominaUid) {
  const db = await getDB()
  return db.getAllFromIndex('nominaLineas', 'nominaUid', nominaUid)
}

export async function getNominaLineasPorEmpleado(empleadoUid) {
  const db = await getDB()
  return db.getAllFromIndex('nominaLineas', 'empleadoUid', empleadoUid)
}

export async function borrarNominaLineas(nominaUid) {
  const db = await getDB()
  const tx = db.transaction('nominaLineas', 'readwrite')
  const lineas = await db.getAllFromIndex('nominaLineas', 'nominaUid', nominaUid)
  for (const l of lineas) tx.store.delete(l.uid)
  await tx.done
}

// === Estados de asientos contables (Contabilizar) ===
// Los asientos se regeneran desde documentos/nóminas en cada carga;
// aquí solo persiste el ciclo de vida (contabilizado / anulado) para
// que el estado sobreviva a un recargo o cambio de empresa.

export async function getEstadosContables() {
  const db = await getDB()
  const lista = await db.getAll('estadosContables')
  const mapa = {}
  for (const e of lista) mapa[e.id] = e.estado
  return mapa
}

export async function guardarEstadoContable(id, estado) {
  const db = await getDB()
  await db.put('estadosContables', {
    id,
    estado,
    actualizadoEn: new Date().toISOString()
  })
}

// === Asientos contables persistidos (v10) ===
// El asiento se crea al registrar el documento y vive en la BD: el
// Libro Diario y los libros de Compras/Ventas se leen de aquí, así que
// no pueden divergir del asiento. `uid` es estable
// (`<tipo>:<uidOrigen>`), por lo que volver a generar el mismo
// documento sobrescribe su asiento en lugar de duplicarlo.

// Serializa un asiento para IndexedDB: los números no deben viajar
// como NaN y `lineas` se guarda como copia plana.
function aPlanoAsiento(a) {
  const lineas = (Array.isArray(a.lineas) ? a.lineas : []).map((l) => ({
    cuenta: String(l.cuenta || ''),
    debe: Number(l.debe) || 0,
    haber: Number(l.haber) || 0,
    concepto: String(l.concepto || '')
  }))
  return {
    uid: a.uid,
    fecha: a.fecha || '',
    tipo: a.tipo || '',
    ambito: a.ambito === 'ventas' || a.ambito === 'manual' ? a.ambito : 'compras',
    numeroDocumento: a.numeroDocumento || '',
    proveedor: a.proveedor || '',
    rif: a.rif || '',
    descripcion: a.descripcion || '',
    origen: a.origen || '',
    uidOrigen: a.uidOrigen || '',
    lineas,
    totalDebe: Number(a.totalDebe) || 0,
    totalHaber: Number(a.totalHaber) || 0,
    cuadrado: !!a.cuadrado,
    estado: a.estado || 'generado',
    // Marca de asiento editado a mano: la regeneración desde el
    // documento lo respeta y ya no lo sobrescribe.
    modificado: !!a.modificado,
    modificadoEn: a.modificadoEn || '',
    creadoEn: a.creadoEn || new Date().toISOString(),
    actualizadoEn: new Date().toISOString()
  }
}

export async function getAsientos() {
  const db = await getDB()
  return db.getAll('asientos')
}

export async function getAsiento(uid) {
  const db = await getDB()
  return db.get('asientos', uid)
}

export async function getAsientosPorOrigen(uidOrigen) {
  const db = await getDB()
  return db.getAllFromIndex('asientos', 'uidOrigen', uidOrigen)
}

// Guarda (o sobrescribe) un asiento. Si ya existía, se conserva su
// `estado` salvo que el nuevo lo traiga explícito: así un documento
// corregido actualiza sus importes sin perder la marca de
// "contabilizado" ni la de "anulado".
export async function guardarAsiento(a) {
  const db = await getDB()
  const previo = a.uid ? await db.get('asientos', a.uid) : null
  const fila = aPlanoAsiento({
    ...a,
    estado: a.estado || (previo ? previo.estado : 'generado'),
    creadoEn: previo ? previo.creadoEn : undefined
  })
  await db.put('asientos', fila)
  return fila
}

export async function guardarAsientos(lista) {
  const guardados = []
  for (const a of lista || []) {
    if (!a || !a.uid) continue
    guardados.push(await guardarAsiento(a))
  }
  return guardados
}

export async function setEstadoAsiento(uid, estado) {
  const db = await getDB()
  const previo = await db.get('asientos', uid)
  if (!previo) return null
  const fila = { ...previo, estado, actualizadoEn: new Date().toISOString() }
  await db.put('asientos', fila)
  // Se refleja también en el mapa de estados legado, por compatibilidad
  // con pantallas que todavía lean getEstadosContables().
  await guardarEstadoContable(uid, estado)
  return fila
}

// Elimina todos los asientos derivados de un documento (p. ej. al
// borrar la factura) para no dejar asientos huérfanos.
export async function borrarAsientosPorOrigen(uidOrigen) {
  const db = await getDB()
  const lista = await db.getAllFromIndex('asientos', 'uidOrigen', uidOrigen)
  const tx = db.transaction('asientos', 'readwrite')
  for (const a of lista) tx.store.delete(a.uid)
  await tx.done
  return lista.length
}

// Elimina un asiento concreto por su uid.
export async function borrarAsiento(uid) {
  const db = await getDB()
  await db.delete('asientos', uid)
}

// === Retenciones de ISLR a trabajadores (v9) ===

export async function getRetencionesTrabajadores() {
  const db = await getDB()
  return db.getAll('retencionesTrabajadores')
}

export async function saveRetencionTrabajador(r) {
  const db = await getDB()
  await db.put('retencionesTrabajadores', aPlano(r))
}

export async function borrarRetencionTrabajador(uid) {
  const db = await getDB()
  await db.delete('retencionesTrabajadores', uid)
}
