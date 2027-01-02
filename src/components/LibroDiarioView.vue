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
          <option value="manual">Manual</option>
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
      <div class="acciones">
        <button v-if="puedeCrear" class="btn btn-primary" @click="abrirManual">
          + Asiento manual
        </button>
        <button v-if="puedeExportar" class="btn btn-outline" :disabled="!filas.length" @click="exportarCSV">
          Exportar CSV
        </button>
      </div>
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
      No hay asientos para los filtros seleccionados. Registra una factura, pulsa
      «Generar» en Contabilizar o carga un asiento manual.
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
                    <button
                      v-if="puedeEditar"
                      type="button"
                      class="btn btn-editar"
                      title="Editar este asiento"
                      @click="abrirEdicion(a)"
                    >
                      ✎ Editar
                    </button>
                    <span
                      v-if="a.modificado"
                      class="tag-editado"
                      :title="a.modificadoEn ? 'Editado el ' + fechaLarga(a.modificadoEn.slice(0, 10)) : 'Editado manualmente'"
                    >
                      Editado
                    </span>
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

    <!-- ===== Asiento manual (sin factura) ===== -->
    <div v-if="modalManual" class="modal-backdrop" @click.self="cerrarManual">
      <div class="modal modal-wide">
        <h3>{{ editandoUid ? 'Editar asiento' : 'Asiento manual' }}</h3>
        <p class="modal-hint">
          Para movimientos que no tienen factura (nómina, gasto suelto, ajuste).
          Al guardarlo entra al Libro Diario y a sus exportaciones.
        </p>

        <div class="campos">
          <div class="campo">
            <label>Fecha *</label>
            <input
              v-model="manual.fecha"
              type="date"
              class="input"
              :class="{ rojo: marcasManual && marcasManual.fecha }"
            />
          </div>
          <div class="campo campo-concepto">
            <label>Concepto *</label>
            <input
              v-model="manual.concepto"
              class="input"
              :class="{ rojo: marcasManual && marcasManual.concepto }"
              placeholder="Ej. Nómina de diciembre, gastos de oficina…"
            />
          </div>
        </div>

        <div class="lineas">
          <div class="lineas-head">
            <span>Cuenta contable</span>
            <span class="num">Debe</span>
            <span class="num">Haber</span>
            <span class="acc"></span>
          </div>
          <div
            v-for="(l, i) in manual.lineas"
            :key="i"
            class="linea-row"
            :class="{ roja: lineaConError(i) }"
          >
            <AccountSelector
              v-model="l.cuenta"
              :cuentas="cuentas"
              :solo-movimiento="true"
              placeholder="Buscar cuenta…"
            />
            <input
              v-model.number="l.debe"
              type="number"
              min="0"
              step="0.01"
              class="input num"
              placeholder="0,00"
            />
            <input
              v-model.number="l.haber"
              type="number"
              min="0"
              step="0.01"
              class="input num"
              placeholder="0,00"
            />
            <button
              type="button"
              class="btn-icon"
              :disabled="manual.lineas.length <= 2"
              title="Quitar línea"
              @click="quitarLinea(i)"
            >
              ×
            </button>
          </div>
        </div>

        <div class="lineas-pie">
          <button type="button" class="btn btn-outline" @click="agregarLinea">
            + Agregar línea
          </button>
          <div class="sumas">
            <span>Debe <strong>{{ dinero(totManualDebe) }}</strong></span>
            <span>Haber <strong>{{ dinero(totManualHaber) }}</strong></span>
            <span
              class="cuadre"
              :class="{ ok: cuadraManual, mal: !cuadraManual }"
            >
              {{ cuadraManual ? '✓ Cuadra' : '✗ Falta ' + dinero(Math.abs(totManualDebe - totManualHaber)) }}
            </span>
          </div>
        </div>

        <p v-if="errorManual" class="modal-error" role="alert">{{ errorManual }}</p>

        <div class="modal-actions">
          <button type="button" class="btn" @click="cerrarManual">Cancelar</button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="guardandoManual"
            @click="guardarManual"
          >
            {{ guardandoManual ? 'Guardando…' : 'Guardar asiento' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import AccountSelector from './AccountSelector.vue'
import { canModulo } from '../utils/auth.js'
import { showToast, showConfirm } from '../utils/dialog.js'
import {
  ambitoDeAsiento,
  validarAsientoManual,
  crearAsientoManual,
  editarAsiento
} from '../services/contabilizar.js'
import { sincronizarAsientos } from '../services/asientos.js'
import { refrescarJerarquia } from '../services/planCuentas.js'
import { listarDocumentos } from '../services/compras.js'
import { getNominas, getNominaLineas, getCuentas, getAsiento, guardarAsiento } from '../stores/maestrosDb.js'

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

// Los campos numéricos del formulario llegan como '' o texto: aquí
// se normalizan a 0 sin romper el cálculo de los totales.
function numv(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

// Línea vacía del formulario de asiento manual.
function nuevaLinea() {
  return { cuenta: '', debe: '', haber: '' }
}

export default {
  name: 'LibroDiarioView',
  components: { ReportHeader, AccountSelector },
  data() {
    return {
      asientos: [],
      cargando: false,
      filtros: { desde: '', hasta: '', ambito: '', busqueda: '' },
      // Asiento manual (sin factura)
      modalManual: false,
      guardandoManual: false,
      errorManual: '',
      // Tras el primer intento de guardar se pinta en rojo lo que falta
      // (sin párrafo de advertencias).
      intentoManual: false,
      // uid del asiento que se está editando ('' = alta nueva)
      editandoUid: '',
      cuentas: [],
      manual: { fecha: '', concepto: '', lineas: [nuevaLinea(), nuevaLinea()] }
    }
  },
  computed: {
    puedeExportar() {
      return canModulo('contabilidad', 'exportar')
    },
    puedeCrear() {
      return canModulo('contabilidad', 'crear')
    },
    puedeEditar() {
      return canModulo('contabilidad', 'editar')
    },
    totManualDebe() {
      return red(this.manual.lineas.reduce((s, l) => s + numv(l.debe), 0))
    },
    totManualHaber() {
      return red(this.manual.lineas.reduce((s, l) => s + numv(l.haber), 0))
    },
    cuadraManual() {
      return this.totManualDebe === this.totManualHaber && this.totManualDebe > 0
    },
    // Qué campo del formulario está mal en este momento. Solo se
    // evalúa después del primer intento de guardar: así el formulario
    // nuevo no nace todo en rojo y el rojo desaparece al corregir.
    marcasManual() {
      if (!this.intentoManual) return null
      return validarAsientoManual(this.manual).marcas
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
        nomina: 'Nómina',
        manual: 'Manual'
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
    // === Asiento manual (sin factura) ===
    abrirManual() {
      this.errorManual = ''
      this.intentoManual = false
      this.editandoUid = ''
      this.manual = {
        fecha: new Date().toISOString().slice(0, 10),
        concepto: '',
        lineas: [nuevaLinea(), nuevaLinea()]
      }
      this.modalManual = true
      if (!this.cuentas.length) {
        getCuentas()
          // refrescarJerarquia deriva `esMovimiento` (no viene guardado
          // en la BD): sin eso el selector no sabría qué cuentas son
          // de detalle y el filtro saldría vacío.
          .then((c) => { this.cuentas = refrescarJerarquia(c || []) })
          .catch(() => { this.cuentas = [] })
      }
    },
    /**
     * Abre el mismo modal en modo edición con las líneas del asiento.
     * Si ya está contabilizado pide confirmación antes de tocarlo.
     */
    async abrirEdicion(a) {
      if (a.estado === 'contabilizado') {
        const ok = await showConfirm(
          'Este asiento ya está contabilizado. ¿Quieres editarlo de todos modos?',
          { title: 'Editar asiento', confirmText: 'Sí, editar' }
        )
        if (!ok) return
      }
      this.abrirManual()
      this.editandoUid = a.uid
      this.manual = {
        fecha: a.fecha || '',
        concepto: a.descripcion || '',
        lineas: (a.lineas || []).map((l) => ({
          cuenta: l.cuenta || '',
          debe: l.debe || 0,
          haber: l.haber || 0
        }))
      }
    },
    agregarLinea() {
      this.manual.lineas.push(nuevaLinea())
    },
    quitarLinea(i) {
      if (this.manual.lineas.length > 2) this.manual.lineas.splice(i, 1)
    },
    cerrarManual() {
      this.modalManual = false
      this.errorManual = ''
      this.intentoManual = false
      this.editandoUid = ''
    },
    // Pinta la línea en rojo si le falta la cuenta o el importe.
    lineaConError(i) {
      if (!this.marcasManual) return false
      const m = this.marcasManual.lineas[i]
      return !!(m && (m.cuenta || m.importe))
    },
    // Correlativo visible del asiento: MAN-0001, MAN-0002…
    siguienteNumeroManual() {
      const n = this.asientos.filter((a) => a.origen === 'manual').length + 1
      return 'MAN-' + String(n).padStart(4, '0')
    },
    async guardarManual() {
      // En vez de listar advertencias, se marca en ROJO lo que falta
      // (fecha, concepto y la línea incompleta); el rojo se va solo
      // cuando el usuario lo corrige.
      this.intentoManual = true
      const v = validarAsientoManual(this.manual)
      if (!v.valido) return
      this.errorManual = ''
      let asiento
      try {
        if (this.editandoUid) {
          // Edición: parte del asiento guardado y conserva su
          // identidad (uid, documento, origen y estado).
          const original = await getAsiento(this.editandoUid)
          if (!original) throw new Error('Este asiento ya no existe en la base.')
          asiento = editarAsiento(original, this.manual)
        } else {
          asiento = crearAsientoManual({
            ...this.manual,
            numeroDocumento: this.siguienteNumeroManual()
          })
        }
      } catch (e) {
        this.errorManual = e.message || 'Revisa el formulario del asiento.'
        return
      }

      this.guardandoManual = true
      try {
        await guardarAsiento(asiento)
        showToast(
          this.editandoUid
            ? 'Asiento actualizado en el Libro Diario'
            : 'Asiento manual guardado en el Libro Diario'
        )
        this.modalManual = false
        this.editandoUid = ''
        await this.cargar()
      } catch (e) {
        this.errorManual = 'No se pudo guardar: ' + (e.message || e)
      } finally {
        this.guardandoManual = false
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
  gap: 8px;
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
.barra .input { min-width: 0; width: 100%; box-sizing: border-box; }
.barra input[type="date"] { width: 122px; }
.barra select.input { width: 106px; }
.barra .buscar { flex: 1 1 120px; min-width: 110px; }
/* Los dos botones van juntos: en una sola línea quedan junto al
   buscador; si la línea se parte, caen a la izquierda de la
   segunda fila (junto a los filtros, no al final). */
.acciones {
  display: flex;
  gap: 6px;
  align-items: flex-end;
  flex-shrink: 0;
}
.input {
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--background);
  color: var(--text);
  font-size: 0.86rem;
}

/* Estándar de botones de la app (mismo estilo que Artículos,
   Plan de Cuentas y el resto de módulos). */
.btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s, filter 0.15s;
}
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); border-color: var(--primary); }
.btn-outline { background: transparent; color: var(--text); }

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
/* Punto 14: columnas numéricas centradas (encabezado y celdas). El
   selector de encabezado va explícito porque `.tabla th` tiene más
   especificidad y dejaba «Debe/Haber» pegados a la izquierda. */
.num { text-align: center; font-variant-numeric: tabular-nums; }
.tabla th.num { text-align: center; }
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
.chip-manual { background: rgba(180, 83, 9, 0.14); color: #b45309; }
.doc { font-size: 0.74rem; color: var(--text-secondary); word-break: break-all; }
/* Botón de edición por asiento (punto 8) */
.btn-editar {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 0.68rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s;
}
.btn-editar:hover { border-color: var(--primary); color: var(--primary); }
/* Marca de asiento editado a mano */
.tag-editado {
  font-size: 0.62rem;
  font-weight: 700;
  color: #b45309;
  background: rgba(180, 83, 9, 0.12);
  border-radius: 999px;
  padding: 1px 7px;
  letter-spacing: 0.02em;
}
.cuenta { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 0.8rem; }
.doc-tercero { font-size: 0.8rem; }
.doc-tercero .rif {
  display: block;
  font-size: 0.72rem;
  color: var(--text-secondary);
}
.concepto { color: var(--text-secondary); }

.muted { color: var(--text-secondary); text-align: center; padding: 26px 10px; }

/* === Asiento manual (modal) === */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  overflow-y: auto;
  padding: 20px 0;
}
.modal {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
  width: min(860px, 96vw);
  max-height: 90vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.modal h3 { margin: 0; font-size: 1rem; }
.modal-hint { margin: 0; font-size: 0.8rem; color: var(--text-secondary); }
.modal-error {
  margin: 0;
  font-size: 0.82rem;
  color: var(--error);
  background: rgba(220, 38, 38, 0.08);
  border: 1px solid rgba(220, 38, 38, 0.3);
  border-radius: 8px;
  padding: 8px 10px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}

.campos { display: flex; gap: 12px; flex-wrap: wrap; }
.campo { display: flex; flex-direction: column; gap: 4px; font-size: 0.78rem; font-weight: 600; color: var(--text-secondary); }
.campo-concepto { flex: 1; min-width: 240px; }
.campo .input { color: var(--text); }

/* Campos en rojo: lo que falta corregir tras intentar guardar */
.input.rojo {
  border-color: var(--error);
  box-shadow: 0 0 0 2px rgba(220, 38, 38, 0.18);
}
.linea-row.roja {
  background: rgba(220, 38, 38, 0.07);
  outline: 2px solid rgba(220, 38, 38, 0.65);
  outline-offset: 2px;
  border-radius: 8px;
}
.linea-row.roja .input.num { border-color: var(--error); }
.linea-row.roja :deep(.acct-btn) { border-color: var(--error); }

.lineas { display: flex; flex-direction: column; gap: 6px; }
.lineas-head,
.linea-row {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 130px 130px 34px;
  gap: 8px;
  align-items: center;
}
.lineas-head {
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
  font-weight: 700;
}
.lineas-head .num { text-align: center; }
.linea-row .input.num { text-align: center; font-variant-numeric: tabular-nums; }
.btn-icon {
  width: 30px;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--background);
  color: var(--text-secondary);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
}
.btn-icon:hover:not(:disabled) { border-color: var(--error); color: var(--error); }
.btn-icon:disabled { opacity: 0.4; cursor: not-allowed; }

.lineas-pie { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.sumas { display: flex; gap: 16px; font-size: 0.82rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.sumas strong { color: var(--text); }
.sumas .cuadre.ok { color: var(--success); font-weight: 700; }
.sumas .cuadre.mal { color: var(--error); font-weight: 700; }

@media (max-width: 760px) {
  .totales { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tabla { font-size: 0.76rem; }
}
</style>
