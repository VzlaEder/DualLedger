import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import pg from 'pg'
import { config } from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { existsSync } from 'fs'
import * as dbAdmin from './dbAdmin.mjs'
import * as ed from './exportData.mjs'
import { createComprasRouter } from './routes/compras.js'
import { resolverTokenAdmin, middlewareAdmin, resolverOrigenCors } from './security.mjs'
import {
  resolverJwtSecret,
  firmarJwt,
  verificarPassword,
  middlewareAuth,
  esRutaExenta
} from './auth.mjs'
import * as usuariosStore from './usuarios.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// La API es un servicio independiente del frontend.
// Prioridad de env: server/.env > .env de la raiz > variables del sistema.
config({ path: join(__dirname, '.env') })
config({ path: join(__dirname, '..', '.env') })

const app = express()
const router = express.Router()

// CORS (P0): por defecto SIN cabeceras CORS, porque las llamadas
// de mismo origen no las necesitan. Los orígenes externos se
// habilitan de forma explícita con CORS_ORIGIN (o "*" si se
// quiere abierto a propósito).
const corsOrigins = resolverOrigenCors(process.env.CORS_ORIGIN)
app.use(cors({
  origin: corsOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
  maxAge: 86400
}))

// Cabeceras de seguridad (helmet). CSP deshabilitada: si la API
// sirve el build de la PWA (SERVE_STATIC) la CSP del front la
// gestiona el propio build de Vite.
app.use(helmet({ contentSecurityPolicy: false }))

// Limita el abuso general de la API (600 req / 15 min por IP).
// Detrás de un proxy (nginx/Cloudflare) declara TRUST_PROXY=1
// para que el límite use el IP real en lugar del del proxy.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1)
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  // Los estáticos del build (SERVE_STATIC) no consumen cuota.
  skip: (req) => !req.path.startsWith('/api')
}))

app.use(express.json({ limit: '10mb' }))

const PORT = process.env.PORT || 8787
const SERVE_STATIC = String(process.env.SERVE_STATIC || '') === '1'

// === Autenticación server-side (JWT) ===
// Secreto de firma: JWT_SECRET si existe; si no, uno aleatorio
// por arranque (las sesiones se invalidan al reiniciar).
const jwt = resolverJwtSecret()
if (jwt.generado) {
  console.log(
    '[auth] JWT_SECRET no definido; se generó uno para este arranque ' +
      '(define JWT_SECRET para mantener las sesiones entre reinicios).'
  )
}
const JWT_EXPIRA_SEG = (Number(process.env.JWT_EXPIRA_MIN) || 720) * 60

// Usuarios (archivo con hashes bcrypt): crea las cuentas por
// defecto en el primer arranque si no existe el archivo.
usuariosStore
  .asegurarUsuarios()
  .then((r) => {
    if (r.creado) {
      const defaultPass = !process.env.DUALLEDGER_ADMIN_PASSWORD
      console.log(
        '[auth] Cuentas de acceso creadas en',
        r.ruta,
        defaultPass ? '(contraseña admin por defecto: ajústala con DUALLEDGER_ADMIN_PASSWORD)' : ''
      )
    }
  })
  .catch((e) => console.error('[auth] No se pudieron preparar los usuarios:', e.message))
const SENIAT_BASE = 'https://contribuyente.seniat.gob.ve'
const FORM_URL = `${SENIAT_BASE}/BuscaRif/BuscaRif.jsp`
const CAPTCHA_URL = `${SENIAT_BASE}/BuscaRif/Captcha.jpg`
const SENIAT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// Algunos errores de red (p. ej. ECONNREFUSED de pg) tienen message vacío;
// sin esto la API responde `{ error: "" }` y no se entiende qué pasó.
function errText(e) {
  return String((e && e.message) || (e && e.code) || e || 'Error desconocido')
}

const { Pool } = pg

const databaseUrl = process.env.DATABASE_URL || dbAdmin.readEnvUrl()
let pool = null

if (databaseUrl) {
  pool = dbAdmin.createPool(databaseUrl)
  console.log('[Postgres] Configurado (DATABASE_URL presente) - conexión bajo demanda')
} else {
  console.warn('[Postgres] No configurado (falta DATABASE_URL) - cache deshabilitado')
}

function decodeHtml(buf) {
  const bytes = new Uint8Array(buf)
  let text = ''
  for (let i = 0; i < bytes.length; i++) {
    text += String.fromCharCode(bytes[i])
  }
  return text
}

function stripCookieParts(cookies) {
  return cookies
    .map(c => c.split(';')[0].trim())
    .filter(c => c && c.includes('=') && !c.startsWith('HttpOnly') && !c.startsWith('Secure'))
}

function readCookies(headers) {
  const raw = headers.getSetCookie ? headers.getSetCookie() : []
  if (raw.length > 0) return raw
  const single = headers.get('set-cookie')
  return single ? [single] : []
}

function parseResult(html) {
  // Pattern 1: "J070080752 SIDERURGICA ZULIANA, C.A. (SIDERURGICA ZULIANA, C.A.  )"
  const nameMatch = html.match(/<b><font[^>]*>[A-Z0-9]\d{9}&nbsp;([^<]+)<\/b><\/font>/i)
    || html.match(/Raz[oó]n\s+Social[:\s]*<\/[^>]+>\s*<[^>]+>\s*<[^>]+>([^<]+)/i)
    || html.match(/ Raz[oó]n Social\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)
    || html.match(/<b>\s*Raz[oó]n\s+Social\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)
  let name = nameMatch ? nameMatch[1].trim() : null
  if (name) {
    name = name.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
    const openParens = (name.match(/\(/g) || []).length
    const closeParens = (name.match(/\)/g) || []).length
    if (openParens > closeParens) name += ')'
  }

  // Pattern: "retención del 75%" or "retencion del 75%"
  const pctMatch = html.match(/retenci[oó]n\s+del\s+(\d{1,3})\s*%/i)
    || html.match(/(\d{1,3})\s*%\s*de\s*contribuci[oó]n/i)
    || html.match(/contribuci[oó]n[:\s]*(\d{1,3})\s*%/i)
    || html.match(/porcentaje[:\s]*(\d{1,3})\s*%/i)
  const pct = pctMatch ? parseInt(pctMatch[1], 10) : null

  // Pattern: "Condición: Contribuyente Ordinario del IVA..."
  const condMatch = html.match(/Condici[oó]n:\s*([^<\n]+)/i)
    || html.match(/Condici[oó]n[:\s]*<\/[^>]+>\s*<[^>]+>\s*<[^>]+>([^<]+)/i)
    || html.match(/ Condici[oó]n\s*<\/b>\s*<\/td>\s*<td[^>]*>\s*([^<]+)/i)
  const condicion = condMatch ? condMatch[1].replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() : null

  return { name, pct, condicion }
}

function looksLikeRetry(html) {
  const ERROR_PATTERNS = /(no\s+coincide|rechazad|intento|no\s+es\s+correcto)/i
  return ERROR_PATTERNS.test(html)
}

function isErrorMessageLike(value) {
  return /no\s+coincide|el\s+c[dó]digo|la\s+imagen|rechazad|no\s+es\s+correcto/i.test(String(value || ''))
}

function isNotFoundLike(value) {
  return /no\s+existe|no\s+se\s+encontr/i.test(String(value || ''))
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 45000) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) })
}

async function fetchWithRetry(fn, attempts = 2, delayMs = 2000) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      if (i < attempts - 1) await new Promise(r => setTimeout(r, delayMs))
    }
  }
  throw lastErr
}

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return Buffer.from(binary, 'binary').toString('base64')
}

// Verifica por "magic bytes" que el contenido sea realmente una imagen
// (JPEG, PNG, GIF o BMP). Devuelve false para HTML/texto de error (p. ej. 502).
function isLikelyImage(buf) {
  if (!buf || buf.length < 4) return false
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true
  // GIF: "GIF8"
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true
  // BMP: "BM"
  if (buf[0] === 0x42 && buf[1] === 0x4d) return true
  // WEBP: "RIFF"...."WEBP"
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf.length > 12 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return true
  return false
}

async function lookupCache(rif) {
  if (!pool) return null
  try {
    const { rows } = await pool.query(
      'SELECT rif, nombre_razon, porcentaje_contribucion, condicion FROM rif_cache WHERE rif = $1',
      [rif]
    )
    if (!rows.length) return null
    const data = rows[0]
    return {
      rif: data.rif,
      nombreRazon: data.nombre_razon,
      porcentajeContribucion: data.porcentaje_contribucion,
      condicion: data.condicion
    }
  } catch (e) {
    console.error('[Postgres] Lookup error:', errText(e))
    return null
  }
}

async function saveCache(rif, data) {
  if (!pool) return
  try {
    await pool.query(
      `INSERT INTO rif_cache (rif, nombre_razon, porcentaje_contribucion, condicion)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (rif) DO UPDATE SET
         nombre_razon = EXCLUDED.nombre_razon,
         porcentaje_contribucion = EXCLUDED.porcentaje_contribucion,
         condicion = EXCLUDED.condicion`,
      [rif, data.nombreRazon || '', data.porcentajeContribucion, data.condicion || '']
    )
  } catch (e) {
    console.error('[Postgres] Save error:', errText(e))
  }
}

// === Rutas ===

router.get('/', (req, res) => {
  res.json({
    ok: true,
    service: 'dualledger-proxy',
    message: 'Proxy local DualLedger. Usa /verify, /lookup, /captcha.',
    postgres: !!pool
  })
})

// === Autenticación (JWT) ===

// Límite propio del login para frenar fuerza bruta.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Demasiados intentos de inicio de sesión; intenta en unos minutos.' }
})

router.post('/auth/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) {
      return res.status(400).json({ ok: false, error: 'Falta usuario o contraseña' })
    }
    const user = usuariosStore.buscarUsuario(username)
    const okPass = user ? await verificarPassword(user.passwordHash, password) : false
    if (!okPass) {
      // Mismo mensaje para usuario inexistente y contraseña mala.
      return res.status(401).json({ ok: false, error: 'Usuario o contraseña incorrectos' })
    }
    const { token, expiraEn } = firmarJwt(
      { sub: user.username, nombre: user.nombre, correo: user.correo, rol: user.rol },
      jwt.secreto,
      { expiraSeg: JWT_EXPIRA_SEG }
    )
    return res.json({
      ok: true,
      token,
      expiraEn,
      user: { username: user.username, nombre: user.nombre, correo: user.correo, rol: user.rol }
    })
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'No se pudo iniciar sesión' })
  }
})

// Devuelve la sesión del token adjunto (ya validado por el middleware).
router.get('/auth/me', (req, res) => {
  const u = req.usuario || {}
  res.json({
    ok: true,
    user: { username: u.sub, nombre: u.nombre, correo: u.correo, rol: u.rol }
  })
})

router.post('/captcha', async (req, res) => {
  try {
    const result = await fetchWithRetry(async () => {
      const formRes = await fetchWithTimeout(FORM_URL, {
        redirect: 'follow',
        headers: { 'User-Agent': SENIAT_UA }
      })
      const formCookies = stripCookieParts(readCookies(formRes.headers))
      const cookieHeader = formCookies.join('; ')

      const captchaRes = await fetchWithTimeout(CAPTCHA_URL, {
        headers: {
          'User-Agent': SENIAT_UA,
          ...(cookieHeader ? { Cookie: cookieHeader, Referer: FORM_URL } : { Referer: FORM_URL })
        }
      })
      const captchaCookies = stripCookieParts(readCookies(captchaRes.headers))
      const cookies = [...formCookies, ...captchaCookies.reduce((acc, c) => {
        const name = c.split('=')[0]
        if (acc.some(x => x.split('=')[0] === name)) return acc
        acc.push(c)
        return acc
      }, [])]

      // Un 502/503 del SENIAT no lanza excepción en fetch: hay que validar
      // el status y el content-type para no devolver texto como si fuera imagen.
      if (!captchaRes.ok) {
        throw new Error(`SENIAT respondió HTTP ${captchaRes.status} en el captcha`)
      }
      const ctype = String(captchaRes.headers.get('content-type') || '')
      if (!/^image\//i.test(ctype)) {
        throw new Error(`SENIAT no devolvió una imagen de captcha (content-type: ${ctype || 'desconocido'})`)
      }

      const buf = await captchaRes.arrayBuffer()
      if (!buf || buf.byteLength === 0) throw new Error('SENIAT no devolvió imagen de captcha')
      if (!isLikelyImage(Buffer.from(buf))) {
        throw new Error('SENIAT devolvió contenido que no es una imagen de captcha')
      }
      return { cookies, imageBase64: arrayBufferToBase64(buf) }
    })

    res.json({ ok: true, imageBase64: result.imageBase64, cookies: result.cookies })
  } catch (e) {
    console.error('[Captcha] Error:', errText(e))
    res.status(502).json({ ok: false, error: 'No se pudo contactar el SENIAT', detail: errText(e) })
  }
})

router.post('/lookup', async (req, res) => {
  const rif = String(req.body.rif || '').replace(/[\s-]/g, '').toUpperCase().trim()
  if (!rif) return res.status(400).json({ ok: false, error: 'Falta rif' })

  const cached = await lookupCache(rif)
  if (cached && !isNotFoundLike(cached.nombreRazon)) {
    return res.json({ ...cached, ok: true, hit: true, fromCache: true })
  }
  res.json({ ok: false, hit: false })
})

// Cookies pueden llegar como array, string u objeto (payload malformado o
// cliente externo). Normalizar evita que `.join()` lance y tumbe el servidor.
function normalizeCookieList(value) {
  if (Array.isArray(value)) return value.filter((c) => typeof c === 'string' && c.includes('='))
  if (typeof value === 'string') {
    return value.split(/[;,]/).map((c) => c.trim()).filter((c) => c.includes('='))
  }
  return []
}

router.post('/verify', async (req, res) => {
  const rif = String((req.body && req.body.rif) || '').replace(/[\s-]/g, '').toUpperCase().trim()
  const codigo = String((req.body && req.body.codigo) || '').trim()
  const cookieHeader = normalizeCookieList(req.body && req.body.cookies).join('; ')
  const forceRefresh = !!(req.body && req.body.forceRefresh)

  if (!rif || !codigo) return res.status(400).json({ ok: false, error: 'Faltan rif o codigo' })

  if (!forceRefresh) {
    const cached = await lookupCache(rif)
    if (cached) return res.json({ ...cached, ok: true, fromCache: true })
  }

  try {
    const form = new URLSearchParams()
    form.set('p_rif', rif)
    form.set('p_cedula', '')
    form.set('codigo', codigo)
    form.set('busca', 'Buscar')

    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': SENIAT_UA,
      Referer: FORM_URL,
      Origin: SENIAT_BASE
    }
    if (cookieHeader) headers.Cookie = cookieHeader

    const postRes = await fetchWithRetry(() =>
      fetchWithTimeout(FORM_URL, {
        method: 'POST',
        headers,
        body: form.toString(),
        redirect: 'follow'
      })
    )

    const html = decodeHtml(await postRes.arrayBuffer())
    const parsed = parseResult(html)
    const { name, pct, condicion } = parsed

    if (looksLikeRetry(html)) {
      return res.json({ ok: false, captchaError: true, retryHint: 3 })
    }

    if (!name && !pct) {
      return res.json({ ok: false, error: 'No se encontraron datos para ese RIF' })
    }

    const data = {
      rif,
      nombreRazon: name || '',
      porcentajeContribucion: pct,
      condicion: condicion || ''
    }

    if (isNotFoundLike(data.nombreRazon)) {
      return res.json({ ok: false, notFound: true, rif })
    }

    if (isErrorMessageLike(data.nombreRazon)) {
      return res.json({ ok: false, captchaError: true, retryHint: 3 })
    }

    await saveCache(rif, data)
    return res.json({ ...data, ok: true })
  } catch (e) {
    console.error('[Verify] Error:', errText(e))
    res.status(502).json({ ok: false, error: 'Falló la consulta al SENIAT', detail: errText(e) })
  }
})

// === Maestros: Plan de Cuentas Contables ===

async function upsertCuentas(cuentas) {
  let inserted = 0
  let updated = 0
  for (const c of cuentas) {
    const { rows } = await pool.query(
      `INSERT INTO cuentas_contables
         (codigo, nombre, nivel, codigo_padre, grupo, grupo_nombre, es_movimiento, saldo_inicial, debe, haber, saldo_final)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (codigo) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         nivel = EXCLUDED.nivel,
         codigo_padre = EXCLUDED.codigo_padre,
         grupo = EXCLUDED.grupo,
         grupo_nombre = EXCLUDED.grupo_nombre,
         es_movimiento = EXCLUDED.es_movimiento,
         saldo_inicial = EXCLUDED.saldo_inicial,
         debe = EXCLUDED.debe,
         haber = EXCLUDED.haber,
         saldo_final = EXCLUDED.saldo_final
       RETURNING (xmax = 0) AS is_new`,
      [
        c.codigo, c.nombre, c.nivel,
        c.codigoPadre || '', c.grupo || '', c.grupoNombre || '',
        !!c.esMovimiento,
        c.saldoInicial || 0, c.debe || 0, c.haber || 0, c.saldoFinal || 0
      ]
    )
    if (rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/accounts/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const cuentas = Array.isArray(body) ? body : (body && Array.isArray(body.cuentas) ? body.cuentas : null)
  if (!cuentas || !cuentas.length) {
    return res.status(400).json({ ok: false, error: 'Sin cuentas para sincronizar' })
  }
  try {
    const result = await upsertCuentas(cuentas)
    res.json({ ok: true, ...result })
  } catch (e) {
    console.error('[Accounts] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/accounts', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      `SELECT codigo, nombre, nivel, codigo_padre, grupo, grupo_nombre, es_movimiento,
              saldo_inicial, debe, haber, saldo_final
       FROM cuentas_contables
       ORDER BY codigo`
    )
    res.json({ ok: true, cuentas: rows })
  } catch (e) {
    console.error('[Accounts] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Maestros: Conceptos de Retención ISLR ===

async function upsertConceptos(conceptos) {
  let inserted = 0
  let updated = 0
  for (const c of conceptos) {
    const { rows } = await pool.query(
      `INSERT INTO conceptos_islr (codigo, nombre, porcentaje, sustraendo_ut, base_minima_ut, activo)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (codigo) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         porcentaje = EXCLUDED.porcentaje,
         sustraendo_ut = EXCLUDED.sustraendo_ut,
         base_minima_ut = EXCLUDED.base_minima_ut,
         activo = EXCLUDED.activo
       RETURNING (xmax = 0) AS is_new`,
      [c.codigo, c.nombre, c.porcentaje, c.sustraendoUt || 0, c.baseMinimaUt || 0, c.activo !== false]
    )
    if (rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/conceptos_islr/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const conceptos = Array.isArray(body) ? body : (body && Array.isArray(body.conceptos) ? body.conceptos : null)
  if (!conceptos || !conceptos.length) {
    return res.status(400).json({ ok: false, error: 'Sin conceptos para sincronizar' })
  }
  try {
    const result = await upsertConceptos(conceptos)
    res.json({ ok: true, ...result })
  } catch (e) {
    console.error('[ConceptosISLR] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/conceptos_islr', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      'SELECT codigo, nombre, porcentaje, sustraendo_ut, base_minima_ut, activo FROM conceptos_islr ORDER BY codigo'
    )
    res.json({
      ok: true,
      conceptos: rows.map(r => ({
        codigo: r.codigo,
        nombre: r.nombre,
        porcentaje: Number(r.porcentaje),
        sustraendoUt: Number(r.sustraendo_ut),
        baseMinimaUt: Number(r.base_minima_ut),
        activo: r.activo
      }))
    })
  } catch (e) {
    console.error('[ConceptosISLR] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Maestros: Proveedores ===

async function upsertProveedores(proveedores) {
  let inserted = 0
  let updated = 0
  for (const p of proveedores) {
    const { rows } = await pool.query(
      `INSERT INTO proveedores (
         rif, nombre, direccion, direccion_fiscal, telefono, porcentaje_ret_iva,
         concepto_islr, codigo_cuenta, credito_fiscal_no_deducible, condicion,
         codigo_validacion, clasificacion, extranjero, dias_credito
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (rif) DO UPDATE SET
         nombre = EXCLUDED.nombre,
         direccion = EXCLUDED.direccion,
         direccion_fiscal = EXCLUDED.direccion_fiscal,
         telefono = EXCLUDED.telefono,
         porcentaje_ret_iva = EXCLUDED.porcentaje_ret_iva,
         concepto_islr = EXCLUDED.concepto_islr,
         codigo_cuenta = EXCLUDED.codigo_cuenta,
         credito_fiscal_no_deducible = EXCLUDED.credito_fiscal_no_deducible,
         condicion = EXCLUDED.condicion,
         codigo_validacion = EXCLUDED.codigo_validacion,
         clasificacion = EXCLUDED.clasificacion,
         extranjero = EXCLUDED.extranjero,
         dias_credito = EXCLUDED.dias_credito
       RETURNING (xmax = 0) AS is_new`,
      [
        p.rif, p.nombre || '', p.direccion || '', p.direccionFiscal || '', p.telefono || '',
        p.porcentajeRetIva ?? 75, p.conceptoIslr || null, p.codigoCuenta || null,
        p.creditoFiscalNoDeducible === true, p.condicion || '', p.codigoValidacion || '',
        p.clasificacion || '', p.extranjero === true, p.diasCredito ?? 0
      ]
    )
    if (rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/proveedores/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const proveedores = Array.isArray(body) ? body : (body && Array.isArray(body.proveedores) ? body.proveedores : null)
  if (!proveedores || !proveedores.length) {
    return res.status(400).json({ ok: false, error: 'Sin proveedores para sincronizar' })
  }
  try {
    const result = await upsertProveedores(proveedores)
    res.json({ ok: true, ...result })
  } catch (e) {
    console.error('[Proveedores] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/proveedores/delete', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const rifs = Array.isArray(body) ? body : (body && Array.isArray(body.rif) ? body.rif : null)
  if (!rifs || !rifs.length) {
    return res.status(400).json({ ok: false, error: 'Sin RIFs para eliminar' })
  }
  try {
    const { rowCount } = await pool.query('DELETE FROM proveedores WHERE rif = ANY($1::text[])', [rifs])
    res.json({ ok: true, eliminados: rowCount || 0 })
  } catch (e) {
    console.error('[Proveedores] delete error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/proveedores', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      `SELECT rif, nombre, direccion, direccion_fiscal, telefono, porcentaje_ret_iva,
              concepto_islr, codigo_cuenta, credito_fiscal_no_deducible, condicion,
              codigo_validacion, clasificacion, extranjero, dias_credito
       FROM proveedores
       ORDER BY nombre`
    )
    res.json({
      ok: true,
      proveedores: rows.map(r => ({
        rif: r.rif,
        nombre: r.nombre,
        direccion: r.direccion,
        direccionFiscal: r.direccion_fiscal,
        telefono: r.telefono,
        porcentajeRetIva: Number(r.porcentaje_ret_iva),
        conceptoIslr: r.concepto_islr,
        codigoCuenta: r.codigo_cuenta,
        creditoFiscalNoDeducible: r.credito_fiscal_no_deducible,
        condicion: r.condicion,
        codigoValidacion: r.codigo_validacion,
        clasificacion: r.clasificacion,
        extranjero: r.extranjero,
        diasCredito: r.dias_credito || 0
      }))
    })
  } catch (e) {
    console.error('[Proveedores] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Compras: Documentos no fiscales ===
// Viven en su propia tabla: NO se exportan al Libro de Compras.

async function upsertDocumentosNoFiscales(documentos) {
  let inserted = 0
  let updated = 0
  for (const d of documentos) {
    if (!d || !d.uid) continue
    const { rows } = await pool.query(
      `INSERT INTO documentos_no_fiscales (
         uid, numero, fecha, tipo, rif, proveedor, concepto, monto,
         codigo_cuenta, no_deducible, notas, archivo_nombre
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (uid) DO UPDATE SET
         numero = EXCLUDED.numero,
         fecha = EXCLUDED.fecha,
         tipo = EXCLUDED.tipo,
         rif = EXCLUDED.rif,
         proveedor = EXCLUDED.proveedor,
         concepto = EXCLUDED.concepto,
         monto = EXCLUDED.monto,
         codigo_cuenta = EXCLUDED.codigo_cuenta,
         no_deducible = EXCLUDED.no_deducible,
         notas = EXCLUDED.notas,
         archivo_nombre = EXCLUDED.archivo_nombre
       RETURNING (xmax = 0) AS is_new`,
      [
        d.uid, d.numero || '', d.fecha || null, d.tipo || 'Recibo', d.rif || '',
        d.proveedor || '', d.concepto || '', d.monto ?? 0, d.codigoCuenta || '',
        d.noDeducible !== false, d.notas || '', d.archivoNombre || ''
      ]
    )
    if (rows[0] && rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/documentos-no-fiscales/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const docs = Array.isArray(body) ? body : (body && Array.isArray(body.documentos) ? body.documentos : null)
  if (!docs || !docs.length) {
    return res.status(400).json({ ok: false, error: 'Sin documentos para sincronizar' })
  }
  try {
    res.json({ ok: true, ...(await upsertDocumentosNoFiscales(docs)) })
  } catch (e) {
    console.error('[DocNoFiscal] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/documentos-no-fiscales/delete', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const uids = Array.isArray(body) ? body : (body && Array.isArray(body.uid) ? body.uid : null)
  if (!uids || !uids.length) {
    return res.status(400).json({ ok: false, error: 'Sin UIDs para eliminar' })
  }
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM documentos_no_fiscales WHERE uid = ANY($1::text[])',
      [uids]
    )
    res.json({ ok: true, eliminados: rowCount || 0 })
  } catch (e) {
    console.error('[DocNoFiscal] delete error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/documentos-no-fiscales', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      `SELECT uid, numero, fecha, tipo, rif, proveedor, concepto, monto,
              codigo_cuenta, no_deducible, notas, archivo_nombre
       FROM documentos_no_fiscales
       ORDER BY fecha DESC, numero`
    )
    res.json({
      ok: true,
      documentos: rows.map((r) => ({
        uid: r.uid,
        numero: r.numero,
        fecha: r.fecha ? String(r.fecha).slice(0, 10) : '',
        tipo: r.tipo,
        rif: r.rif,
        proveedor: r.proveedor,
        concepto: r.concepto,
        monto: Number(r.monto),
        codigoCuenta: r.codigo_cuenta,
        noDeducible: r.no_deducible,
        notas: r.notas,
        archivoNombre: r.archivo_nombre
      }))
    })
  } catch (e) {
    console.error('[DocNoFiscal] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Compras: Maestro de Artículos ===
// Los artículos son las cuentas contables imputables en una factura.

async function upsertArticulos(articulos) {
  let inserted = 0
  let updated = 0
  for (const a of articulos) {
    if (!a || !a.uid || !a.codigo) continue
    const { rows } = await pool.query(
      `INSERT INTO articulos (
         uid, codigo, descripcion, nombre, tipo, para_venta, iva,
         grupo_articulos, presentacion_modelo, almacen_inicial, medida,
         factor_conversion, marca, precio_venta, stock_maximo, stock_minimo,
         existencia, centro_costo_venta, centro_costo_compra
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       ON CONFLICT (codigo) DO UPDATE SET
         descripcion = EXCLUDED.descripcion,
         nombre = EXCLUDED.nombre,
         tipo = EXCLUDED.tipo,
         para_venta = EXCLUDED.para_venta,
         iva = EXCLUDED.iva,
         grupo_articulos = EXCLUDED.grupo_articulos,
         presentacion_modelo = EXCLUDED.presentacion_modelo,
         almacen_inicial = EXCLUDED.almacen_inicial,
         medida = EXCLUDED.medida,
         factor_conversion = EXCLUDED.factor_conversion,
         marca = EXCLUDED.marca,
         precio_venta = EXCLUDED.precio_venta,
         stock_maximo = EXCLUDED.stock_maximo,
         stock_minimo = EXCLUDED.stock_minimo,
         existencia = EXCLUDED.existencia,
         centro_costo_venta = EXCLUDED.centro_costo_venta,
         centro_costo_compra = EXCLUDED.centro_costo_compra
       RETURNING (xmax = 0) AS is_new`,
      [
        a.uid, a.codigo, a.descripcion || '', a.nombre || '', a.tipo || 'Servicio',
        a.paraVenta === true, a.iva || 'No aplica', a.grupoArticulos || '',
        a.presentacionModelo || '', a.almacenInicial || '', a.medida || '',
        a.factorConversion ?? 1, a.marca || '', a.precioVenta ?? 0,
        a.stockMaximo ?? 0, a.stockMinimo ?? 0, a.existencia ?? 0,
        a.centroCostoVenta || '', a.centroCostoCompra || ''
      ]
    )
    if (rows[0] && rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/articulos/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const lista = Array.isArray(body) ? body : (body && Array.isArray(body.articulos) ? body.articulos : null)
  if (!lista || !lista.length) {
    return res.status(400).json({ ok: false, error: 'Sin artículos para sincronizar' })
  }
  try {
    res.json({ ok: true, ...(await upsertArticulos(lista)) })
  } catch (e) {
    console.error('[Articulos] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/articulos/delete', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const uids = Array.isArray(body) ? body : (body && Array.isArray(body.uid) ? body.uid : null)
  if (!uids || !uids.length) {
    return res.status(400).json({ ok: false, error: 'Sin UIDs para eliminar' })
  }
  try {
    const { rowCount } = await pool.query('DELETE FROM articulos WHERE uid = ANY($1::text[])', [uids])
    res.json({ ok: true, eliminados: rowCount || 0 })
  } catch (e) {
    console.error('[Articulos] delete error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/articulos', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      `SELECT uid, codigo, descripcion, nombre, tipo, para_venta, iva,
              grupo_articulos, presentacion_modelo, almacen_inicial, medida,
              factor_conversion, marca, precio_venta, stock_maximo, stock_minimo,
              existencia, centro_costo_venta, centro_costo_compra
       FROM articulos ORDER BY codigo`
    )
    res.json({
      ok: true,
      articulos: rows.map((r) => ({
        uid: r.uid,
        codigo: r.codigo,
        descripcion: r.descripcion,
        nombre: r.nombre,
        tipo: r.tipo,
        paraVenta: r.para_venta,
        iva: r.iva,
        grupoArticulos: r.grupo_articulos,
        presentacionModelo: r.presentacion_modelo,
        almacenInicial: r.almacen_inicial,
        medida: r.medida,
        factorConversion: Number(r.factor_conversion),
        marca: r.marca,
        precioVenta: Number(r.precio_venta),
        stockMaximo: Number(r.stock_maximo),
        stockMinimo: Number(r.stock_minimo),
        existencia: Number(r.existencia),
        centroCostoVenta: r.centro_costo_venta,
        centroCostoCompra: r.centro_costo_compra
      }))
    })
  } catch (e) {
    console.error('[Articulos] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Compras: Maestro de Activos Fijos ===
// La depreciación se calcula en el cliente; aquí solo se persiste la ficha.

async function upsertActivosFijos(activos) {
  let inserted = 0
  let updated = 0
  for (const a of activos) {
    if (!a || !a.uid || !a.codigo) continue
    const { rows } = await pool.query(
      `INSERT INTO activos_fijos (
         uid, codigo, descripcion, categoria, fecha_adquisicion,
         fecha_puesta_en_servicio, rif_proveedor, proveedor, numero_factura,
         costo_adquisicion, gastos_capitalizables, valor_residual, vida_util_anos,
         metodo_depreciacion, tasa_depreciacion_anual, cuenta_activo,
         cuenta_depreciacion_acumulada, cuenta_gasto_depreciacion,
         centro_costo, ubicacion, responsable, estado, observaciones
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT (codigo) DO UPDATE SET
         descripcion = EXCLUDED.descripcion,
         categoria = EXCLUDED.categoria,
         fecha_adquisicion = EXCLUDED.fecha_adquisicion,
         fecha_puesta_en_servicio = EXCLUDED.fecha_puesta_en_servicio,
         rif_proveedor = EXCLUDED.rif_proveedor,
         proveedor = EXCLUDED.proveedor,
         numero_factura = EXCLUDED.numero_factura,
         costo_adquisicion = EXCLUDED.costo_adquisicion,
         gastos_capitalizables = EXCLUDED.gastos_capitalizables,
         valor_residual = EXCLUDED.valor_residual,
         vida_util_anos = EXCLUDED.vida_util_anos,
         metodo_depreciacion = EXCLUDED.metodo_depreciacion,
         tasa_depreciacion_anual = EXCLUDED.tasa_depreciacion_anual,
         cuenta_activo = EXCLUDED.cuenta_activo,
         cuenta_depreciacion_acumulada = EXCLUDED.cuenta_depreciacion_acumulada,
         cuenta_gasto_depreciacion = EXCLUDED.cuenta_gasto_depreciacion,
         centro_costo = EXCLUDED.centro_costo,
         ubicacion = EXCLUDED.ubicacion,
         responsable = EXCLUDED.responsable,
         estado = EXCLUDED.estado,
         observaciones = EXCLUDED.observaciones
       RETURNING (xmax = 0) AS is_new`,
      [
        a.uid, a.codigo, a.descripcion || '', a.categoria || 'Otros',
        a.fechaAdquisicion || '', a.fechaPuestaEnServicio || '',
        a.rifProveedor || '', a.proveedor || '', a.numeroFactura || '',
        a.costoAdquisicion ?? 0, a.gastosCapitalizables ?? 0, a.valorResidual ?? 0,
        a.vidaUtilAnos ?? 0, a.metodoDepreciacion || 'Linea recta',
        a.tasaDepreciacionAnual ?? 0, a.cuentaActivo || '',
        a.cuentaDepreciacionAcumulada || '', a.cuentaGastoDepreciacion || '',
        a.centroCosto || '', a.ubicacion || '', a.responsable || '',
        a.estado || 'Activo', a.observaciones || ''
      ]
    )
    if (rows[0] && rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/activos-fijos/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const lista = Array.isArray(body) ? body : (body && Array.isArray(body.activos) ? body.activos : null)
  if (!lista || !lista.length) {
    return res.status(400).json({ ok: false, error: 'Sin activos fijos para sincronizar' })
  }
  try {
    res.json({ ok: true, ...(await upsertActivosFijos(lista)) })
  } catch (e) {
    console.error('[ActivosFijos] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/activos-fijos/delete', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const uids = Array.isArray(body) ? body : (body && Array.isArray(body.uid) ? body.uid : null)
  if (!uids || !uids.length) {
    return res.status(400).json({ ok: false, error: 'Sin UIDs para eliminar' })
  }
  try {
    const { rowCount } = await pool.query('DELETE FROM activos_fijos WHERE uid = ANY($1::text[])', [uids])
    res.json({ ok: true, eliminados: rowCount || 0 })
  } catch (e) {
    console.error('[ActivosFijos] delete error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/activos-fijos', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query(
      `SELECT uid, codigo, descripcion, categoria, fecha_adquisicion,
              fecha_puesta_en_servicio, rif_proveedor, proveedor, numero_factura,
              costo_adquisicion, gastos_capitalizables, valor_residual, vida_util_anos,
              metodo_depreciacion, tasa_depreciacion_anual, cuenta_activo,
              cuenta_depreciacion_acumulada, cuenta_gasto_depreciacion,
              centro_costo, ubicacion, responsable, estado, observaciones
       FROM activos_fijos ORDER BY codigo`
    )
    res.json({
      ok: true,
      activos: rows.map((r) => ({
        uid: r.uid,
        codigo: r.codigo,
        descripcion: r.descripcion,
        categoria: r.categoria,
        fechaAdquisicion: r.fecha_adquisicion,
        fechaPuestaEnServicio: r.fecha_puesta_en_servicio,
        rifProveedor: r.rif_proveedor,
        proveedor: r.proveedor,
        numeroFactura: r.numero_factura,
        costoAdquisicion: Number(r.costo_adquisicion),
        gastosCapitalizables: Number(r.gastos_capitalizables),
        valorResidual: Number(r.valor_residual),
        vidaUtilAnos: Number(r.vida_util_anos),
        metodoDepreciacion: r.metodo_depreciacion,
        tasaDepreciacionAnual: Number(r.tasa_depreciacion_anual),
        cuentaActivo: r.cuenta_activo,
        cuentaDepreciacionAcumulada: r.cuenta_depreciacion_acumulada,
        cuentaGastoDepreciacion: r.cuenta_gasto_depreciacion,
        centroCosto: r.centro_costo,
        ubicacion: r.ubicacion,
        responsable: r.responsable,
        estado: r.estado,
        observaciones: r.observaciones
      }))
    })
  } catch (e) {
    console.error('[ActivosFijos] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Maestros: Parámetros (empresa, UT, tasas) ===

async function upsertParametros(parametros) {
  let inserted = 0
  let updated = 0
  for (const p of parametros) {
    const { rows } = await pool.query(
      `INSERT INTO parametros (clave, valor)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor
       RETURNING (xmax = 0) AS is_new`,
      [p.clave, JSON.stringify(p.valor || {})]
    )
    if (rows[0].is_new) inserted++
    else updated++
  }
  return { inserted, updated }
}

router.post('/parametros/sync', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  const body = req.body
  const parametros = Array.isArray(body) ? body : (body && Array.isArray(body.parametros) ? body.parametros : null)
  if (!parametros || !parametros.length) {
    return res.status(400).json({ ok: false, error: 'Sin parámetros para sincronizar' })
  }
  try {
    const result = await upsertParametros(parametros)
    res.json({ ok: true, ...result })
  } catch (e) {
    console.error('[Parametros] sync error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/parametros', async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, error: 'PostgreSQL no configurado (falta DATABASE_URL)' })
  }
  try {
    const { rows } = await pool.query('SELECT clave, valor FROM parametros')
    res.json({ ok: true, parametros: rows.map(r => ({ clave: r.clave, valor: r.valor })) })
  } catch (e) {
    console.error('[Parametros] list error:', errText(e))
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// Sonda de salud de la API (usada por el front para saber si la API esta viva).
router.get('/health', async (req, res) => {
  let db = 'deshabilitado'
  if (pool) {
    try {
      await pool.query('SELECT 1')
      db = 'ok'
    } catch (e) {
      db = 'error'
    }
  }
  res.json({
    ok: true,
    service: 'dualledger-api',
    version: 1,
    db,
    hora: new Date().toISOString()
  })
})

// Autenticación server-side: toda ruta /api exige JWT, salvo el
// health, el login y /admin/* (que usa su propio token de
// administración). Va ANTES que los routers para cubrir también
// server/routes/compras.js.
const requerirAuth = middlewareAuth(jwt.secreto)
app.use('/api', (req, res, next) => {
  if (esRutaExenta(req.path)) return next()
  return requerirAuth(req, res, next)
})

app.use('/api', router)

// Libro de Compras (módulo de compras)
app.use('/api', createComprasRouter({ getPool: () => pool }))

// ============================================================
// Rutas administrativas (provisionales, mientras no exista la
// versión oficial con dominio propio): /api/admin/*
// ============================================================

// valida la base de datos => 409 cuando Postgres no está levantado
function requirePool(res) {
  if (pool) return pool
  res.status(409).json({ ok: false, code: 'DB_DOWN', error: 'La base de datos no está levantada' })
  return null
}

function maskUrl(url) {
  try {
    const u = new URL(url)
    return `${u.protocol}//***:***@${u.host}${u.pathname}`
  } catch {
    return 'postgres://***'
  }
}

async function poolReady(p) {
  await p.query('SELECT 1')
}

// ============================================================
// Rutas /api/admin/* (P0): requieren token de administración.
// El frontend NO usa estas rutas; son herramientas de operación
// (importar SQL, cambiar DATABASE_URL, CRUD de tablas, exportar).
// ============================================================
const { token: adminToken, generado: adminTokenGenerado } = resolverTokenAdmin()
if (adminTokenGenerado) {
  console.log('[seguridad] ADMIN_TOKEN no definido; token de este arranque:', adminToken)
}
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Demasiadas peticiones administrativas; intenta más tarde.' }
})
router.use('/admin', adminLimiter, middlewareAdmin(adminToken))

router.get('/admin/status', async (req, res) => {
  let docker = false
  try { docker = await dbAdmin.dockerAvailable() } catch { docker = false }
  const body = {
    ok: true,
    pool: !!pool,
    databaseUrlConfigured: !!dbAdmin.readEnvUrl(),
    docker,
    tables: null
  }
  if (pool) {
    try { body.tables = await dbAdmin.listTables(pool) }
    catch (e) { body.tableError = e.message }
  }
  res.json(body)
})

router.post('/admin/db/up', async (req, res) => {
  if (pool) return res.json({ ok: true, already: true })
  try {
    const dockerReady = await dbAdmin.dockerAvailable()
    if (!dockerReady) {
      throw new Error('No se encontró Docker en el PATH. Asegúrate de que Docker Desktop esté instalado y encendido.')
    }
    await dbAdmin.dockerComposeUp()
    let url = dbAdmin.readEnvUrl() || process.env.DATABASE_URL
    if (!url) {
      url = dbAdmin.DEFAULT_LOCAL_URL
      dbAdmin.writeEnvUrl(url)
    }
    process.env.DATABASE_URL = url
    pool = dbAdmin.createPool(url)
    await poolReady(pool)
    await dbAdmin.applySchema(pool)
    res.json({ ok: true, docker: true, url: maskUrl(url) })
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: errText(e),
      hint: 'Puedes levantar Postgres con Docker Desktop o conectar una DATABASE_URL externa desde "Conexión manual".'
    })
  }
})

router.post('/admin/db/down', async (req, res) => {
  try {
    await dbAdmin.dockerComposeDown()
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/admin/db/connect', async (req, res) => {
  const url = (req.body && typeof req.body.url === 'string') ? req.body.url.trim() : ''
  if (!/^postgres(ql)?:\/\//i.test(url)) {
    return res.status(400).json({ ok: false, error: 'URL no válida (formato postgres://usuario:clave@host:puerto/bd)' })
  }
  try {
    await dbAdmin.testConnection(url)
    dbAdmin.writeEnvUrl(url)
    process.env.DATABASE_URL = url
    pool = dbAdmin.createPool(url)
    await poolReady(pool)
    await dbAdmin.applySchema(pool)
    res.json({ ok: true, url: maskUrl(url) })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

function parseTableName(req, res) {
  const name = req.params.name
  if (!dbAdmin.validName(name)) {
    res.status(400).json({ ok: false, error: 'Nombre de tabla no válido' })
    return null
  }
  return name
}

router.get('/admin/tables', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  try {
    res.json({ ok: true, tables: await dbAdmin.listTables(p) })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/admin/tables/:name', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  try {
    const info = await dbAdmin.tableInfo(p, name)
    const total = await dbAdmin.totalRows(p, name)
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500)
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0)
    const order = typeof req.query.order === 'string' && dbAdmin.validName(req.query.order) ? req.query.order : null
    const rows = await dbAdmin.fetchRows(p, name, { limit, offset, order })
    res.json({ ok: true, table: info, total, limit, offset, rows })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/admin/tables/:name/rows', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  const row = req.body && req.body.row && typeof req.body.row === 'object' && !Array.isArray(req.body.row)
    ? req.body.row
    : (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null)
  if (!row) return res.status(400).json({ ok: false, error: 'Fila no válida' })
  try {
    const info = await dbAdmin.tableInfo(p, name)
    const created = await dbAdmin.insertRow(p, info, row)
    res.status(201).json({ ok: true, row: created })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.put('/admin/tables/:name/rows', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  const body = req.body || {}
  if (!body.key || typeof body.key !== 'object' || !body.row || typeof body.row !== 'object') {
    return res.status(400).json({ ok: false, error: 'Se esperaba { key: {...}, row: {...} }' })
  }
  try {
    const info = await dbAdmin.tableInfo(p, name)
    const updated = await dbAdmin.updateRow(p, info, body.key, body.row)
    if (!updated) return res.status(404).json({ ok: false, error: 'Fila no encontrada' })
    res.json({ ok: true, row: updated })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.delete('/admin/tables/:name/rows', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  const body = req.body || {}
  const keys = Array.isArray(body)
    ? body
    : Array.isArray(body.keys)
      ? body.keys
      : body.key
        ? [body.key]
        : null
  if (!keys || !keys.length) return res.status(400).json({ ok: false, error: 'Sin llaves para eliminar' })
  try {
    const info = await dbAdmin.tableInfo(p, name)
    const deleted = await dbAdmin.deleteRows(p, info, keys)
    res.json({ ok: true, deleted })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// Nota de orden: las rutas literales (/all, /sql) deben registrarse
// ANTES que las paramétricas (/:name) o Express las captura primero.
router.get('/admin/export/all', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const fmt = String(req.query.fmt || 'sql').toLowerCase()
  if (!['json', 'sql'].includes(fmt)) return res.status(400).json({ ok: false, error: 'Formato no válido (json o sql)' })
  try {
    const lists = await dbAdmin.listTables(p)
    const tables = []
    for (const t of lists) {
      const info = await dbAdmin.tableInfo(p, t.name)
      const rows = await dbAdmin.selectAll(p, t.name)
      tables.push({ ...info, rows })
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    if (fmt === 'json') {
      const obj = {}
      for (const t of tables) obj[t.name] = t.rows
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="dualledger-export-${stamp}.json"`)
      res.send(ed.rowsToJson(obj))
    } else {
      res.setHeader('Content-Type', 'application/sql; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="dualledger-export-${stamp}.sql"`)
      res.send(ed.catalogToSql(tables))
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.get('/admin/export/:name', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  const fmt = String(req.query.fmt || 'csv').toLowerCase()
  if (!['csv', 'json', 'sql'].includes(fmt)) return res.status(400).json({ ok: false, error: 'Formato no válido (csv, json o sql)' })
  try {
    const info = await dbAdmin.tableInfo(p, name)
    const rows = await dbAdmin.selectAll(p, name)
    const map = {
      csv: [ed.rowsToCsv(info.columns, rows), 'text/csv'],
      json: [ed.rowsToJson(rows), 'application/json'],
      sql: [ed.rowsToInserts(name, info.columns, rows), 'application/sql']
    }
    const [content, ctype] = map[fmt]
    res.setHeader('Content-Type', `${ctype}; charset=utf-8`)
    res.setHeader('Content-Disposition', `attachment; filename="${name}.${fmt}"`)
    res.send(content)
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

router.post('/admin/import/sql', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const content = String((req.body && req.body.content) || '')
  if (!content.trim()) return res.status(400).json({ ok: false, error: 'Script vacío' })
  if (content.length > 50 * 1024 * 1024) return res.status(400).json({ ok: false, error: 'Script demasiado grande' })
  try {
    await p.query(content)
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e).slice(0, 500) })
  }
})

router.post('/admin/import/:name', async (req, res) => {
  const p = requirePool(res)
  if (!p) return
  const name = parseTableName(req, res)
  if (!name) return
  const fmt = String((req.body && req.body.fmt) || '').toLowerCase()
  const content = String((req.body && req.body.content) || '')
  if (!['csv', 'json'].includes(fmt)) return res.status(400).json({ ok: false, error: 'Formato no válido (csv o json)' })
  try {
    const info = await dbAdmin.tableInfo(p, name)
    let rows
    if (fmt === 'csv') {
      const parsed = ed.parseCsv(content)
      const known = new Set(info.columns.map((c) => c.name))
      const bad = parsed.columns.filter((c) => !known.has(c))
      if (bad.length) return res.status(400).json({ ok: false, error: `Columnas desconocidas en el CSV: ${bad.join(', ')}` })
      rows = parsed.rows.map((arr) => {
        const o = {}
        parsed.columns.forEach((c, i) => { o[c] = arr[i] })
        return o
      })
    } else {
      rows = ed.parseJsonContent(content, false).rows
    }
    const imported = await dbAdmin.upsertRows(p, info, rows)
    res.json({ ok: true, imported })
  } catch (e) {
    res.status(500).json({ ok: false, error: errText(e) })
  }
})

// === Frontend estatico (opcional) ===
// La API NO sirve el frontend por defecto: son despliegues separados.
// Activa SERVE_STATIC=1 solo para despliegues de un solo proceso.
const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('server/index.js')

if (SERVE_STATIC) {
  const distDir = join(__dirname, '..', 'dist')
  if (existsSync(distDir)) {
    app.use(express.static(distDir))
    // SPA fallback: cualquier GET que no sea /api ni un asset vuelve a index.html
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || /\.[a-z0-9]+$/i.test(req.path)) {
        return next()
      }
      res.sendFile(join(distDir, 'index.html'))
    })
    console.log(`[DualLedger] Sirviendo build estatico de ${distDir}`)
  } else {
    console.warn('[DualLedger] SERVE_STATIC=1 pero no existe dist/ - sirviendo solo /api')
  }
}

export { app }

if (isDirectRun) {
  // Un error no manejado no debe tumbar la API: se loguea y el proceso sigue.
  process.on('unhandledRejection', (reason) => {
    console.error('[DualLedger API] unhandledRejection:', errText(reason))
  })
  process.on('uncaughtException', (err) => {
    console.error('[DualLedger API] uncaughtException:', errText(err))
  })

  // Última línea de defensa: cualquier error Express responde 500 en vez de
  // dejar la petición colgada o matar el proceso.
  app.use((err, req, res, next) => {
    console.error('[DualLedger API] Error no manejado:', errText(err))
    if (res.headersSent) return next(err)
    res.status(500).json({ ok: false, error: 'Error interno del servidor', detail: errText(err) })
  })

  app.listen(PORT, () => {
    console.log(`[DualLedger API] Corriendo en http://127.0.0.1:${PORT}`)
    console.log(`[DualLedger API] PostgreSQL: ${pool ? 'Conectado' : 'Deshabilitado'}`)
    console.log(
      `[DualLedger API] CORS: ${
        corsOrigins === false
          ? 'cerrado (solo mismo origen; usa CORS_ORIGIN para abrir)'
          : corsOrigins === '*'
            ? '* (abierto a propósito)'
            : corsOrigins.join(', ')
      }`
    )
    console.log(`[DualLedger API] Front estatico: ${SERVE_STATIC ? 'si (SERVE_STATIC=1)' : 'no (desplegar aparte)'}`)
  })
}
