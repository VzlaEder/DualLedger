import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SENIAT_BASE,
  TOKEN_URL,
  CAPTCHA_URL,
  CONSULTA_URL,
  getSeniatConfig,
  normalizeSeniatBaseUrl,
  seniatPaths,
  normalizarRifSeniat,
  esRifValidoSeniat,
  mergeCookies,
  parseConsultaRif,
  readCookies,
  normalizeCookies,
  stripCookieParts,
  decodeHtml,
  isLikelyImage,
  arrayBufferToBase64,
  fetchWithRetry,
  looksLikeRetry,
  isErrorMessageLike,
  isNotFoundLike,
  extractField,
  cleanName,
  parseResult
} from '../shared/seniat.mjs'

// === Constantes (API nueva: apicontri + /api) ===

test('las rutas del SENIAT cuelgan de la URL base', () => {
  assert.equal(SENIAT_BASE, 'https://apicontri.seniat.gob.ve')
  assert.ok(TOKEN_URL.startsWith(SENIAT_BASE))
  assert.ok(CAPTCHA_URL.startsWith(SENIAT_BASE))
  assert.ok(CONSULTA_URL.startsWith(SENIAT_BASE))
  assert.match(TOKEN_URL, /\/api\/captcha\/token$/)
  assert.match(CAPTCHA_URL, /\/api\/captcha$/)
  assert.match(CONSULTA_URL, /\/api\/v1\/consulta-rif$/)
})

test('normalizeSeniatBaseUrl: solo la raíz (sin /api ni barra final)', () => {
  assert.equal(normalizeSeniatBaseUrl('https://apicontri.seniat.gob.ve/'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl('https://apicontri.seniat.gob.ve/api'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl('apicontri.seniat.gob.ve'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl(''), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl(null), 'https://apicontri.seniat.gob.ve')
})

test('normalizeSeniatBaseUrl: los dominios viejos migran a la API actual', () => {
  // Estos ya NO son la API: sirven portales en SPA y responden HTML.
  assert.equal(normalizeSeniatBaseUrl('https://contribuyente.seniat.gob.ve'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl('https://contribuyentes.seniat.gob.ve'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl('https://www.seniat.gob.ve'), 'https://apicontri.seniat.gob.ve')
  assert.equal(normalizeSeniatBaseUrl('https://www.seniat.gob.ve/consultas/rif'), 'https://apicontri.seniat.gob.ve')
  // Un dominio propio (espejo) no se toca.
  assert.equal(normalizeSeniatBaseUrl('https://mi-espejo.example.com'), 'https://mi-espejo.example.com')
})

test('seniatPaths deriva las tres rutas de la API', () => {
  assert.deepEqual(seniatPaths('https://api.ejemplo.gob.ve/api'), {
    baseUrl: 'https://api.ejemplo.gob.ve',
    tokenUrl: 'https://api.ejemplo.gob.ve/api/captcha/token',
    captchaUrl: 'https://api.ejemplo.gob.ve/api/captcha',
    consultaUrl: 'https://api.ejemplo.gob.ve/api/v1/consulta-rif'
  })
})

test('getSeniatConfig: el header X-Seniat-Base-Url manda sobre el default', () => {
  const cfg = getSeniatConfig({ 'x-seniat-base-url': 'https://otro.example/api' })
  assert.equal(cfg.baseUrl, 'https://otro.example')
  assert.equal(cfg.tokenUrl, 'https://otro.example/api/captcha/token')
  assert.equal(cfg.captchaUrl, 'https://otro.example/api/captcha')
  assert.ok(cfg.userAgent.includes('Mozilla'), 'user-agent por defecto')

  const defecto = getSeniatConfig({})
  assert.equal(defecto.baseUrl, 'https://apicontri.seniat.gob.ve')
})

test('normalizarRifSeniat / esRifValidoSeniat (formato que exige el SENIAT)', () => {
  assert.equal(normalizarRifSeniat('j-500821484-4'), 'J500821484', 'quita el dígito de verificación')
  assert.equal(normalizarRifSeniat(' J 5008 21484 '), 'J500821484')
  assert.equal(normalizarRifSeniat('J500821484'), 'J500821484')
  assert.equal(esRifValidoSeniat('J500821484'), true)
  assert.equal(esRifValidoSeniat('J-500821484-4'), true, 'formato oficial completo')
  assert.equal(esRifValidoSeniat('V123456789'), true)
  assert.equal(esRifValidoSeniat('E123456789'), true)
  assert.equal(esRifValidoSeniat('X500821484'), false, 'letra fuera de V,E,J,P,G,C')
  assert.equal(esRifValidoSeniat('J50082148'), false, 'le faltan dígitos')
  assert.equal(esRifValidoSeniat(''), false)
})

test('mergeCookies: conserva la última versión de cada nombre', () => {
  const a = ['TS01=aaa; Path=/', 'otra=1']
  const b = ['TS01=bbb; Path=/', 'nueva=2']
  assert.deepEqual(mergeCookies(a, b), ['TS01=bbb', 'otra=1', 'nueva=2'])
  assert.deepEqual(mergeCookies(undefined, ['x=1']), ['x=1'])
  assert.deepEqual(mergeCookies(['x=1'], ['x=1; HttpOnly']), ['x=1'])
})

// === Cookies ===

test('readCookies: getSetCookie si existe, si no el header simple', () => {
  const conArray = {
    getSetCookie: () => ['a=1; Path=/', 'b=2; Path=/'],
    get: () => 'a=1; Path=/'
  }
  assert.deepEqual(readCookies(conArray), ['a=1; Path=/', 'b=2; Path=/'])

  const soloGet = {
    get: (k) => (k === 'set-cookie' ? 'c=3; Path=/' : null)
  }
  assert.deepEqual(readCookies(soloGet), ['c=3; Path=/'])

  assert.deepEqual(readCookies({ get: () => null }), [])
})

test('normalizeCookies: array, string y basura', () => {
  assert.deepEqual(normalizeCookies(['a=1', 'mala', 42]), ['a=1'])
  assert.deepEqual(normalizeCookies('a=1; b=2'), ['a=1', 'b=2'])
  assert.deepEqual(normalizeCookies({}), [])
  assert.deepEqual(normalizeCookies(null), [])
})

test('stripCookieParts: conserva solo nombre=valor', () => {
  const crudas = ['JSESSIONID=abc; Path=/; HttpOnly', 'otra=xyz; Secure', 'sin-igual', 42]
  assert.deepEqual(stripCookieParts(crudas), ['JSESSIONID=abc', 'otra=xyz'])
  assert.deepEqual(stripCookieParts(undefined), [])
})

// === HTML / binario ===

test('decodeHtml: UTF-8 y windows-1252 (acentos del SENIAT)', () => {
  assert.equal(decodeHtml(Uint8Array.from([0x63, 0x61, 0x66, 0xc3, 0xa9])), 'café')
  assert.equal(decodeHtml(Uint8Array.from([0x63, 0x61, 0x66, 0xe9])), 'café')
})

test('isLikelyImage: magic bytes de imagen vs HTML de error', () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47])
  const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38])
  const bmp = Uint8Array.from([0x42, 0x4d, 0x00, 0x00])
  const webp = Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0
  ])
  const html = Uint8Array.from(Buffer.from('<html>502</html>'))
  for (const img of [jpeg, png, gif, bmp, webp]) {
    assert.equal(isLikelyImage(img), true, 'imagen detectada')
    assert.equal(isLikelyImage(img.buffer), true, 'acepta ArrayBuffer')
  }
  assert.equal(isLikelyImage(html), false, 'HTML de error no es imagen')
  assert.equal(isLikelyImage(Uint8Array.from([0x42, 0x4d])), false, 'demasiado corto')
})

test('arrayBufferToBase64 sin Buffer (funciona en workerd)', () => {
  assert.equal(arrayBufferToBase64(Buffer.from('hola')), 'aG9sYQ==')
  assert.equal(arrayBufferToBase64(new TextEncoder().encode('dual')), 'ZHVhbA==')
})

// === Red ===

test('fetchWithRetry: reintenta y devuelve el primer éxito', async () => {
  let intentos = 0
  const r = await fetchWithRetry(async () => {
    intentos++
    if (intentos < 2) throw new Error('502 transitorio')
    return 'ok'
  }, 3, 1)
  assert.equal(r, 'ok')
  assert.equal(intentos, 2)
})

test('fetchWithRetry: agota intentos y lanza el último error', async () => {
  let intentos = 0
  await assert.rejects(
    fetchWithRetry(async () => {
      intentos++
      throw new Error('siempre caído')
    }, 2, 1),
    /siempre caído/
  )
  assert.equal(intentos, 2)
})

// === Detección de errores del SENIAT ===

test('looksLikeRetry / isErrorMessageLike / isNotFoundLike', () => {
  assert.equal(looksLikeRetry('El código no coincide. Intente de nuevo'), true)
  assert.equal(looksLikeRetry('<html>bienvenido</html>'), false)
  assert.equal(isErrorMessageLike('rechazado'), true)
  assert.equal(isErrorMessageLike('el código no es correcto'), true)
  assert.equal(isErrorMessageLike('GRUPO HIERROCA, C.A.'), false)
  assert.equal(isErrorMessageLike(''), false)
  assert.equal(isErrorMessageLike(null), false)
  assert.equal(isNotFoundLike('RIF no existe en el SENIAT'), true)
  assert.equal(isNotFoundLike('Contribuyente Ordinario'), false)
})

test('extractField y cleanName', () => {
  // Forma que soporta extractField: el valor (casi) pegado a la
  // etiqueta; para cadenas con </td><td> de por medio existen los
  // fallbacks (bolds, Actividad Económica) que cubre parseResult.
  const html = '<td>Razón Social: <b>ACME, C.A.</b></td>'
  assert.equal(extractField(html, /Raz[oó]n Social\s*[:.<\s]*/i, /([^<\n]{2,120})/), 'ACME, C.A.')
  assert.equal(cleanName('J123456789 EMPRESA, C.A.'), 'EMPRESA, C.A.', 'quita el prefijo de RIF')
  assert.equal(cleanName('código no coincide'), null, 'mensaje de error -> null')
})

// === parseResult (el unificado server ≡ worker) ===

test('parseResult: patrón del server (RIF en negrita)', () => {
  const html =
    '<html><b><font color="#000">J070080752&nbsp;SIDERURGICA ZULIANA, C.A. (SIDERURGICA ZULIANA)</font></b><br>' +
    'Retención del 75%<br>Condición: Contribuyente Ordinario del IVA</html>'
  const r = parseResult(html)
  assert.equal(r.name, 'SIDERURGICA ZULIANA, C.A. (SIDERURGICA ZULIANA)')
  assert.equal(r.pct, 75)
  assert.equal(typeof r.pct, 'number', 'pct es number (ambos lados ya respondían number)')
  assert.equal(r.condicion, 'Contribuyente Ordinario del IVA')
})

test('parseResult: patrones del worker (etiqueta y Actividad Económica)', () => {
  const conEtiqueta =
    '<html>Razón Social: <b>COMERCIAL DEL SUR, C.A.</b><br>Retención del 100%</html>'
  const r1 = parseResult(conEtiqueta)
  assert.equal(r1.name, 'COMERCIAL DEL SUR, C.A.')
  assert.equal(r1.pct, 100)

  const conActividad =
    '<html>\nCOMERCIAL VENTAS, C.A.\n</td></tr><tr><td>Actividad Económica:</td></tr></html>'
  const r2 = parseResult(conActividad)
  assert.equal(r2.name, 'COMERCIAL VENTAS, C.A.', 'fallback nameBeforeActivity')
})

test('parseResult: porcentajes con coma decimal', () => {
  const r = parseResult('La retención del 75,5% aplica al impuesto')
  assert.equal(r.pct, 75.5)
  assert.equal(typeof r.pct, 'number')
})

test('parseResult: ignora el contenido de <script>', () => {
  const html = '<script>var Razón Social = "NO DEBERIA APARECER";</script><b>ACME, C.A.</b>'
  const r = parseResult(html)
  assert.notEqual(r.name, 'NO DEBERIA APARECER')
})

test('parseResult: mensaje de error en el nombre -> null', () => {
  const r = parseResult('El código no coincide con la imagen')
  assert.equal(r.name, null)
})

test('parseResult: condición inválida -> null (validación del worker)', () => {
  const r = parseResult('Condición: cualquier cosa rara sin forma')
  assert.equal(r.condicion, null)
})

test('parseResult: sin datos devuelve todo null', () => {
  const r = parseResult('<html>página vacía</html>')
  assert.deepEqual({ name: r.name, pct: r.pct, condicion: r.condicion }, { name: null, pct: null, condicion: null })
})

test('parseResult: modo debug agrega rawHtml/rawLength', () => {
  const r = parseResult('<html>ACME</html>', true)
  assert.ok(r.rawHtml.includes('ACME'))
  assert.equal(r.rawLength, '<html>ACME</html>'.length)
  assert.equal(parseResult('<html>ACME</html>').rawHtml, undefined)
})

// === parseConsultaRif (JSON del nuevo /v1/consulta-rif) ===

// Respuesta real capturada contra el SENIAT con el RIF de la empresa.
const RESPUESTA_REAL = {
  rif: 'J500821484',
  name: 'GRUPO HIERROCA, C.A',
  expired: false,
  personalSignatures: null,
  economicActivity:
    'VENTA AL POR MAYOR DE MATERIALES DE CONSTRUCCION, ARTICULOS DE FERRETERIA Y EQUIPO Y MATERIALES DE FONTANERIA Y CALEFACCION',
  condition: 'CONTRIBUYENTE ESPECIAL',
  retentionNote: 'La condición de este contribuyente requiere la retención del 75 % del impuesto causado.'
}

test('parseConsultaRif: JSON real del SENIAT (GRUPO HIERROCA)', () => {
  const r = parseConsultaRif(RESPUESTA_REAL)
  assert.equal(r.nombreRazon, 'GRUPO HIERROCA, C.A')
  assert.equal(r.porcentajeContribucion, 75)
  assert.equal(typeof r.porcentajeContribucion, 'number', 'el porcentaje es number, como antes')
  assert.equal(r.condicion, 'CONTRIBUYENTE ESPECIAL')
  assert.match(r.actividadEconomica, /^VENTA AL POR MAYOR/)
  assert.equal(r.rif, 'J500821484')
  assert.equal(r.expirado, false)
})

test('parseConsultaRif: sin nota de retención el porcentaje queda null', () => {
  const r = parseConsultaRif({ name: 'ACME, C.A.', condition: 'CONTRIBUYENTE ORDINARIO' })
  assert.equal(r.porcentajeContribucion, null)
  assert.equal(r.nombreRazon, 'ACME, C.A.')
  assert.equal(r.expirado, false, 'expired ausente no es true')
})

test('parseConsultaRif: respuesta vacía o con mensaje de error no inventa nombre', () => {
  assert.equal(parseConsultaRif(null).nombreRazon, '')
  assert.equal(parseConsultaRif({}).nombreRazon, '')
  assert.equal(parseConsultaRif({ name: 'El código no coincide con la imagen' }).nombreRazon, '')
})
