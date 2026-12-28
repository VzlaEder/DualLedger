<template>
  <div class="libro-ambito">
    <ReportHeader
      :title="esVenta ? 'Libro de Ventas' : 'Libro de Compras'"
      :icon="esVenta ? '&#128176;' : '&#128722;'"
      :badge="esVenta ? 'Apartado · Ventas' : 'Apartado · Compras'"
      :accent="esVenta ? '#0f9d58' : '#1a56db'"
      :subtitle="esVenta
        ? 'Movimientos del apartado de ventas agrupados por cuenta del plan de cuentas: cada cuenta reúne sus líneas con subtotal.'
        : 'Movimientos del apartado de compras agrupados por cuenta del plan de cuentas: cada cuenta reúne sus líneas con subtotal.'"
    >
      <template #actions>
        <button
          v-if="puedeExportar"
          class="btn btn-outline"
          :disabled="!grupos.length"
          @click="exportarCSV"
        >
          Exportar CSV
        </button>
      </template>
    </ReportHeader>

    <div class="barra">
      <label>
        Desde
        <input v-model="filtros.desde" type="date" class="input" />
      </label>
      <label>
        Hasta
        <input v-model="filtros.hasta" type="date" class="input" />
      </label>
      <label class="buscar">
        Buscar
        <input
          v-model="filtros.busqueda"
          type="search"
          class="input"
          placeholder="Nº documento, tercero, concepto, cuenta…"
        />
      </label>
      <div class="spacer"></div>
      <button
        v-if="filtros.desde || filtros.hasta || filtros.busqueda"
        class="btn"
        @click="limpiarFiltros"
      >
        Limpiar
      </button>
    </div>

    <div class="totales">
      <div class="tot">
        <span class="tot-lbl">Cuentas</span>
        <span class="tot-val">{{ grupos.length }}</span>
      </div>
      <div class="tot">
        <span class="tot-lbl">Movimientos</span>
        <span class="tot-val">{{ totalLineas }}</span>
      </div>
      <div class="tot">
        <span class="tot-lbl">Debe</span>
        <span class="tot-val">{{ dinero(totalDebe) }}</span>
      </div>
      <div class="tot">
        <span class="tot-lbl">Haber</span>
        <span class="tot-val">{{ dinero(totalHaber) }}</span>
      </div>
      <div class="tot" :class="{ descuadrado: !cuadra }">
        <span class="tot-lbl">Diferencia</span>
        <span class="tot-val">{{ dinero(red(totalDebe - totalHaber)) }}</span>
      </div>
    </div>

    <p v-if="cargando" class="muted">Cargando movimientos…</p>
    <p v-else-if="!grupos.length" class="muted">
      No hay movimientos de {{ esVenta ? 'ventas' : 'compras' }} para los filtros
      seleccionados. Registra una factura con la pestaña {{ esVenta ? 'Venta' : 'Compra' }} activa.
    </p>

    <div v-else class="grupos">
      <section v-for="g in grupos" :key="g.cuenta" class="grupo">
        <header class="grupo-head">
          <div class="grupo-cuenta">
            <span class="cod">{{ g.cuenta }}</span>
            <span class="nombre">{{ nombreCuenta(g.cuenta) }}</span>
          </div>
          <div class="grupo-sumas">
            <span>Debe {{ dinero(g.debe) }}</span>
            <span>Haber {{ dinero(g.haber) }}</span>
            <span class="grupo-n">{{ g.lineas.length }} mov.</span>
          </div>
        </header>

        <table class="tabla">
          <thead>
            <tr>
              <th style="width: 105px">Fecha</th>
              <th style="width: 150px">Documento</th>
              <th style="width: 165px">Tercero</th>
              <th>Concepto</th>
              <th class="num" style="width: 100px">Debe</th>
              <th class="num" style="width: 100px">Haber</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in g.lineas" :key="g.cuenta + '-' + i">
              <td>{{ fechaCorta(l.fecha) }}</td>
              <td>
                <span class="chip" :class="esVenta ? 'chip-ventas' : 'chip-compras'">
                  {{ tipoLabel(l.tipo) }}
                </span>
                <span class="doc">{{ l.numeroDocumento }}</span>
              </td>
              <td>
                {{ l.tercero || '—' }}
                <span v-if="l.rif" class="rif">{{ l.rif }}</span>
              </td>
              <td class="concepto">{{ l.concepto }}</td>
              <td class="num">{{ dinero(l.debe) }}</td>
              <td class="num">{{ dinero(l.haber) }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <footer class="general">
        <span>Total {{ esVenta ? 'Libro de Ventas' : 'Libro de Compras' }}</span>
        <span class="general-sumas">
          <b>Debe {{ dinero(totalDebe) }}</b>
          <b>Haber {{ dinero(totalHaber) }}</b>
        </span>
      </footer>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import { canModulo } from '../utils/auth.js'
import { showToast } from '../utils/dialog.js'
import { libroPorCuenta } from '../services/contabilizar.js'
import { sincronizarAsientos } from '../services/asientos.js'
import { listarDocumentos } from '../services/compras.js'
import { getNominas, getNominaLineas, getCuentas, saveCuentas } from '../stores/maestrosDb.js'
import { getJson } from '../utils/api.js'
import { filtrarPorEmpresa } from '../services/aislamientoServidor.js'
import { empresaActiva } from '../utils/empresa.js'

function red(v, d = 2) {
  const n = Number(v)
  if (!isFinite(n)) return 0
  const f = Math.pow(10, d)
  return Math.round(n * f) / f
}

const TIPOS = {
  compras: 'Compra',
  venta: 'Venta',
  nota_credito: 'Nota Crédito',
  nota_debito: 'Nota Débito',
  factura_exportacion: 'Exportación',
  retencion_iva: 'Ret. IVA',
  retencion_islr: 'Ret. ISLR',
  igtf: 'IGTF',
  nomina: 'Nómina'
}

export default {
  name: 'LibroAmbitoView',
  components: { ReportHeader },
  props: {
    // 'compras' | 'ventas': lo decide la ruta (/compras/libro o /ventas/libro).
    ambito: { type: String, default: 'compras' }
  },
  data() {
    return {
      asientos: [],
      nombresCuentas: {},
      cargando: false,
      filtros: { desde: '', hasta: '', busqueda: '' }
    }
  },
  computed: {
    esVenta() {
      return this.ambito === 'ventas'
    },
    puedeExportar() {
      // La ruta vive en Contabilidad (/contabilidad/libro-*): el
      // permiso de exportación es el de ese módulo.
      return canModulo('contabilidad', 'exportar')
    },
    // La vista es una proyección pura desde los asientos (mismo origen
    // que el Libro Diario): filtra por rango y agrupa por cuenta.
    grupos() {
      const desde = this.filtros.desde
      const hasta = this.filtros.hasta
      const base = (this.asientos || []).filter((a) => {
        if (desde && String(a.fecha || '') < desde) return false
        if (hasta && String(a.fecha || '') > hasta) return false
        return true
      })
      const grupos = libroPorCuenta(base, this.ambito)
      const q = String(this.filtros.busqueda || '').trim().toLowerCase()
      if (!q) return grupos
      return grupos
        .map((g) => ({
          ...g,
          lineas: g.lineas.filter((l) =>
            [g.cuenta, this.nombreCuenta(g.cuenta), l.numeroDocumento, l.tercero, l.concepto]
              .some((v) => String(v || '').toLowerCase().includes(q))
          )
        }))
        .filter((g) => g.lineas.length)
        .map((g) => ({
          ...g,
          debe: red(g.lineas.reduce((s, l) => s + red(l.debe), 0)),
          haber: red(g.lineas.reduce((s, l) => s + red(l.haber), 0))
        }))
    },
    totalLineas() {
      return this.grupos.reduce((s, g) => s + g.lineas.length, 0)
    },
    totalDebe() {
      return red(this.grupos.reduce((s, g) => s + red(g.debe), 0))
    },
    totalHaber() {
      return red(this.grupos.reduce((s, g) => s + red(g.haber), 0))
    },
    cuadra() {
      return red(this.totalDebe - this.totalHaber) === 0
    }
  },
  mounted() {
    this.cargar()
  },
  methods: {
    red,
    nombreCuenta(codigo) {
      const c = this.nombresCuentas[codigo]
      return c ? c.nombre : ''
    },
    tipoLabel(t) {
      return TIPOS[t] || t
    },
    fechaCorta(iso) {
      return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) + '/' + String(iso).slice(0, 4) : (iso || '—')
    },
    dinero(v) {
      const n = Number(v)
      if (!isFinite(n)) return '0,00'
      return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    limpiarFiltros() {
      this.filtros = { desde: '', hasta: '', busqueda: '' }
    },
    // Trae el plan de cuentas de la empresa activa desde la API y lo
    // deja en local (IndexedDB). Sin conexión devuelve [] (el libro
    // muestra solo los códigos).
    async descargarDelServidor() {
      try {
        const empresaId = (empresaActiva() || {}).id || null
        const res = await getJson('/accounts')
        const crudos = (res && res.cuentas) || []
        const { filas } = filtrarPorEmpresa(crudos, empresaId)
        if (!filas.length) return []
        await saveCuentas(filas)
        return filas
      } catch {
        return []
      }
    },
    async cargar() {
      this.cargando = true
      try {
        const [docs, nominas, cuentas] = await Promise.all([
          listarDocumentos().catch(() => ({ documentos: [] })),
          getNominas().catch(() => []),
          getCuentas().catch(() => [])
        ])
        // Nombres del plan de cuentas para mostrar junto al código.
        // Base local vacía (navegador nuevo u otra empresa): bajar el
        // plan de la API (mismo criterio que PlanCuentasView).
        const plan = (cuentas && cuentas.length) ? cuentas : await this.descargarDelServidor()
        const mapa = {}
        for (const c of plan || []) mapa[c.codigo] = c
        this.nombresCuentas = mapa
        // Adjunta las líneas por empleado (mismo criterio que Contabilizar).
        const conLineas = await Promise.all(
          (nominas || []).map(async (n) => {
            try {
              return { ...n, lineas: await getNominaLineas(n.uid) }
            } catch {
              return n
            }
          })
        )
        // Regenera y persiste: el libro se alimenta de los asientos.
        const { asientos } = await sincronizarAsientos(docs.documentos || [], conLineas)
        this.asientos = asientos
      } catch (e) {
        showToast('No se pudo cargar el libro: ' + (e.message || e), { type: 'error' })
        this.asientos = []
      } finally {
        this.cargando = false
      }
    },
    exportarCSV() {
      const filas = [['Cuenta', 'Nombre de cuenta', 'Fecha', 'Tipo', 'Documento', 'Tercero', 'Concepto', 'Debe', 'Haber']]
      for (const g of this.grupos) {
        for (const l of g.lineas) {
          filas.push([
            g.cuenta,
            this.nombreCuenta(g.cuenta),
            l.fecha,
            this.tipoLabel(l.tipo),
            l.numeroDocumento,
            l.tercero || '',
            l.concepto,
            red(l.debe).toFixed(2),
            red(l.haber).toFixed(2)
          ])
        }
      }
      const csv = filas
        .map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
        .join('\r\n')
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${this.esVenta ? 'Libro_Ventas' : 'Libro_Compras'}_${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Libro exportado')
    }
  }
}
</script>

<style scoped>
.barra {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  flex-wrap: wrap;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 14px;
  margin-bottom: 14px;
}
.barra label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.75rem;
  color: var(--text-secondary);
  font-weight: 600;
}
.barra .buscar { flex: 1; min-width: 200px; }
.barra .spacer { flex: 1; }
.input {
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--background);
  color: var(--text);
  font-size: 0.86rem;
}

.totales {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}
.tot {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.tot-lbl {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
  font-weight: 700;
}
.tot-val { font-size: 1.05rem; font-weight: 700; }
.tot.descuadrado { border-color: var(--error); }
.tot.descuadrado .tot-val { color: var(--error); }

.grupo {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 14px;
  overflow: hidden;
}
.grupo-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
  background: rgba(26, 86, 219, 0.07);
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.grupo-cuenta { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.grupo-cuenta .cod {
  font-family: 'Cascadia Mono', Consolas, monospace;
  font-weight: 700;
  font-size: 0.9rem;
}
.grupo-cuenta .nombre { font-size: 0.86rem; color: var(--text-secondary); }
.grupo-sumas {
  display: flex;
  gap: 14px;
  font-size: 0.8rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}
.grupo-n {
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(var(--primary-rgb), 0.1);
  color: var(--primary);
  font-weight: 600;
}

.tabla { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
.tabla th {
  text-align: left;
  padding: 7px 10px;
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
  background: var(--background);
  border-bottom: 1px solid var(--border);
}
.tabla td { padding: 6px 10px; border-bottom: 1px solid var(--border); vertical-align: top; }
.tabla tr:last-child td { border-bottom: none; }
.num { text-align: right; font-variant-numeric: tabular-nums; }

.chip {
  display: inline-block;
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 10px;
  background: rgba(26, 86, 219, 0.12);
  color: var(--primary);
  white-space: nowrap;
}
.chip-compras { background: rgba(26, 86, 219, 0.12); color: var(--primary); }
.chip-ventas { background: rgba(15, 157, 88, 0.14); color: var(--success); }
.doc { display: block; font-size: 0.74rem; color: var(--text-secondary); word-break: break-all; }
.rif { display: block; font-size: 0.72rem; color: var(--text-secondary); }
.concepto { color: var(--text-secondary); }

.general {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 0.9rem;
  font-weight: 700;
  flex-wrap: wrap;
}
.general-sumas { display: flex; gap: 18px; font-variant-numeric: tabular-nums; }

.muted { color: var(--text-secondary); text-align: center; padding: 26px 10px; }

@media (max-width: 760px) {
  .totales { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tabla { font-size: 0.76rem; }
}
</style>
