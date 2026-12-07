import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  hashPassword,
  verificarPassword,
  firmarJwt,
  verificarJwt,
  tokenDeRequest,
  esRutaExenta,
  middlewareAuth,
  resolverJwtSecret
} from '../server/auth.mjs'
import { asegurarUsuarios, buscarUsuario, leerUsuarios } from '../server/usuarios.mjs'

// === Contraseñas (bcrypt) ===

test('hashPassword genera un hash bcrypt verificable', async () => {
  const hash = await hashPassword('secreta123')
  assert.match(hash, /^\$2[aby]\$/, 'formato bcrypt')
  assert.notEqual(hash, 'secreta123', 'nunca texto plano')
  assert.equal(await verificarPassword(hash, 'secreta123'), true)
  assert.equal(await verificarPassword(hash, 'otra-clave'), false)
  assert.equal(await verificarPassword('', 'secreta123'), false)
  assert.equal(await verificarPassword(null, 'secreta123'), false)
})

test('dos hashes del mismo password son distintos (sal distinta)', async () => {
  const a = await hashPassword('igual')
  const b = await hashPassword('igual')
  assert.notEqual(a, b)
  assert.equal(await verificarPassword(a, 'igual'), true)
  assert.equal(await verificarPassword(b, 'igual'), true)
})

// === JWT HS256 ===

test('firmarJwt/verificarJwt: roundtrip con payload correcto', () => {
  const { token, expiraEn } = firmarJwt({ sub: 'admin', rol: 'Administrador' }, 'secreto', {
    expiraSeg: 600
  })
  assert.equal(token.split('.').length, 3, 'header.payload.firma')
  assert.ok(expiraEn > Math.floor(Date.now() / 1000))
  const r = verificarJwt(token, 'secreto')
  assert.equal(r.ok, true)
  assert.equal(r.payload.sub, 'admin')
  assert.equal(r.payload.rol, 'Administrador')
  assert.ok(typeof r.payload.iat === 'number')
  assert.ok(typeof r.payload.exp === 'number')
})

test('verificarJwt rechaza: token alterado, secreto distinto y malformado', () => {
  const { token } = firmarJwt({ sub: 'admin' }, 'secreto')
  const partes = token.split('.')

  // Payload alterado (rol cambiado) con la firma original.
  const payloadMalo = Buffer.from(
    JSON.stringify({ sub: 'admin', rol: 'Administrador', exp: 9999999999 })
  )
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  const alterado = `${partes[0]}.${payloadMalo}.${partes[2]}`
  assert.equal(verificarJwt(alterado, 'secreto').ok, false, 'payload alterado')

  // Secreto equivocado.
  assert.equal(verificarJwt(token, 'otro-secreto').ok, false, 'secreto distinto')

  // Malformados.
  assert.equal(verificarJwt('', 'secreto').ok, false, 'vacío')
  assert.equal(verificarJwt('solo-dos.partes', 'secreto').ok, false, 'falta firma')
  assert.equal(verificarJwt(undefined, 'secreto').ok, false, 'undefined')
  assert.equal(verificarJwt(token, '').ok, false, 'sin secreto')
})

test('verificarJwt rechaza tokens expirados', () => {
  const ahora = 1_000_000
  const { token } = firmarJwt({ sub: 'admin' }, 'secreto', { expiraSeg: 60, ahora })
  assert.equal(verificarJwt(token, 'secreto', { ahora: ahora + 59 }).ok, true, 'aún vigente')
  const r = verificarJwt(token, 'secreto', { ahora: ahora + 61 })
  assert.equal(r.ok, false)
  assert.match(r.error, /expirado/)
})

test('resolverJwtSecret: usa JWT_SECRET o genera uno aleatorio', () => {
  const fijo = resolverJwtSecret(() => '  mi-secreto  ')
  assert.equal(fijo.secreto, 'mi-secreto')
  assert.equal(fijo.generado, false)
  const generado = resolverJwtSecret(() => '')
  assert.equal(generado.generado, true)
  assert.match(generado.secreto, /^[0-9a-f]{64}$/)
})

// === Peticiones y middleware ===

function fakeReq(headers = {}, path = '/x') {
  const lower = {}
  for (const [k, v] of Object.entries(headers)) lower[k.toLowerCase()] = v
  return { path, get: (n) => lower[String(n).toLowerCase()] || '' }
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

test('tokenDeRequest: Bearer, X-Auth-Token o vacío', () => {
  assert.equal(tokenDeRequest(fakeReq({ authorization: 'Bearer abc123' })), 'abc123')
  assert.equal(tokenDeRequest(fakeReq({ 'x-auth-token': 'xyz' })), 'xyz')
  assert.equal(tokenDeRequest(fakeReq({})), '')
  assert.equal(tokenDeRequest(fakeReq({ authorization: 'Basic abc' })), '', 'otro esquema no sirve')
})

test('esRutaExenta: solo health, login y admin', () => {
  for (const p of ['/', '/health', '/auth/login', '/admin/status', '/admin/import/sql']) {
    assert.equal(esRutaExenta(p), true, `${p} exenta`)
  }
  for (const p of ['/proveedores', '/captcha', '/auth/me', '/compras/documentos', '/accounts']) {
    assert.equal(esRutaExenta(p), false, `${p} requiere JWT`)
  }
})

test('middlewareAuth: adjunta req.usuario con token válido', () => {
  const { token } = firmarJwt({ sub: 'admin', rol: 'Administrador' }, 'secreto')
  const mw = middlewareAuth('secreto')
  const req = fakeReq({ authorization: `Bearer ${token}` })
  let nextLlamado = false
  mw(req, fakeRes(), () => {
    nextLlamado = true
  })
  assert.equal(nextLlamado, true)
  assert.equal(req.usuario.sub, 'admin')
})

test('middlewareAuth: 401 sin token o con token inválido', () => {
  const mw = middlewareAuth('secreto')
  for (const headers of [{}, { authorization: 'Bearer inventado' }]) {
    const res = fakeRes()
    let nextLlamado = false
    mw(fakeReq(headers), res, () => {
      nextLlamado = true
    })
    assert.equal(nextLlamado, false)
    assert.equal(res.statusCode, 401)
    assert.equal(res.body.ok, false)
    assert.match(res.body.error, /No autenticado/)
  }
})

// === Almacenamiento de usuarios ===

test('asegurarUsuarios crea cuentas con hash bcrypt (sin texto plano)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dl-usuarios-'))
  const ruta = join(dir, 'usuarios.json')
  try {
    const r = await asegurarUsuarios({ ruta, passwordAdmin: 'clave-admin' })
    assert.equal(r.creado, true)

    const crudo = readFileSync(ruta, 'utf8')
    assert.ok(!crudo.includes('clave-admin'), 'la contraseña no queda en el archivo')
    assert.ok(!crudo.includes('admin123'), 'ninguna contraseña en texto plano')

    const usuarios = leerUsuarios(ruta)
    assert.equal(usuarios.length, 2)
    assert.match(usuarios[0].passwordHash, /^\$2[aby]\$/)

    // Login real contra el archivo.
    assert.equal(await verificarPassword(usuarios[0].passwordHash, 'clave-admin'), true)
    assert.equal(await verificarPassword(usuarios[0].passwordHash, 'mala'), false)

    // No se recrea si ya existe.
    const r2 = await asegurarUsuarios({ ruta, passwordAdmin: 'otra' })
    assert.equal(r2.creado, false)

    // Búsqueda case-insensitive, solo activos.
    assert.equal(buscarUsuario('ADMIN', ruta).username, 'admin')
    assert.equal(buscarUsuario('no-existe', ruta), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
