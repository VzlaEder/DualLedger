// ============================================================
// Capturas del manual de usuario (headless Chrome + CDP)
// ============================================================
// Toma las capturas del manual SIN depender de la ventana del
// escritorio: lanza Chrome en modo headless con depuración remota
// y habla con él por WebSocket (CDP) usando solo APIs de Node.
//
//   node tools/capturas-manual.mjs
//
// Requiere: Vite en http://localhost:3000 y la API en :8787.
// Salida:  pdf/capturas/*.png (relativo a la raíz del proyecto
//          Dual, se resuelve relativo a este archivo).
// ============================================================

import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dir = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(__dir, '..', '..') // .../trabajo Dual
const OUT = join(RAIZ, 'pdf', 'capturas')

const BASE = 'http://localhost:3000'
const PORT = 9333
const PERFIL = join(process.env.TEMP || '.', 'dualledger-capturas-chrome')

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
].find((p) => existsSync(p))

if (!CHROME) throw new Error('No se encontró Chrome')

// ------------------------------------------------------------
// Utilidades
// ------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('·', ...a)

async function fetchJson(url, opts) {
  const r = await fetch(url, opts)
  return r.json()
}

// ------------------------------------------------------------
// Cliente CDP mínimo (WebSocket nativo de Node)
// ------------------------------------------------------------
let ws
let seq = 0
const pendientes = new Map()

function conectar(url) {
  return new Promise((ok, mal) => {
    ws = new WebSocket(url)
    ws.onopen = () => ok()
    ws.onerror = (e) => mal(new Error('WebSocket: ' + e.message))
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pendientes.has(msg.id)) {
        const { res, mal } = pendientes.get(msg.id)
        pendientes.delete(msg.id)
        msg.error ? mal(new Error(msg.error.message)) : res(msg.result)
      }
    }
  })
}

function cmd(method, params = {}) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((res, mal) => pendientes.set(id, { res, mal }))
}

async function js(expr) {
  const r = await cmd('Runtime.evaluate', {
    expression: expr,
    returnByValue: true,
    awaitPromise: true
  })
  if (r.exceptionDetails) {
    const det = r.exceptionDetails
    const desc = (det.exception && (det.exception.description || det.exception.className)) || det.text
    throw new Error('JS [' + String(desc).slice(0, 160) + '] en: ' + String(expr).slice(0, 200))
  }
  return r.result ? r.result.value : null
}

async function until(expr, ms = 20000, que = expr) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    try {
      if (await js(expr)) return true
    } catch { /* sigue intentando */ }
    await sleep(150)
  }
  throw new Error('Timeout esperando: ' + String(que).slice(0, 120))
}

async function goto(url) {
  await cmd('Page.navigate', { url })
  await until('document.readyState === "complete"', 20000, 'readyState')
}

async function shot(nombre, full = false) {
  // Cierra los toasts (Vue los monta y tardan en desaparecer) para
  // que no tapen el contenido de la captura.
  await js(
    `[...document.querySelectorAll('.toast-close')].forEach(b=>b.click()); true`
  )
  await sleep(250)
  const r = await cmd('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: full,
    fullPage: full
  })
  const ruta = join(OUT, nombre)
  writeFileSync(ruta, Buffer.from(r.data, 'base64'))
  log('captura →', nombre)
  return ruta
}

// Scrolla un elemento al inicio de la vista (para que los modales
// largos no se corten por arriba).
async function centrar(selector) {
  await js(
    `(() => { const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.scrollTop=0; el.scrollIntoView({block:'start'}); return true })()`
  )
  await sleep(200)
}

// Pone arriba del todo cualquier contenedor con scroll (modal, backdrop
// y la propia página) para que los modales largos no se corten.
async function scrollTopModal() {
  await js(
    `(() => { window.scrollTo(0,0); document.documentElement.scrollTop=0; document.body.scrollTop=0; document.querySelectorAll('.modal, .modal-backdrop, [role=dialog], [class*=modal]').forEach(el=>{ el.scrollTop=0 }); return true })()`
  )
  await sleep(300)
}

// ------------------------------------------------------------
// Helpers de UI (funcionan con el DOM de DualLedger)
// ------------------------------------------------------------
const clickBtn = (texto) =>
  `(() => { const b=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null && x.innerText.trim().includes(${JSON.stringify(texto)})); if(!b) return false; b.click(); return true })()`

const clickEn = (scope, texto) =>
  `(() => { const s=document.querySelector(${JSON.stringify(scope)}); if(!s) return false; const b=[...s.querySelectorAll('button')].find(x=>x.innerText.trim().includes(${JSON.stringify(texto)})); if(!b) return false; b.click(); return true })()`

const setVal = (exprEl, valor) =>
  `(() => { const el=${exprEl}; if(!el) return false; el.focus(); el.value=${JSON.stringify(valor)}; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); el.dispatchEvent(new Event('blur',{bubbles:true})); return true })()`

// OJO: el ternario va ENTRE paréntesis; sin ellos `.includes(...)`
// se colgaría solo de la rama vacía y la expresión devolvería el
// texto completo (siempre truthy), invalidando todos los `until`.
const textoMain = `(document.querySelector('main') ? document.querySelector('main').innerText : '')`

// Clic con verificación: lanza un error claro si el botón no está.
async function clic(expr, que) {
  const ok = await js(expr)
  if (!ok) throw new Error('No encontré el control: ' + que)
}

async function clickPorLabel(label, scope = 'main') {
  const ok = await js(
    `(() => { const labs=[...document.querySelectorAll(${JSON.stringify(scope + ' label')})]; const l=labs.find(x=>x.innerText.trim().startsWith(${JSON.stringify(label)})); if(!l) return false; const w=l.closest('.field')||l.parentElement; const b=w.querySelector('button'); if(!b) return false; b.click(); return true })()`
  )
  if (!ok) throw new Error('No encontré el botón del campo: ' + label)
}

async function elegirCuentaModal(busqueda, contiene) {
  await until(
    `!!document.querySelector('.modal-backdrop .search-input, .modal-backdrop input')`,
    8000,
    'modal de cuentas'
  )
  await js(
    `(() => { const i=document.querySelector('.modal-backdrop input'); i.focus(); i.value=${JSON.stringify(busqueda)}; i.dispatchEvent(new Event('input',{bubbles:true})); return true })()`
  )
  await until(
    `[...document.querySelectorAll('.modal-backdrop .modal-item, .modal-backdrop .acct-item, .modal-backdrop button')].some(b=>b.innerText.includes(${JSON.stringify(contiene)}))`,
    8000,
    'cuenta ' + contiene
  )
  await js(
    `(() => { const items=[...document.querySelectorAll('.modal-backdrop .modal-item, .modal-backdrop .acct-item, .modal-backdrop button')]; const t=items.find(b=>b.innerText.includes(${JSON.stringify(contiene)}) && !b.innerText.includes('Por Cobrar')); if(!t) return false; t.click(); return true })()`
  )
}

async function elegirCuentaSelector(buscador, contiene) {
  await until(`!!document.querySelector('.acct-selector .search-input')`, 8000, 'selector de cuentas')
  await js(
    `(() => { const i=document.querySelector('.acct-selector .search-input'); i.focus(); i.value=${JSON.stringify(buscador)}; i.dispatchEvent(new Event('input',{bubbles:true})); return true })()`
  )
  await until(
    `[...document.querySelectorAll('.acct-selector .acct-item')].some(i=>i.innerText.includes(${JSON.stringify(contiene)}))`,
    8000,
    'cuenta ' + contiene
  )
  await js(
    `(() => { const t=[...document.querySelectorAll('.acct-selector .acct-item')].find(i=>i.innerText.includes(${JSON.stringify(contiene)})); if(!t) return false; t.click(); return true })()`
  )
}

// ------------------------------------------------------------
// Flujo de capturas
// ------------------------------------------------------------
async function main() {
  mkdirSync(OUT, { recursive: true })

  // Token de la API (la app está offline-first pero la sesión va en JWT)
  const login = await fetchJson('http://127.0.0.1:8787/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: '8b7hxwzg9m68djapf2tpwzcj' })
  })
  const token = login.token
  if (!token) throw new Error('Login falló: ' + JSON.stringify(login).slice(0, 200))

  // Chrome headless con depuración remota
  rmSync(PERFIL, { recursive: true, force: true })
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PERFIL}`,
      '--window-size=1440,900',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      'about:blank'
    ],
    { stdio: 'ignore' }
  )

  try {
    // Espera al endpoint de DevTools
    let version = null
    for (let i = 0; i < 60 && !version; i++) {
      try {
        version = await fetchJson(`http://127.0.0.1:${PORT}/json/version`)
      } catch { await sleep(250) }
    }
    if (!version) throw new Error('Chrome no levantó DevTools')

    // Pestaña nueva
    const tgt = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(BASE + '/#/login')}`, { method: 'PUT' })
      .then((r) => r.json())
      .catch(() => null)
    const objetivo = tgt || (await fetchJson(`http://127.0.0.1:${PORT}/json/list`)).find((t) => t.type === 'page')
    await conectar(objetivo.webSocketDebuggerUrl)
    await cmd('Page.enable')
    await cmd('Runtime.enable')

    // ---- 00 · Login ----
    await goto(`${BASE}/#/login`)
    await until(`document.body.innerText.includes('ACCESO')`, 20000, 'pantalla de login')
    await shot('00-login.png')

    // Sesión inyectada (mismo origen → localStorage permitido).
    // OJO: auth.js lee la sesión UNA sola vez al cargar el módulo, así
    // que hay que recargar la página para que el guard la acepte; luego
    // se navega de nuevo a la ruta deseada.
    await js(
      `localStorage.setItem('dualledger:session', ${JSON.stringify(
        JSON.stringify({ token, user: { username: 'admin', rol: 'Administrador' }, expiraEn: Math.floor(Date.now() / 1000) + 86400 * 30 })
      )}); true`
    )
    await cmd('Page.reload', { ignoreCache: true })
    await until('document.readyState === "complete"', 20000, 'readyState tras recarga')
    await sleep(800)

    // ---- 01 · Plan de Cuentas ----
    await goto(`${BASE}/#/contabilidad/plan-cuentas`)
    await until(`${textoMain}.includes('Plan de Cuentas')`, 20000, 'Plan de Cuentas')
    await sleep(600)
    log('main al entrar:', (await js(`${textoMain}`)).replace(/\n/g, ' | ').slice(0, 500))
    const yaCargado = await js(`${textoMain}.includes('185 de 185')`)
    log('debug ¿yaCargado?', yaCargado, '| tipo:', typeof yaCargado)
    if (!yaCargado) {
      log('DB vacía → siembro el catálogo')
      await js(clickBtn('Cargar catálogo corregido'))
      await until(
        `[...document.querySelectorAll('[role=alertdialog],[class*=modal]')].some(m=>m.innerText.includes('Se cargarán las 185'))`,
        10000,
        'confirmación del catálogo'
      )
      await js(`(() => { const m=[...document.querySelectorAll('[role=alertdialog],[class*=modal]')].find(x=>x.innerText.includes('Se cargarán las 185')); const b=m && [...m.querySelectorAll('button')].find(x=>x.innerText.trim()==='Cargar'); if(!b) return false; b.click(); return true })()`)
      await until(`${textoMain}.includes('185 de 185')`, 20000, '185 cuentas')
      await sleep(400)
    }
    await shot('01-plan-cuentas.png')
    log('debug filas tras captura 01:', await js(`document.querySelectorAll('main tbody tr').length`))

    // ---- 02 · Diálogo "Nueva cuenta" ----
    await js(clickBtn('+ Nueva cuenta'))
    await until(
      `[...document.querySelectorAll('[class*=modal],[role=dialog]')].some(m=>m.innerText.includes('Nueva cuenta'))`,
      10000,
      'diálogo nueva cuenta'
    )
    await sleep(300)
    await centrar('[class*=modal] .modal-body, [class*=modal] , [role=dialog]')
    await scrollTopModal()
    // El header fijo (~150px) tapa la parte alta del modal; en una
    // ventana baja el usuario real vería lo mismo, así que para la
    // captura empujamos el diálogo por debajo del encabezado.
    await js(
      `(() => { const bd=document.querySelector('.modal-backdrop'); if(!bd) return false; bd.setAttribute('data-manual-pad','1'); bd.style.paddingTop='160px'; return true })()`
    )
    await sleep(250)
    await shot('02-plan-cuentas-nueva.png')
    await js(
      `(() => { const bd=document.querySelector('.modal-backdrop'); if(bd){ bd.style.paddingTop=''; bd.removeAttribute('data-manual-pad') } return true })()`
    )
    log('debug filas con modal abierto:', await js(`document.querySelectorAll('main tbody tr').length`))
    await js(`(() => { const m=[...document.querySelectorAll('[class*=modal],[role=dialog]')].find(x=>x.innerText.includes('Nueva cuenta')); if(!m) return false; const b=[...m.querySelectorAll('button')].find(x=>x.innerText.trim()==='Cancelar'); if(!b) return false; b.click(); return true })()`)
    await until(
      `![...document.querySelectorAll('[class*=modal],[role=dialog]')].some(m=>m.innerText.includes('Nueva cuenta'))`,
      10000,
      'cierre del diálogo nueva cuenta'
    )
    await sleep(500)
    log('main tras cancelar:', (await js(`${textoMain}`)).replace(/\n/g, ' | ').slice(0, 400))

    // ---- Configura la cuenta Inventario (para la herencia) ----
    await js(setVal(`[...document.querySelectorAll('main input')].find(i=>(i.placeholder||'').includes('Buscar'))`, 'Inventario'))
    // Espera a que el filtro reduzca la tabla (sin filtro hay 185 filas)
    {
      let visto = ''
      const fin = Date.now() + 10000
      while (Date.now() < fin) {
        const n = await js(`document.querySelectorAll('main tbody tr').length`)
        const v = await js(`(() => { const i=[...document.querySelectorAll('main input')].find(i=>(i.placeholder||'').includes('Buscar')); return i ? i.value : 'SIN' })()`)
        const estado = `filas=${n} valor=${JSON.stringify(v)}`
        if (estado !== visto) { log('debug filtro:', estado); visto = estado }
        if (n > 0 && n < 10) break
        await sleep(400)
      }
      const n = await js(`document.querySelectorAll('main tbody tr').length`)
      if (!(n > 0 && n < 10)) throw new Error('Timeout esperando: tabla filtrada (' + visto + ')')
    }
    const filas = await js(`[...document.querySelectorAll('main tbody tr')].map(r=>r.innerText.replace(/\\n/g,' | ').slice(0,80))`)
    log('filas tras buscar:', JSON.stringify(filas))
    await clic(`(() => { const row=[...document.querySelectorAll('main tbody tr')].find(r=>r.innerText.includes('Inventario')); if(!row) return false; const b=[...row.querySelectorAll('button')].find(x=>x.innerText.trim().startsWith('Editar')); if(!b) return false; b.click(); return true })()`, 'botón Editar de Inventario')
    await until(
      `[...document.querySelectorAll('[class*=modal],[role=dialog]')].some(m=>m.innerText.includes('Editar 1.1.2.01.004'))`,
      10000,
      'diálogo editar'
    )
    await js(`(() => { const m=[...document.querySelectorAll('[class*=modal],[role=dialog]')].find(x=>x.innerText.includes('Editar 1.1.2.01.004')); if(!m) return false; const s=[...m.querySelectorAll('select')]; const set=(el,v)=>{ const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set; d.call(el,v); el.dispatchEvent(new Event('change',{bubbles:true})); }; if(s[2]) set(s[2],'Producto'); if(s[3]) set(s[3],'16%'); const g=[...m.querySelectorAll('input')].find(i=>(i.placeholder||'')==='Opcional'); if(g){ g.focus(); g.value='Suministros'; g.dispatchEvent(new Event('input',{bubbles:true})); g.dispatchEvent(new Event('blur',{bubbles:true})); } const b=[...m.querySelectorAll('button')].find(x=>x.innerText.trim()==='Guardar'); if(!b) return false; b.click(); return true })()`)
    await until(
      `![...document.querySelectorAll('[class*=modal],[role=dialog]')].some(m=>m.innerText.includes('Editar 1.1.2.01.004'))`,
      10000,
      'cierre del diálogo'
    )
    log('cuenta 1.1.2.01.004 configurada')

    // ---- 03 · Proveedores (cuenta predeterminada + catálogo ISLR) ----
    await goto(`${BASE}/#/compras/proveedores`)
    await until(`${textoMain}.includes('Proveedores')`, 20000, 'Proveedores')
    await js(clickBtn('+ Nuevo'))
    await until(`${textoMain}.includes('Nuevo proveedor')`, 10000, 'ficha nueva')
    await js(setVal(`[...document.querySelectorAll('main input')].find(i=>(i.placeholder||'').includes('J500821484'))`, 'J-30674829-6'))
    await js(
      `(() => { const l=[...document.querySelectorAll('main label')].find(x=>x.innerText.includes('Nombre / Razón social')); if(!l) return false; const i=l.closest('.field').querySelector('input'); i.focus(); i.value='FERRETERÍA EL TRABAJO, C.A.'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('blur',{bubbles:true})); return true })()`
    )
    await clickPorLabel('Cuenta predeterminada')
    await elegirCuentaSelector('honorarios contadores', 'Honorarios Contadores')
    await sleep(300)
    await shot('03-proveedores-cuenta.png')
    await clic(clickEn('main', 'Guardar'), 'botón Guardar del proveedor')
    {
      let visto = ''
      const fin = Date.now() + 15000
      while (Date.now() < fin) {
        const estado = await js(
          `[...document.querySelectorAll('[class*=modal],[role=alertdialog],[role=dialog]')].filter(m=>m.offsetParent!==null).map(m=>m.innerText.replace(/\\n/g,' | ').slice(0,180)).join(' /// ')`
        )
        const enListado = await js(`${textoMain}.includes('1 de 1')`)
        if (estado !== visto) { log('debug tras Guardar:', estado || '(sin modales)', '| listado:', enListado); visto = estado }
        if (enListado && !estado) break
        await sleep(500)
      }
      if (!(await js(`${textoMain}.includes('1 de 1')`))) throw new Error('Timeout esperando: proveedor guardado (último: ' + visto + ')')
    }
    log('proveedor guardado')

    // ---- 04 · Artículos (herencia de configuración) ----
    await goto(`${BASE}/#/compras/articulos`)
    await until(`${textoMain}.includes('Artículos')`, 20000, 'Artículos')
    await js(clickBtn('+ Nuevo'))
    await until(`${textoMain}.includes('Nuevo artículo')`, 10000, 'ficha de artículo')
    await js(setVal(`[...document.querySelectorAll('main input')].find(i=>(i.placeholder||'').includes('1.1.1.01.004'))`, 'INV-MAT-01'))
    await js(setVal(`[...document.querySelectorAll('main input')].find(i=>(i.placeholder||'')==='Nombre del artículo')`, 'Resma de papel tamaño carta'))
    await clickPorLabel('C.C Compra')
    await elegirCuentaSelector('Inventario', 'Inventario')
    await until(`!!document.querySelector('.herencia')`, 10000, 'hint de herencia')
    // El mensaje de herencia va al inicio de la pestaña; lo traemos a
    // la vista (compensando el header fijo) junto con Tipo/IVA.
    await js(
      `(() => { const h=document.querySelector('.herencia'); if(!h) return false; const y=h.getBoundingClientRect().top + window.scrollY - 230; window.scrollTo(0, Math.max(0, y)); return true })()`
    )
    await sleep(400)
    await shot('04-articulos-herencia.png')
    await clic(clickEn('main', 'Guardar'), 'botón Guardar del artículo')
    await until(`${textoMain}.includes('1 de 1')`, 15000, 'artículo guardado')
    log('artículo guardado')

    // ---- Factura 1 (aprende la regla) ----
    await goto(`${BASE}/#/compras/compras-diarias`)
    await until(`${textoMain}.includes('Compras diarias')`, 20000, 'Compras diarias')
    await clic(clickBtn('+ Nuevo'), 'botón + Nuevo de compras diarias')
    await until(`${textoMain}.includes('Nueva factura')`, 10000, 'formulario de factura')
    await crearFactura({ numero: 'FC-000123' })
    log('factura FC-000123 guardada (regla aprendida)')

    // ---- 05 · Sugerencia del motor de reglas ----
    await js(clickBtn('+ Nuevo'))
    await until(`${textoMain}.includes('Nueva factura')`, 10000, 'factura nueva')
    await agregarLinea()
    await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.innerText.trim()==='Encabezado'); if(!b) return false; b.click(); return true })()`, 'pestaña Encabezado')
    await clickPorLabel('Proveedor')
    await elegirListaModal('FERRETERÍA')
    // Cambia la cuenta elegida para que la sugerencia se note
    await clic(`(() => { const labs=[...document.querySelectorAll('main label')]; const l=labs.find(x=>/C\\.C Compra/.test(x.innerText)); if(!l) return false; const b=l.closest('.field').querySelector('button'); if(!b) return false; b.click(); return true })()`, 'campo C.C Compra')
    await elegirCuentaModal('Inventario', 'Inventario')
    await until(`!!document.querySelector('.sugerencia')`, 10000, 'chip de sugerencia')
    await js(
      `(() => { const s=document.querySelector('.sugerencia'); if(!s) return false; const y=s.getBoundingClientRect().top + window.scrollY - 420; window.scrollTo(0, Math.max(0, y)); return true })()`
    )
    await sleep(400)
    await shot('05-compras-sugerencia.png')
    log('sugerencia capturada')

    // ---- 06 · Maestros → Conceptos ISLR (catálogo SENIAT) ----
    await goto(`${BASE}/#/compras/procesar`)
    await until(`${textoMain}.includes('Procesar') || !!document.querySelector('.nav-tabs')`, 20000, 'Procesar')
    await js(`(() => { const b=[...document.querySelectorAll('.nav-tab')].find(x=>x.innerText.includes('Maestros')); if(!b) return false; b.click(); return true })()`)
    await until(`document.body.innerText.includes('Conceptos de Retención ISLR')`, 15000, 'conceptos ISLR')
    await js(
      `(() => { const h=[...document.querySelectorAll('h3')].find(x=>x.innerText.includes('Conceptos de Retención ISLR')); if(!h) return false; const y=h.getBoundingClientRect().top + window.scrollY - 230; window.scrollTo(0, Math.max(0, y)); return true })()`
    )
    await sleep(400)
    await shot('06-maestros-islr.png')

    log('TODAS las capturas OK →', OUT)
  } finally {
    chrome.kill()
  }
}

// Crea una factura completa (línea + proveedor) y la guarda.
async function crearFactura({ numero }) {
  await agregarLinea()
  await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.innerText.trim()==='Encabezado'); if(!b) return false; b.click(); return true })()`, 'pestaña Encabezado')
  // Nro. factura
  await js(`(() => { const l=[...document.querySelectorAll('main label')].find(x=>x.innerText.includes('Nro. Factura')); if(!l) return false; const w=l.closest('.field'); const i=w && w.querySelector('input'); if(!i) return false; i.focus(); i.value=${JSON.stringify(numero)}; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('blur',{bubbles:true})); return true })()`)
  // Proveedor
  await clickPorLabel('Proveedor')
  await elegirListaModal('FERRETERÍA')
  await sleep(300)
  await clic(clickEn('main', 'Guardar(F2)'), 'botón Guardar(F2)')
  // Si aparece una validación, la subimos como error para diagnosticar
  {
    let visto = ''
    const fin = Date.now() + 20000
    while (Date.now() < fin) {
      const estado = await js(
        `(() => { const m=document.querySelector('main'); const guardando=m ? m.innerText.includes('Guardando') : 'SIN-MAIN'; const modales=[...document.querySelectorAll('[class*=modal],[role=alertdialog]')].filter(x=>x.offsetParent!==null).map(x=>x.innerText.replace(/\\n/g,' | ').slice(0,150)).join(' /// '); const listado=m ? m.innerText.includes('Registro de las facturas') : false; return JSON.stringify({ guardando, listado, modales }) })()`
      )
      if (estado !== visto) { log('debug guardar:', estado); visto = estado }
      const e = JSON.parse(estado)
      if (e.listado && !e.modales) break
      if (e.modales && !e.guardando) break
      await sleep(500)
    }
  }
  await sleep(600)
  const modal = await js(
    `[...document.querySelectorAll('[class*=modal],[role=alertdialog]')].filter(m=>m.offsetParent!==null).map(m=>m.innerText.replace(/\\n/g,' | ').slice(0,200)).join(' /// ')`
  )
  if (modal) throw new Error('Validación al guardar: ' + modal)
  await until(`${textoMain}.includes('Registro de las facturas')`, 15000, 'vuelta al listado')
}

async function agregarLinea() {
  await js(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.innerText.trim()==='Detalles'); if(b) b.click(); return true })()`)
  await until(
    `[...document.querySelectorAll('main button')].some(b=>b.innerText.trim()==='Importar')`,
    10000,
    'pestaña Detalles'
  )
  await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.innerText.trim()==='Importar'); if(!b) return false; b.click(); return true })()`, 'botón Importar')
  await until(`!!document.querySelector('.modal-backdrop')`, 10000, 'modal de artículos')
  await clic(
    `(() => { const t=[...document.querySelectorAll('.modal-backdrop .modal-item')].find(i=>i.innerText.includes('INV-MAT-01')); if(!t) return false; t.click(); return true })()`,
    'artículo INV-MAT-01 en el modal'
  )
  await until(`document.querySelectorAll('main tbody tr').length > 0`, 10000, 'línea agregada')
  // Precio de la línea
  await js(
    `(() => { const i=[...document.querySelectorAll('main tbody input')].pop(); if(!i) return false; i.focus(); i.value='250'; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true})); i.dispatchEvent(new Event('blur',{bubbles:true})); return true })()`
  )
  await sleep(200)
}

// Abre el selector de proveedores de la factura y elige uno.
async function elegirListaModal(contiene) {
  await clic(
    `(() => { const l=[...document.querySelectorAll('main label')].find(x=>x.innerText.trim()==='Proveedor'); if(!l) return false; const w=l.closest('.field'); const b=w && w.querySelector('button'); if(!b) return false; b.click(); return true })()`,
    'campo Proveedor'
  )
  await until(`!!document.querySelector('.modal-backdrop')`, 10000, 'modal de proveedores')
  await clic(
    `(() => { const t=[...document.querySelectorAll('.modal-backdrop .modal-item')].find(i=>i.innerText.includes(${JSON.stringify(contiene)})); if(!t) return false; t.click(); return true })()`,
    'proveedor ' + contiene
  )
  await until(`!document.querySelector('.modal-backdrop')`, 10000, 'cierre del modal')
}

main().catch((e) => {
  console.error('ERROR:', e.message)
  process.exit(1)
})
