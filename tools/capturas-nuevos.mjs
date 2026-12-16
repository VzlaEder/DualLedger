// ============================================================
// Capturas de los módulos NUEVOS del manual (headless + CDP)
// ============================================================
// Multiempresa, Nómina, Contabilizar, Exportación y Retenciones
// (Trabajadores). Igual que capturas-manual.mjs pero SIN depender
// de la API: la sesión se inyecta directamente en localStorage
// (JWT ficticio, mismo origen) y todos los datos son locales
// (IndexedDB).
//
//   node tools/capturas-nuevos.mjs
//
// Requiere: Vite en http://localhost:3000.
// Salida:  pdf/capturas/10-*.png … 16-*.png
// ============================================================

import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dir = dirname(fileURLToPath(import.meta.url))
const RAIZ = resolve(__dir, '..', '..') // .../trabajo Dual
const OUT = join(RAIZ, 'pdf', 'capturas')

const BASE = 'http://localhost:3000'
const PORT = 9334
const PERFIL = join(process.env.TEMP || '.', 'dualledger-capturas-nuevos-chrome')

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
].find((p) => existsSync(p))

if (!CHROME) throw new Error('No se encontró Chrome')

// ------------------------------------------------------------
// Utilidades (mismas que capturas-manual.mjs)
// ------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('·', ...a)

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
        const { res, mal: m } = pendientes.get(msg.id)
        pendientes.delete(msg.id)
        msg.error ? m(new Error(msg.error.message)) : res(msg.result)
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
  log('  goto →', await js('location.hash'))
}

async function shot(nombre, full = false) {
  await js(`[...document.querySelectorAll('.toast-close')].forEach(b=>b.click()); true`)
  // Dos frames + pausa: garantiza que el compositor pintó el estado
  // actual del DOM antes de capturar (evita frames atrasados).
  await js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
  await sleep(400)
  const diag = await js(
    `JSON.stringify({ hash: location.hash, main: ((document.querySelector('main') || document.body).innerText || '').slice(0, 90).replace(/\\s+/g, ' ') })`
  )
  log('  diag shot:', diag)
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

const textoMain = `(document.querySelector('main') ? document.querySelector('main').innerText : '')`

async function clic(expr, que) {
  const ok = await js(expr)
  if (!ok) throw new Error('No encontré el control: ' + que)
}

const clickBtn = (texto) =>
  `(() => { const b=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null && x.innerText.trim().includes(${JSON.stringify(texto)})); if(!b) return false; b.click(); return true })()`

// ------------------------------------------------------------
// Flujo
// ------------------------------------------------------------
async function main() {
  mkdirSync(OUT, { recursive: true })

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
    let version = null
    for (let i = 0; i < 60 && !version; i++) {
      try {
        version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()
      } catch { await sleep(250) }
    }
    if (!version) throw new Error('Chrome no levantó DevTools')

    const tgt = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(BASE + '/#/login')}`, { method: 'PUT' })
      .then((r) => r.json())
      .catch(() => null)
    const objetivo = tgt || (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page')
    await conectar(objetivo.webSocketDebuggerUrl)
    await cmd('Page.enable')
    await cmd('Runtime.enable')

    // ---- Sesión mock (sin API): mismo formato que auth.js ----
    await goto(`${BASE}/#/login`)
    await until(`document.body.innerText.includes('ACCESO')`, 20000, 'pantalla de login')
    await js(
      `localStorage.setItem('dualledger:session', ${JSON.stringify(
        JSON.stringify({
          token: 'mock-manual-nuevos',
          user: { username: 'admin', rol: 'Administrador' },
          expiraEn: Math.floor(Date.now() / 1000) + 86400 * 30
        })
      )}); true`
    )
    await cmd('Page.reload', { ignoreCache: true })
    await until('document.readyState === "complete"', 20000, 'readyState tras recarga')
    await sleep(800)

    // ---- 10 · Selector de empresas (/empresa) ----
    // /empresa es ruta pública y se renderiza FUERA de AppShell:
    // no existe <main>, así que se lee el body completo.
    await goto(`${BASE}/#/empresa`)
    await until(`document.body.innerText.includes('Seleccione la empresa')`, 20000, 'selector de empresa')
    await sleep(500)
    await shot('10-empresa-selector.png')

    // ---- 11 · Switcher del header (menú abierto) ----
    await goto(`${BASE}/#/`)
    await until(`!!document.querySelector('main') && document.querySelector('main').innerText.length > 80`, 20000, 'dashboard')
    await sleep(400)
    await clic(`(() => { const p=document.querySelector('.empresa-pill'); if(!p) return false; p.click(); return true })()`, 'pill del switcher')
    await until(`!!document.querySelector('.empresa-menu')`, 8000, 'menú del switcher')
    await sleep(300)
    await shot('11-empresa-switcher.png')
    await js(`(() => { const p=document.querySelector('.empresa-pill'); if(p) p.click(); return true })()`)
    await sleep(200)

    // ---- 12 · Nómina: empleado + cálculo completo ----
    await goto(`${BASE}/#/nomina/gestion`)
    await until(`${textoMain}.includes('Gestión de nómina')`, 20000, 'Nómina')
    await sleep(500)
    await clic(clickBtn('Nueva Nómina'), 'botón Nueva Nómina')
    await until(`${textoMain}.includes('Ficha nueva')`, 10000, 'ficha de nómina')

    // Empleado nuevo (validación de cédula V-20111222-5 incluida)
    await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.offsetParent!==null && x.innerText.includes('Empleado') && x.innerText.includes('+')); if(!b) return false; b.click(); return true })()`, 'botón + Empleado')
    await until(`!!document.querySelector('.modal-backdrop')`, 10000, 'modal de empleado')
    await sleep(300)
    await js(`(() => {
      const capa = document.querySelector('.modal-backdrop')
      const c = [...capa.querySelectorAll('input, select')]
      const set = (el, v) => {
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
        const d = Object.getOwnPropertyDescriptor(proto.prototype || proto, 'value').set
        d.call(el, v)
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }
      set(c[0], 'V-20111222-5')   // cédula (validada)
      set(c[1], 'ANA')            // nombre
      set(c[2], 'GARCÍA')         // apellido
      set(c[9], 'CONTADOR')       // cargo
      set(c[11], '2026-01')       // fecha ingreso (type=month)
      set(c[13], '1500')          // salario base
      return true
    })()`)
    await sleep(300)
    await clic(`(() => { const capa=document.querySelector('.modal-backdrop'); if(!capa) return false; const b=[...capa.querySelectorAll('button')].find(x=>x.innerText.trim()==='Crear'); if(!b) return false; b.click(); return true })()`, 'botón Crear del empleado')
    // Si aparece un diálogo de validación, se acepta y reintenta
    {
      const fin = Date.now() + 12000
      while (Date.now() < fin) {
        const modal = await js(`!!document.querySelector('.modal-backdrop')`)
        const dialogo = await js(`(() => { const d=document.querySelector('.dialog-backdrop'); return d ? d.innerText.slice(0,120) : '' })()`)
        if (dialogo.includes('cédula')) {
          await js(`(() => { const b=[...document.querySelectorAll('.dialog-btn')].find(x=>/aceptar/i.test(x.innerText)); if(b) b.click(); return true })()`)
          await sleep(300)
          await js(`(() => {
            const capa = document.querySelector('.modal-backdrop')
            const i = capa.querySelectorAll('input')[0]
            const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
            d.call(i, 'V-20111222-5')
            i.dispatchEvent(new Event('input', { bubbles: true }))
            return true
          })()`)
          await clic(`(() => { const capa=document.querySelector('.modal-backdrop'); const b=[...capa.querySelectorAll('button')].find(x=>x.innerText.trim()==='Crear'); if(!b) return false; b.click(); return true })()`, 'reintento Crear')
          await sleep(500)
          continue
        }
        if (!modal) break
        await sleep(300)
      }
    }
    await until(`${textoMain}.includes('GARCÍA')`, 15000, 'empleado en la tabla')
    log('empleado ANA GARCÍA creado')

    // Detalle del cálculo
    await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.offsetParent!==null && x.innerText.trim()==='Detalle Cálculo'); if(!b) return false; b.click(); return true })()`, 'pestaña Detalle Cálculo')
    await until(`${textoMain}.includes('Neto a Pagar') || ${textoMain}.includes('Seleccione empleado')`, 10000, 'pestaña detalle')
    await sleep(400)
    await js(`(() => {
      const s = [...document.querySelectorAll('main select')].find(x=>[...x.options].some(o=>o.text.includes('ANA GARCÍA')))
      if (!s) return false
      const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
      d.call(s, [...s.options].find(o=>o.text.includes('ANA GARCÍA')).value)
      s.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)
    await sleep(400)
    await clic(`(() => { const b=[...document.querySelectorAll('main button')].find(x=>x.offsetParent!==null && x.innerText.trim()==='Calcular'); if(!b) return false; b.click(); return true })()`, 'botón Calcular')
    await until(`${textoMain}.includes('Neto a Pagar')`, 15000, 'resultado del cálculo')
    await sleep(500)
    await shot('12-nomina-calculo.png')
    log('cálculo de nómina capturado')

    // ---- 13 · Contabilizar (validación de cuentas + asientos) ----
    await goto(`${BASE}/#/contabilizar/generar`)
    await until(`${textoMain}.includes('Generación de asientos')`, 20000, 'Contabilizar')
    await until(
      `${textoMain}.includes('Faltan cuentas') || ${textoMain}.includes('Todo cuadrado') || ${textoMain}.includes('asientos')`,
      15000,
      'panel de validación'
    )
    await sleep(600)
    await shot('13-contabilizar.png')
    log('Contabilizar capturado:', (await js(`${textoMain}`)).replace(/\n/g, ' | ').slice(0, 300))

    // ---- 14 · Exportación (10 secciones de generación) ----
    await goto(`${BASE}/#/exportacion/general`)
    await until(`${textoMain}.includes('Libro de Compras')`, 20000, 'Exportación')
    await sleep(700)
    await shot('14-exportacion.png')
    log('Exportación capturada')

    // ---- 15 · Retenciones (Trabajadores): modal con cálculo ----
    await goto(`${BASE}/#/compras/retenciones-trabajadores`)
    await until(`${textoMain}.includes('Retenciones (Trabajadores)')`, 20000, 'Retenciones Trabajadores')
    await sleep(500)
    await clic(clickBtn('+ Nueva retención'), 'botón + Nueva retención')
    await until(`!!document.querySelector('.modal-backdrop')`, 10000, 'modal de retención')
    await sleep(300)
    await js(`(() => {
      const capa = document.querySelector('.modal-backdrop')
      const set = (el, v) => {
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
        const d = Object.getOwnPropertyDescriptor(proto, 'value').set
        d.call(el, v)
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }
      const por = (txt) => [...capa.querySelectorAll('input, select, textarea')].find((i) => {
        const f = i.closest('.field')
        return f && f.querySelector('label') && f.querySelector('label').textContent.includes(txt)
      })
      set(por('Comprobante'), '00000123')
      set(por('Beneficiario'), 'MARÍA RODRÍGUEZ')
      set(por('Cédula'), 'V-20111222-5')
      set(por('Base imponible'), '12000')
      const sel = por('Concepto')
      const opt = [...sel.options].find((o) => o.textContent.includes('Honorarios'))
      if (opt) set(sel, opt.value)
      return true
    })()`)
    await until(
      `document.querySelector('.modal-backdrop .calc-box') &&
       document.querySelector('.modal-backdrop .calc-box').innerText.includes('Bs 360,00')`,
      10000,
      'cálculo en vivo Bs 360,00'
    )
    await sleep(400)
    await shot('15-retenciones-modal.png')
    log('modal de retención con cálculo capturado')

    // ---- 16 · Retenciones (Trabajadores): listado con registro ----
    await clic(`(() => { const capa=document.querySelector('.modal-backdrop'); if(!capa) return false; const b=[...capa.querySelectorAll('button')].find(x=>x.innerText.includes('Registrar')); if(!b) return false; b.click(); return true })()`, 'botón Registrar')
    await until(`${textoMain}.includes('MARÍA RODRÍGUEZ')`, 15000, 'retención en la tabla')
    await sleep(600)
    await shot('16-retenciones-listado.png')
    log('listado de retenciones capturado')

    log('TODAS las capturas OK →', OUT)
  } finally {
    chrome.kill()
  }
}

main().catch((e) => {
  console.error('ERROR:', e.message)
  process.exit(1)
})
