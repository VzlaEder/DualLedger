#!/usr/bin/env node
/**
 * Genera `src/data/planCuentasSemilla.js` desde el `.xls` del cliente.
 *
 *   node scripts/generar-semilla-plan.mjs
 *
 * Por qué existe: el `.xls` está en `.gitignore` (`pdf/clientes/…`), así
 * que sin una semilla embebida la app no tendría plan de cuentas en CI ni
 * en una instalación limpia.
 *
 * Reproducible: misma entrada → mismo archivo byte a byte (sin marcas de
 * tiempo; solo el hash SHA-256 de la fuente como huella).
 *
 * Aplica las correcciones aprobadas de §7 de DISENO-PLAN-CUENTAS.md:
 *   · Tier 1 — 37 correcciones de texto (erratas + tildes)
 *   · Tier 2 — las 9 reubicaciones estructurales aprobadas el 2026-12-12
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { corregirPlan, parsePlanDeCuentasBuf } from '../src/services/importAccounts.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const raiz = resolve(__dirname, '..')

// El `.xls` puede estar en la raíz del front o en la carpeta del cliente.
const CANDIDATOS = [
  join(raiz, 'Plan de Cuentas contables.xls'),
  join(raiz, '..', 'pdf', 'clientes', 'Plan de Cuentas contables.xls'),
  join(raiz, '..', 'Plan de Cuentas contables.xls')
]

const fuente = CANDIDATOS.find((p) => existsSync(p))
if (!fuente) {
  console.error('[semilla] No se encontró "Plan de Cuentas contables.xls".')
  console.error('         Busqué en:')
  for (const p of CANDIDATOS) console.error('           ·', p)
  process.exit(1)
}

const crudo = readFileSync(fuente)
const hash = createHash('sha256').update(crudo).digest('hex')

const parseado = parsePlanDeCuentasBuf(crudo)
const { cuentas, resumen, cambios } = corregirPlan(parseado.cuentas)

// --- Validaciones duras: si el `.xls` cambia, el script falla -------------
const fallas = []
const esperado = { total: 185, grupos: 7, hojas: 132, activas: 184 }
for (const [k, v] of Object.entries(esperado)) {
  if (resumen[k] !== v) fallas.push(`${k}: esperaba ${v}, salió ${resumen[k]}`)
}
const porNivelEsperado = { 1: 7, 2: 11, 3: 12, 4: 23, 5: 132 }
if (JSON.stringify(resumen.porNivel) !== JSON.stringify(porNivelEsperado)) {
  fallas.push(`porNivel: esperaba ${JSON.stringify(porNivelEsperado)}, salió ${JSON.stringify(resumen.porNivel)}`)
}
if (cambios.tier2.movidas.length !== 16) fallas.push(`movidas: esperaba 16, salió ${cambios.tier2.movidas.length}`)
if (cambios.tier2.nuevas.length !== 6) fallas.push(`nuevas: esperaba 6, salió ${cambios.tier2.nuevas.length}`)
if (cambios.tier1.length !== 37) fallas.push(`tier1: esperaba 37, salió ${cambios.tier1.length}`)

const texto = JSON.stringify(cuentas)
// `¢` es el codepage roto; el resto son erratas/tildes. No se comprueba
// "Representaci" ni "Instalacion" como subcadena: son prefijos de las
// formas CORREGIDAS (Representación, Instalación).
for (const prohibido of ['¢', 'Utencilios', 'Adionales', 'Indennizaciones']) {
  if (texto.includes(prohibido)) fallas.push(`sigue apareciendo "${prohibido}"`)
}
// "GRESOS" solo como palabra SUELTA: "EGRESOS"/"INGRESOS" lo contienen
// como subcadena y son correctos.
const conGresos = cuentas.filter((c) => String(c.nombre).split(/\s+/).includes('GRESOS'))
if (conGresos.length) {
  fallas.push(`errata GRESOS en: ${conGresos.slice(0, 5).map((c) => c.codigo).join(', ')}`)
}
const sinTilde = cuentas.filter((c) =>
  /\b(Instalacion|Importacion|Articulos|Vehiculo|Vehiculos|Depreciacion|Economica|Publicos|Credito|Debito|Administracion|Logistica|Tecnica|Nacionalizacion|Basicas|Dias)\b/.test(c.nombre)
)
if (sinTilde.length) {
  fallas.push(`tildes faltantes en: ${sinTilde.slice(0, 5).map((c) => c.codigo).join(', ')}`)
}

if (fallas.length) {
  console.error('[semilla] El plan corregido no cumple las expectativas:')
  for (const f of fallas) console.error('   ·', f)
  process.exit(1)
}

// --- Escritura ------------------------------------------------------------
const ordenCampo = [
  'codigo', 'nombre', 'nivel', 'codigoPadre', 'grupo', 'grupoNombre',
  'esMovimiento', 'orden', 'naturaleza', 'activa',
  'saldoInicial', 'debe', 'haber', 'saldoFinal'
]

const lineas = cuentas.map((c) => {
  const partes = ordenCampo.map((k) => {
    const v = c[k]
    if (typeof v === 'string') return `${k}: ${JSON.stringify(v)}`
    if (typeof v === 'boolean') return `${k}: ${v}`
    return `${k}: ${v}`
  })
  return `  { ${partes.join(', ')} },`
})

const salida = `// ⚠️ ARCHIVO GENERADO — no editar a mano.
//
// Fuente    : ${fuente.replace(/\\/g, '/').replace(/^.*?(pdf\/clientes\/)/, '$1')}
// Hash      : sha256:${hash}
// Generador : scripts/generar-semilla-plan.mjs  →  node scripts/generar-semilla-plan.mjs
// Correcciones aplicadas (§7 de DISENO-PLAN-CUENTAS.md):
//   · Tier 1 — ${cambios.tier1.length} correcciones de texto (erratas y tildes faltantes)
//   · Tier 2 — ${cambios.tier2.movidas.length} cuentas reubicadas, ${cambios.tier2.nuevas.length} cabeceras nuevas,
//              ${cambios.tier2.contraActivo.length} depreciaciones marcadas como contra-activo (C),
//              ${cambios.tier2.inactivas.length} cuenta desactivada (duplicidad patrimonial)
//
// El \`.xls\` original está en .gitignore: sin este archivo la app no
// tendría plan de cuentas en CI ni en una instalación limpia.

export const PLAN_CUENTAS_HASH = '${hash}'

export const PLAN_CUENTAS_RESUMEN = ${JSON.stringify(resumen, null, 2).replace(/\n/g, '\n  ')}

export const PLAN_CUENTAS_SEMILLA = [
${lineas.join('\n')}
]
`

const destino = join(raiz, 'src', 'data', 'planCuentasSemilla.js')
mkdirSync(dirname(destino), { recursive: true })
writeFileSync(destino, salida, 'utf8')

console.log('[semilla] OK')
console.log('   fuente   :', fuente)
console.log('   destino  :', destino)
console.log('   hash     :', hash.slice(0, 16) + '…')
console.log('   cuentas  :', resumen.total, '| activas:', resumen.activas, '| hojas:', resumen.hojas)
console.log('   porNivel :', JSON.stringify(resumen.porNivel))
console.log('   tier1    :', cambios.tier1.length, 'correcciones de texto')
console.log('   tier2    :', cambios.tier2.movidas.length, 'movidas ·', cambios.tier2.nuevas.length, 'nuevas ·', cambios.tier2.contraActivo.length, 'contra-activo ·', cambios.tier2.inactivas.length, 'inactiva')
