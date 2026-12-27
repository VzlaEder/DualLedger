<template>
  <div class="libro-diario">
    <ReportHeader
      title="Libro Diario"
      subtitle="Vista derivada de los asientos contables: cada asiento aparece en su fecha de forma cronológica."
    />

    <div class="barra">
      <label>
        Desde
        <input v-model="filtros.desde" type="date" class="input" />
      </label>
      <label>
        Hasta
        <input v-model="filtros.hasta" type="date" class="input" />
      </label>
      <label>
        Apartado
        <select v-model="filtros.ambito" class="input">
          <option value="">Todos</option>
          <option value="compras">Compras</option>
          <option value="ventas">Ventas</option>
        </select>
      </label>
      <label class="buscar">
        Buscar
        <input
          v-model="filtros.busqueda"
          type="search"
          class="input"
          placeholder="Nº documento, tercero, cuenta…"
        />
      </label>
      <div class="spacer"></div>
      <button v-if="puedeExportar" class="btn btn-outline" :disabled="!filas.length" @click="exportarCSV">
        Exportar CSV
      </button>
    </div>

    <div class="totales">
      <div class="tot">
        <span class="tot-lbl">Asientos</span>
        <span class="tot-val">{{ filas.length }}</span>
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

    <p v-if="cargando" class="muted">Cargando asientos…</p>
    <p v-else-if="!dias.length" class="muted">
      No hay asientos para los filtros seleccionados. Registra una factura o pulsa
      «Generar» en Contabilizar.
    </p>

    <div v-else class="dias">
      <section v-for="dia in dias" :key="dia.fecha" class="dia">
        <header class="dia-head">
          <h3>{{ fechaLarga(dia.fecha) }}</h3>
          <div class="dia-sumas">
            <span>Debe {{ dinero(dia.debe) }}</span>
            <span>Haber {{ dinero(dia.haber) }}</span>
          </div>
        </header>

        <table class="tabla">
          <thead>
            <tr>
              <th style="width: 140px">Documento</th>
              <th style="width: 165px">Tercero</th>
              <th style="width: 105px">Cuenta</th>
              <th>Concepto</th>
              <th class="num" style="width: 100px">Debe</th>
              <th class="num" style="width: 100px">Haber</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="a in dia.asientos" :key="a.uid">
              <tr
                v-for="(l, i) in a.lineas"
                :key="a.uid + '-' + i"
                class="linea"
                :class="{ nuevo: i === 0 }"
              >
                <template v-if="i === 0">
                  <td :rowspan="a.lineas.length" class="tipo">
                    <span class="chip" :class="'chip-' + ambitoDe(a)">{{ tipoLabel(a.tipo) }}</span>
                    <span class="doc">{{ a.numeroDocumento }}</span>
                  </td>
                  <td :rowspan="a.lineas.length" class="doc-tercero">
                    {{ a.proveedor || '—' }}
                    <span v-if="a.rif" class="rif">{{ a.rif }}</span>
                  </td>
                </template>
                <td class="cuenta">{{ l.cuenta }}</td>
                <td class="concepto">{{ l.concepto }}</td>
                <td class="num">{{ dinero(l.debe) }}</td>
                <td class="num">{{ dinero(l.haber) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import { canModulo } from '../utils/auth.js'
import { showToast } from '../utils/dialog.js'
import { ambitoDeAsiento } from '../services/contabilizar.js'
import { sincronizarAsientos } from '../services/asientos.js'
import { listarDocumentos } from '../services/compras.js'
import { getNominas, getNominaLineas } from '../stores/maestrosDb.js'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
]
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function red(v, d = 2) {
  const n = Number(v)
  if (!isFinite(n)) return 0
  const f = Math.pow(10, d)
  return Math.round(n * f) / f
}

export default {
  name: 'LibroDiarioView',
  components: { ReportHeader },
  data() {
    return {
      asientos: [],
      cargando: false,
      filtros: { desde: '', hasta: '', ambito: '', busqueda: '' }
    }
  },
  computed: {
    puedeExportar() {
      return canModulo('contabilidad', 'exportar')
    },
    // El diario es una proyección pura: se calcula desde los asientos
    // (services/contabilizar.js → libroDiario) sin estado propio.
    filas() {
      const q = String(this.filtros.busqueda || '').trim().toLowerCase()
      const rango = {}
      if (this.filtros.desde) rango.desde = this.filtros.desde
      if (this.filtros.hasta) rango.hasta = this.filtros.hasta
      if (this.filtros.ambito) rango.ambito = this.filtros.ambito

      const base = this.filtroRango(rango)
      if (!q) return base
      return base.filter((a) =>
        [a.numeroDocumento, a.descripcion, a.proveedor, ...(a.lineas || []).map((l) => l.cuenta + ' ' + l.concepto)]
          .some((v) => String(v || '').toLowerCase().includes(q))
      )
    },
    dias() {
      const porFecha = new Map()
      for (const a of this.filas) {
        const dia = String(a.fecha || 'S/F')
        if (!porFecha.has(dia)) porFecha.set(dia, [])
        porFecha.get(dia).push(a)
      }
      let acumDebe = 0
      let acumHaber = 0
      return [...porFecha.entries()]
        .sort(([x], [y]) => String(x).localeCompare(String(y)))
        .map(([fecha, lista]) => {
          const debe = red(lista.reduce((s, a) => s + red(a.totalDebe), 0))
          const haber = red(lista.reduce((s, a) => s + red(a.totalHaber), 0))
          acumDebe = red(acumDebe + debe)
          acumHaber = red(acumHaber + haber)
          return { fecha, asientos: lista, debe, haber, acumDebe, acumHaber }
        })
    },
    totalDebe() {
      return red(this.filas.reduce((s, a) => s + red(a.totalDebe), 0))
    },
    totalHaber() {
      return red(this.filas.reduce((s, a) => s + red(a.totalHaber), 0))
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
    ambitoDe(a) {
      return ambitoDeAsiento(a)
    },
    filtroRango(rango) {
      const { desde, hasta, ambito } = rango
      return this.asientos.filter((a) => {
        if (ambito && ambitoDeAsiento(a) !== ambito) return false
        if (desde && String(a.fecha || '') < desde) return false
        if (hasta && String(a.fecha || '') > hasta) return false
        return true
      })
    },
    dinero(v) {
      const n = Number(v)
      if (!isFinite(n)) return '0,00'
      return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    fechaLarga(iso) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || 'Sin fecha'
      const [y, m, d] = iso.split('-').map(Number)
      const f = new Date(y, m - 1, d)
      return `${DIAS[f.getDay()]} ${d} de ${MESES[m - 1]} de ${y}`
    },
    tipoLabel(t) {
      const map = {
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
      return map[t] || t
    },
    async cargar() {
      this.cargando = true
      try {
        const [docs, nominas] = await Promise.all([
          listarDocumentos().catch(() => ({ documentos: [] })),
          getNominas().catch(() => [])
        ])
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
        // Regenera y persiste: el diario se alimenta de los asientos.
        const { asientos } = await sincronizarAsientos(docs.documentos || [], conLineas)
        this.asientos = asientos
      } catch (e) {
        showToast('No se pudo cargar el libro diario: ' + (e.message || e), { type: 'error' })
        this.asientos = []
      } finally {
        this.cargando = false
      }
    },
    exportarCSV() {
      const filas = [
        ['Fecha', 'Tipo', 'Documento', 'Cuenta', 'Concepto', 'Debe', 'Haber', 'Estado']
      ]
      for (const a of this.filas) {
        for (const l of a.lineas || []) {
          filas.push([
            a.fecha,
            this.tipoLabel(a.tipo),
            a.numeroDocumento,
            l.cuenta,
            l.concepto,
            red(l.debe).toFixed(2),
            red(l.haber).toFixed(2),
            a.estado || ''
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
      a.download = `Libro_Diario_${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Libro Diario exportado')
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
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

.dia {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 14px;
  overflow: hidden;
}
.dia-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
  background: rgba(26, 86, 219, 0.07);
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.dia-head h3 {
  margin: 0;
  font-size: 0.92rem;
  text-transform: capitalize;
  color: var(--text);
}
.dia-sumas {
  display: flex;
  gap: 16px;
  font-size: 0.8rem;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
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
.linea.nuevo td { border-top: 2px solid var(--border); }
.linea.nuevo td:first-child { border-top-color: var(--primary); }

.tipo { display: flex; flex-direction: column; gap: 3px; align-items: flex-start; }
.chip {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 10px;
  background: rgba(26, 86, 219, 0.12);
  color: var(--primary);
  white-space: nowrap;
}
.chip-ventas { background: rgba(15, 157, 88, 0.14); color: var(--success); }
.doc { font-size: 0.74rem; color: var(--text-secondary); word-break: break-all; }
.cuenta { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 0.8rem; }
.doc-tercero { font-size: 0.8rem; }
.doc-tercero .rif {
  display: block;
  font-size: 0.72rem;
  color: var(--text-secondary);
}
.concepto { color: var(--text-secondary); }

.muted { color: var(--text-secondary); text-align: center; padding: 26px 10px; }

@media (max-width: 760px) {
  .totales { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tabla { font-size: 0.76rem; }
}
</style>
