import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  coincideToken,
  resolverTokenAdmin,
  middlewareAdmin,
  resolverOrigenCors
} from '../server/security.mjs'
import { corsParaOrigen, deployAutorizado, generarToken } from '../worker/src/security.mjs'

// ============ API Express: token de administración ============

test('coincideToken: solo true con tokens idénticos', () => {
  assert.equal(coincideToken('secreto123', 'secreto123'), true)
  assert.equal(coincideToken('secreto123', 'secreto124'), false)
  assert.equal(coincideToken('', 'secreto123'), false)
  assert.equal(coincideToken('secreto123', ''), false)
  assert.equal(coincideToken(undefined, undefined), false)
  assert.equal(coincideToken('corto', 'mucho más largo'), false, 'longitudes distintas no comparan')
})

test('resolverTokenAdmin: usa ADMIN_TOKEN si está definido', () => {
  const r = resolverTokenAdmin(() => '  mi-token-secreto  ')
  assert.equal(r.token, 'mi-token-secreto')
  assert.equal(r.generado, false)
})

test('resolverTokenAdmin: genera uno aleatorio si falta (fail-closed)', () => {
  const a = resolverTokenAdmin(() => '')
  const b = resolverTokenAdmin(() => undefined)
  assert.equal(a.generado, true)
  assert.equal(b.generado, true)
  assert.match(a.token, /^[0-9a-f]{48}$/)
  assert.notEqual(a.token, b.token, 'cada arranque genera uno distinto')
})

function fakeReq(headers = {}) {
  const lower = {}
  for (const [k, v] of Object.entries(headers)) lower[k.toLowerCase()] = v
  return { get: (name) => lower[String(name).toLowerCase()] || '' }
}

function fakeRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    }
  }
}

test('middlewareAdmin: deja pasar con X-Admin-Token correcto', () => {
  const mw = middlewareAdmin('token-bueno')
  let nextLlamado = false
  mw(fakeReq({ 'x-admin-token': 'token-bueno' }), fakeRes(), () => {
    nextLlamado = true
  })
  assert.equal(nextLlamado, true)
})

test('middlewareAdmin: deja pasar con Authorization Bearer', () => {
  const mw = middlewareAdmin('token-bueno')
  let nextLlamado = false
  mw(fakeReq({ authorization: 'Bearer token-bueno' }), fakeRes(), () => {
    nextLlamado = true
  })
  assert.equal(nextLlamado, true)
})

test('middlewareAdmin: rechaza con 403 si falta o falla el token', () => {
  const mw = middlewareAdmin('token-bueno')
  for (const headers of [{}, { 'x-admin-token': 'otro' }, { authorization: 'Bearer malo' }]) {
    const res = fakeRes()
    let nextLlamado = false
    mw(fakeReq(headers), res, () => {
      nextLlamado = true
    })
    assert.equal(nextLlamado, false, `rechaza ${JSON.stringify(headers)}`)
    assert.equal(res.statusCode, 403)
    assert.equal(res.body.ok, false)
  }
})

// ============ API Express: CORS ============

test('resolverOrigenCors: sin configurar no envía cabeceras CORS', () => {
  assert.equal(resolverOrigenCors(''), false)
  assert.equal(resolverOrigenCors(undefined), false)
  assert.equal(resolverOrigenCors('   '), false)
})

test('resolverOrigenCors: lista explícita y "*" solo si se pide', () => {
  assert.deepEqual(resolverOrigenCors('https://a.com, https://b.com'), [
    'https://a.com',
    'https://b.com'
  ])
  assert.equal(resolverOrigenCors('*'), '*')
  assert.equal(resolverOrigenCors('https://a.com,*'), '*', 'con * la lista se abre a propósito')
})

// ============ Worker SENIAT ============

test('corsParaOrigen: sin Origin (server-to-server) responde sin ACAO', () => {
  const h = corsParaOrigen(null, '')
  assert.ok(h)
  assert.equal(h['Access-Control-Allow-Origin'], undefined)
  assert.equal(h['Access-Control-Allow-Methods'], 'POST, GET, OPTIONS')
})

test('corsParaOrigen: solo orígenes listados; sin lista, bloqueado', () => {
  assert.equal(corsParaOrigen('https://app.com', ''), null, 'sin CORS_ORIGIN no hay cruce')
  const ok = corsParaOrigen('https://app.com', 'https://app.com')
  assert.equal(ok['Access-Control-Allow-Origin'], 'https://app.com')
  const no = corsParaOrigen('https://evil.com', 'https://app.com')
  assert.equal(no, null, 'origen no listado -> bloqueado')
  const abierto = corsParaOrigen('https://cualquiera.com', '*')
  assert.equal(abierto['Access-Control-Allow-Origin'], '*', '"*" explícito abre a propósito')
})

test('deployAutorizado: exige WORKER_DEPLOY_TOKEN (fail-closed)', () => {
  const conHeader = { headers: { get: (n) => (n === 'x-deploy-token' ? 'tok-bueno' : '') } }
  const conBearer = {
    headers: { get: (n) => (n === 'authorization' ? 'Bearer tok-bueno' : '') }
  }
  const sinHeader = { headers: { get: () => '' } }
  const headerMalo = { headers: { get: (n) => (n === 'x-deploy-token' ? 'malo' : '') } }

  assert.equal(deployAutorizado(conHeader, 'tok-bueno'), true)
  assert.equal(deployAutorizado(conBearer, 'tok-bueno'), true)
  assert.equal(deployAutorizado(headerMalo, 'tok-bueno'), false)
  assert.equal(deployAutorizado(conHeader, ''), false, 'sin env: todo denegado')
  assert.equal(deployAutorizado(conHeader, undefined), false)
  assert.equal(deployAutorizado(sinHeader, 'tok-bueno'), false)
})

test('generarToken produce tokens únicos de 48 hex', () => {
  const a = generarToken()
  const b = generarToken()
  assert.match(a, /^[0-9a-f]{48}$/)
  assert.notEqual(a, b)
})
