import { corsParaOrigen, deployAutorizado } from './security.mjs'
// Módulo SENIAT compartido con la API Express local
// (shared/seniat.mjs: antes duplicado en worker y server,
// con parseResult divergente — hallazgo P1 del análisis).
import {
  getSeniatConfig,
  normalizeCookies,
  stripCookieParts,
  normalizarRifSeniat,
  obtenerCaptchaSeniat,
  validarCaptchaSeniat,
  consultarRifSeniat,
  parseConsultaRif
} from '../../shared/seniat.mjs'

const CF_API = 'https://api.cloudflare.com/client/v4'
const WORKER_NAME = 'dual-ledger-seniat'
const KV_BINDING = 'RIF_CACHE'
const DEPLOY_COMPATIBILITY_DATE = '2025-06-01'

// CORS (P0): las cabeceras se calculan por petición en fetch()
// con corsParaOrigen() (solo orígenes de CORS_ORIGIN); ver
// src/security.mjs.

const MAX_RETRY_HINT = 3

async function cfRequest(token, path, options = {}) {
  const res = await fetch(`${CF_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  })
  let payload
  try {
    payload = await res.json()
  } catch {
    payload = null
  }
  if (!res.ok) {
    const e0 = payload && payload.errors && payload.errors[0]
    const code = e0 && e0.code
    const msg = (e0 && e0.message) || `HTTP ${res.status}`
    if (code === 9109 && /location/i.test(msg)) {
      throw new Error(
        'El API Token tiene restricción de IP: el despliegue se hace desde la IP del Worker. ' +
          'Quita "Client IP Address Filtering" al crear el token o crea uno nuevo sin restricciones.'
      )
    }
    if (code === 10000 || /authentication/i.test(msg)) {
      throw new Error(
        'El API Token no es válido: cópialo completo al crearlo (empieza por cfat_ y termina sin saltos ni espacios) y asegúrate de haber elegido tu cuenta en "Account Resources" → "Include".'
      )
    }
    if (code === 10005 || /invalid account/i.test(msg)) {
      throw new Error('El Account ID no existe o no pertenece al token. Verifícalo en Cloudflare (My Profile → Account ID).')
    }
    throw new Error(msg)
  }
  return payload
}

async function verifyCfToken(token) {
  const data = await cfRequest(token, '/accounts')
  return !!(data.result && data.result.length)
}

async function resolveAccount(token) {
  const data = await cfRequest(token, '/accounts')
  const accounts = (data.result || []).filter((a) => a && a.id)
  if (!accounts.length) throw new Error('El token no tiene acceso a ninguna cuenta')
  return accounts[0].id
}

async function ensureNamespace(token, accountId) {
  const list = await cfRequest(token, `/accounts/${accountId}/storage/kv/namespaces?per_page=50`)
  const existing = (list.result || []).find((n) => n && n.title === KV_BINDING)
  if (existing) return existing.id
  const created = await cfRequest(token, `/accounts/${accountId}/storage/kv/namespaces`, {
    method: 'POST',
    body: JSON.stringify({ title: KV_BINDING })
  })
  return created.result.id
}

async function deployWorkerScript(token, accountId, kvId, script) {
  const metadata = JSON.stringify({
    main_module: 'index.js',
    bindings: [
      { type: 'kv_namespace', name: KV_BINDING, namespace_id: kvId }
    ],
    compatibility_date: DEPLOY_COMPATIBILITY_DATE
  })

  const form = new FormData()
  form.append('metadata', metadata)
  form.append(
    'index.js',
    new Blob([script], { type: 'application/javascript+module' }),
    'index.js'
  )

  const res = await fetch(`${CF_API}/accounts/${accountId}/workers/scripts/${WORKER_NAME}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: form
  })

  let payload
  try {
    payload = await res.json()
  } catch {
    payload = null
  }
  if (!res.ok) {
    const msg = (payload && payload.errors && payload.errors[0] && payload.errors[0].message) || `HTTP ${res.status}`
    throw new Error(msg)
  }
  return (payload.result && payload.result.id) || WORKER_NAME
}

async function resolveSubdomain(token, accountId) {
  try {
    const data = await cfRequest(token, `/accounts/${accountId}/workers/subdomain`)
    return (data.result && data.result.subdomain) || null
  } catch {
    return null
  }
}

function json(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // CORS (P0): solo orígenes listados en CORS_ORIGIN (separados
    // por coma). Sin lista no hay cabeceras CORS y el navegador
    // bloquea el cruce; las llamadas server-to-server (sin Origin)
    // no están sujetas a CORS y siguen funcionando.
    const cors = corsParaOrigen(request.headers.get('Origin'), env.CORS_ORIGIN)
    const responder = (data, status = 200) => json(data, status, cors)

    if (request.method === 'OPTIONS') {
      if (!cors['Access-Control-Allow-Origin']) {
        return new Response(null, { status: 403 })
      }
      return new Response(null, { status: 204, headers: cors })
    }

    if (url.pathname === '/captcha' && request.method === 'POST') {
      // Configuración del SENIAT (headers > env > defaults). Solo se
      // configura la URL base: el resto de rutas se deriva de ella.
      const reqHeaders = Object.fromEntries(request.headers.entries())
      const seniat = getSeniatConfig(reqHeaders)

      try {
        const { token, imageBase64, cookies } = await obtenerCaptchaSeniat(seniat)
        // `token` y `cookies` viajan al cliente y vuelven en /verify:
        // el SENIAT exige que las cuatro llamadas compartan la sesión.
        return responder({ ok: true, imageBase64, cookies, token })
      } catch (e) {
        return responder({ ok: false, error: 'No se pudo contactar el SENIAT', detail: String((e && e.message) || e) }, 502)
      }
    }

    if (url.pathname === '/lookup' && request.method === 'POST') {
      let body
      try {
        body = await request.json()
      } catch {
        return responder({ ok: false, error: 'JSON inv\u00e1lido' }, 400)
      }
      const rif = normalizarRifSeniat(body.rif || '')
      if (!rif) return responder({ ok: false, error: 'Falta rif' }, 400)
      if (!env.RIF_CACHE) return responder({ ok: false, hit: false })

      const cached = await env.RIF_CACHE.get(rif)
      if (!cached) return responder({ ok: false, hit: false })
      try {
        return responder({ ...JSON.parse(cached), ok: true, hit: true, fromCache: true })
      } catch {
        return responder({ ok: false, hit: false })
      }
    }

    if (url.pathname === '/verify' && request.method === 'POST') {
      let body
      try {
        body = await request.json()
      } catch {
        return responder({ ok: false, error: 'JSON inv\u00e1lido' }, 400)
      }

      const rif = normalizarRifSeniat(body.rif || '')
      const codigo = String(body.codigo || '').trim()
      // Mismos valores que devolvió /captcha: sin ellos el SENIAT
      // responde 400 RIF_INQUIRY_CAPTCHA_INVALID.
      const token = String(body.token || '').trim()
      const cookies = stripCookieParts(normalizeCookies(body.cookies))
      const forceRefresh = !!body.forceRefresh
      const debug = !!body.debug

      if (!rif || !codigo) {
        return responder({ ok: false, error: 'Faltan rif o codigo' }, 400)
      }
      if (!token) {
        return responder({ ok: false, error: 'Falta el token de captcha: pide uno nuevo con /captcha' }, 400)
      }

      try {
        if (!forceRefresh && env.RIF_CACHE) {
          const cached = await env.RIF_CACHE.get(rif)
          if (cached) {
            const data = JSON.parse(cached)
            if (debug) {
              return responder({ ...data, ok: true, fromCache: true, rawHtml: '(en cache)', rawLength: 0 })
            }
            return responder({ ...data, ok: true, fromCache: true })
          }
        }

        // Configuración del SENIAT (headers > env > defaults)
        const reqHeaders = Object.fromEntries(request.headers.entries())
        const seniat = getSeniatConfig(reqHeaders)

        // 1) El código escrito por el usuario, contra la imagen servida.
        const validado = await validarCaptchaSeniat(seniat, { token, codigo, cookies })
        if (!validado.ok) {
          if (validado.motivo === 'captcha') {
            return responder({ ok: false, captchaError: true, retryHint: MAX_RETRY_HINT, detail: validado.mensaje })
          }
          return responder({ ok: false, error: 'No se pudo validar el captcha con el SENIAT', detail: validado.mensaje }, 502)
        }

        // 2) Los datos del contribuyente.
        const consulta = await consultarRifSeniat(seniat, { rif, token, cookies })
        if (!consulta.ok) {
          if (consulta.motivo === 'no-encontrado') return responder({ ok: false, notFound: true, rif })
          if (consulta.motivo === 'captcha') {
            return responder({ ok: false, captchaError: true, retryHint: MAX_RETRY_HINT, detail: consulta.mensaje })
          }
          if (consulta.motivo === 'rif-invalido') return responder({ ok: false, error: consulta.mensaje, rif })
          return responder({ ok: false, error: 'No se pudo consultar el SENIAT', detail: consulta.mensaje }, 502)
        }

        const parsed = parseConsultaRif(consulta.datos)
        const data = {
          rif,
          nombreRazon: parsed.nombreRazon || '',
          porcentajeContribucion: parsed.porcentajeContribucion,
          condicion: parsed.condicion || '',
          actividadEconomica: parsed.actividadEconomica || ''
        }

        if (!data.nombreRazon) {
          return responder({ ok: false, notFound: true, rif })
        }

        if (env.RIF_CACHE) {
          await env.RIF_CACHE.put(rif, JSON.stringify(data))
        }

        if (debug) {
          return responder({ ...data, ok: true, fromCache: false, rawLength: 0 })
        }
        return responder({ ...data, ok: true, fromCache: false })
      } catch (e) {
        return responder({ ok: false, error: 'Fall\u00f3 la consulta al SENIAT', detail: String((e && e.message) || e) }, 502)
      }
    }

    if (url.pathname === '/' && request.method === 'GET') {
      return responder(
        {
          ok: true,
          service: 'dual-ledger-seniat',
          message: 'Worker activo. Usa /verify, /lookup, /captcha o /deploy desde la app.'
        },
        200
      )
    }

    if (url.pathname === '/deploy' && request.method === 'POST') {
      // P0: el despliegue exige WORKER_DEPLOY_TOKEN (fail-closed:
      // sin token configurado la ruta queda cerrada).
      if (!deployAutorizado(request, env.WORKER_DEPLOY_TOKEN)) {
        return responder(
          { ok: false, error: 'Despliegue no autorizado: falta X-Deploy-Token (WORKER_DEPLOY_TOKEN).' },
          403
        )
      }
      let body
      try {
        body = await request.json()
      } catch {
        return responder({ ok: false, error: 'JSON inv\u00e1lido' }, 400)
      }
      const token = String(body.token || '').trim()
      const accountId = String(body.accountId || '').trim()
      const script = String(body.script || '')
      if (!token) return responder({ ok: false, error: 'Falta el API Token de Cloudflare' }, 400)
      if (!script) return responder({ ok: false, error: 'Falta el c\u00f3digo del Worker' }, 400)

      try {
        const valid = await verifyCfToken(token)
        if (!valid) return responder({ ok: false, error: 'El API Token no es v\u00e1lido o est\u00e1 inactivo' }, 401)

        const resolvedAccount = accountId || (await resolveAccount(token))
        const kvId = await ensureNamespace(token, resolvedAccount)
        const scriptName = await deployWorkerScript(token, resolvedAccount, kvId, script)
        const subdomain = await resolveSubdomain(token, resolvedAccount)
        const workerUrl = subdomain
          ? `https://${scriptName}.${subdomain}.workers.dev`
          : `https://${scriptName}.workers.dev`

        return responder({ ok: true, workerUrl, accountId: resolvedAccount })
      } catch (e) {
        return responder(
          { ok: false, error: 'Fall\u00f3 el despliegue: ' + String((e && e.message) || e) },
          502
        )
      }
    }

    return responder({ ok: false, error: 'Ruta no encontrada' }, 404)
  }
}