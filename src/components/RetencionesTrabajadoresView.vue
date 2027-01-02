<template>
  <div class="rt-view">
    <ReportHeader
      title="Retenciones (Trabajadores)"
      icon="&#128101;"
      badge="Módulo nuevo · ISLR a personas"
      accent="#7c3aed"
      subtitle="Pagos a trabajadores, profesionales y arrendadores con retención de ISLR. Usa el catálogo de 7 códigos SENIAT, genera el comprobante oficial e imprime o exporta en TXT/CSV. No duplica la nómina (que calcula el ISLR del trabajador en su período) ni el Libro de Compras: aquí se registran los pagos avulsos."
    >
      <template #actions>
        <button class="btn" :disabled="cargando" @click="cargar">Recargar</button>
        <button v-if="puedeExportar" class="btn" :disabled="!filtradas.length" @click="exportarTxt">Exportar TXT</button>
        <button v-if="puedeExportar" class="btn" :disabled="!filtradas.length" @click="exportarCsv">Exportar CSV</button>
        <button class="btn btn-primary" @click="abrirNuevo">+ Nueva retención</button>
      </template>
    </ReportHeader>

    <div class="card filtros">
      <div class="filtros-grid">
        <div class="field">
          <label>Desde (fecha de pago)</label>
          <input v-model="filtros.desde" class="input" type="date" />
        </div>
        <div class="field">
          <label>Hasta (fecha de pago)</label>
          <input v-model="filtros.hasta" class="input" type="date" />
        </div>
        <div class="field">
          <label>Concepto (SENIAT)</label>
          <select v-model="filtros.concepto" class="input">
            <option value="">Todos los conceptos</option>
            <option v-for="c in conceptos" :key="c.codigo" :value="c.codigoSeniat || c.codigo">
              {{ c.codigoSeniat || c.codigo }} — {{ c.nombre }}
            </option>
          </select>
        </div>
        <div class="field field-wide">
          <label>Buscar</label>
          <input
            v-model="filtros.busqueda"
            class="input"
            type="search"
            placeholder="Beneficiario, cédula/RIF, comprobante o concepto…"
          />
        </div>
      </div>
      <div class="atajos">
        <span class="atajos-label">Atajos:</span>
        <button class="btn btn-small" @click="aplicarMes">Este mes</button>
        <button class="btn btn-small" @click="limpiarFiltros">Limpiar filtros</button>
        <span class="resultado">{{ filtradas.length }} de {{ lista.length }} retenciones</span>
      </div>
    </div>

    <div v-if="cargando" class="card empty-state">Cargando retenciones…</div>

    <template v-else>
      <SummaryCards :metrics="metricas" accent="#7c3aed" />

      <div class="card">
        <div v-if="!filtradas.length" class="empty-state">
          <p v-if="lista.length">No hay retenciones que coincidan con los filtros.</p>
          <p v-else>
            Todavía no hay retenciones registradas. Pulsa
            <strong>«+ Nueva retención»</strong> para registrar un pago con
            retención de ISLR a un trabajador o profesional.
          </p>
        </div>

        <div v-else class="table-scroll">
          <table class="rt-table">
            <thead>
              <tr>
                <th>Fecha pago</th>
                <th>Comprobante</th>
                <th>Beneficiario</th>
                <th>Documento</th>
                <th>Concepto</th>
                <th class="num">Base imponible</th>
                <th class="num">%</th>
                <th class="num">Retenido</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in filtradas" :key="r.uid">
                <td class="mono">{{ fechaMostrar(r.fechaPago) }}</td>
                <td class="mono fuerte">{{ r.comprobante }}</td>
                <td>{{ r.beneficiario }}</td>
                <td class="mono">{{ r.documento }}</td>
                <td>
                  <span class="tag-concepto">{{ r.codigoSeniat }}</span>
                  {{ r.conceptoNombre }}
                </td>
                <td class="num">{{ dinero(r.base) }}</td>
                <td class="num">{{ porcentaje(r.porcentaje) }}</td>
                <td class="num fuerte">{{ dinero(r.monto) }}</td>
                <td class="acc">
                  <button class="btn btn-small" @click="editar(r)">Editar</button>
                  <button class="btn btn-small" @click="imprimir(r)">Imprimir</button>
                  <button class="btn btn-small" @click="descargarPdf(r)">PDF</button>
                  <button class="btn btn-small btn-danger" @click="eliminar(r)">Eliminar</button>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5">Totales del filtro ({{ filtradas.length }} retenciones)</td>
                <td class="num">{{ dinero(resumen.base) }}</td>
                <td></td>
                <td class="num fuerte">{{ dinero(resumen.retenido) }}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <p class="nota">
        La retención se calcula <b>base × % − (sustraendo × UT)</b>, con la Unidad
        Tributaria configurada en Parámetros. Los pagos de nómina ya generan su
        propia retención (concepto ISLR_EMPL) y las facturas de compra su ISLR en
        Compras → Retenciones: este módulo solo registra pagos avulsos, para no
        duplicar montos. El comprobante se imprime con el layout oficial del
        SENIAT.
      </p>
    </template>

    <!-- ====== Modal: nueva / editar retención ====== -->
    <div v-if="modal.visible" class="modal-backdrop" @click.self="cerrarModal">
      <div class="modal">
        <h3>{{ modal.esNuevo ? 'Nueva retención de ISLR' : 'Editar retención' }}</h3>

        <div class="form-grid">
          <div class="field">
            <label>Fecha de pago *</label>
            <input v-model="form.fechaPago" class="input" type="date" />
          </div>
          <div class="field">
            <label>Comprobante N° *</label>
            <input v-model.trim="form.comprobante" class="input mono" placeholder="00000001" />
          </div>
          <div class="field">
            <label>Beneficiario *</label>
            <input v-model.trim="form.beneficiario" class="input" placeholder="Nombre y apellido o razón social" />
          </div>
          <div class="field">
            <label>Cédula / RIF *</label>
            <input
              v-model.trim="form.documento"
              class="input mono"
              :class="{ 'input-error': form.documento && !docCheck.valido }"
              placeholder="V-20111222-5"
              @input="form.documento = form.documento.toUpperCase()"
            />
            <small v-if="form.documento && !docCheck.valido" class="err">{{ docCheck.error }}</small>
          </div>
          <div class="field field-wide">
            <label>Concepto SENIAT *</label>
            <select v-model="form.concepto" class="input" @change="aplicarConcepto">
              <option value="">Seleccione…</option>
              <option v-for="c in conceptosActivos" :key="c.codigo" :value="c.codigo">
                {{ c.codigoSeniat || c.codigo }} — {{ c.nombre }} ({{ porcentaje(c.porcentaje) }}%)
              </option>
            </select>
          </div>
          <div class="field">
            <label>Base imponible (Bs) *</label>
            <input v-model.number="form.base" class="input num" type="number" min="0" step="0.01" placeholder="0,00" />
          </div>
          <div class="field">
            <label>Porcentaje (%)</label>
            <input v-model.number="form.porcentaje" class="input num" type="number" min="0" max="100" step="0.01" />
          </div>
          <div class="field">
            <label>Sustraendo (UT)</label>
            <input v-model.number="form.sustraendoUt" class="input num" type="number" min="0" step="0.01" />
          </div>
          <div class="field">
            <label>Unidad Tributaria</label>
            <input class="input num" :value="utMostrada" readonly />
          </div>
          <div class="field field-wide">
            <label>Notas</label>
            <textarea v-model.trim="form.notas" class="input" rows="2" placeholder="Opcional: referencia del pago, cargo, etc."></textarea>
          </div>
        </div>

        <div class="calc-box" :class="{ 'calc-aviso': calculo.aviso }">
          <span>Monto retenido</span>
          <strong>Bs {{ dinero(calculo.monto) }}</strong>
          <small v-if="calculo.aviso">{{ calculo.aviso }}</small>
          <small v-else>
            {{ porcentaje(calculo.porcentaje) }}% sobre Bs {{ dinero(form.base || 0) }}
            <template v-if="calculo.sustraendo > 0"> − sustraendo Bs {{ dinero(calculo.sustraendo) }}</template>
          </small>
        </div>

        <div class="modal-actions">
          <button class="btn" @click="cerrarModal">Cancelar</button>
          <button class="btn btn-primary" :disabled="!calculo.monto && !form.base" @click="guardar">
            {{ modal.esNuevo ? 'Registrar' : 'Guardar cambios' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import SummaryCards from './SummaryCards.vue'
import {
  calcularRetencion,
  crearRetencion,
  csvRetencionesTrabajadores,
  datosComprobante,
  exportarRetencionesTrabajadoresTXT,
  filtrarRetenciones,
  resumenRetenciones,
  validarDocumentoPersona
} from '../services/retencionesTrabajadores.js'
import { cargarConceptos } from '../services/conceptosIslr.js'
import { cargarParametros } from '../services/parametros.js'
import { empresaActiva } from '../utils/empresa.js'
import { canModulo } from '../utils/auth.js'
import { showToast, showConfirm } from '../utils/dialog.js'
import { dinero, fechaMostrar, descargarCsv, porcentaje } from '../utils/reporte.js'
import { descargarTxt } from '../utils/seniatTxt.js'
import { htmlComprobanteIslr, descargarHtmlComoPdf } from '../utils/comprobanteRetencion.js'
import {
  getRetencionesTrabajadores,
  saveRetencionTrabajador,
  borrarRetencionTrabajador
} from '../stores/maestrosDb.js'

function filtrosVacios() {
  return { desde: '', hasta: '', concepto: '', busqueda: '' }
}

function formVacio() {
  const hoy = new Date().toISOString().slice(0, 10)
  return {
    uid: '',
    fechaPago: hoy,
    comprobante: '',
    beneficiario: '',
    documento: '',
    concepto: '',
    base: 0,
    porcentaje: 0,
    sustraendoUt: 0,
    notas: ''
  }
}

export default {
  name: 'RetencionesTrabajadoresView',
  components: { ReportHeader, SummaryCards },
  data() {
    return {
      lista: [],
      conceptos: [],
      parametros: { empresa: {}, unidadTributaria: 0 },
      cargando: false,
      filtros: filtrosVacios(),
      modal: { visible: false, esNuevo: true },
      form: formVacio()
    }
  },
  computed: {
    puedeExportar() {
      return canModulo('compras', 'exportar')
    },
    empresa() {
      return (this.parametros && this.parametros.empresa) || {}
    },
    conceptosActivos() {
      return (this.conceptos || []).filter((c) => c.activo !== false)
    },
    filtradas() {
      return filtrarRetenciones(this.lista, this.filtros)
    },
    resumen() {
      return resumenRetenciones(this.filtradas)
    },
    metricas() {
      const r = this.resumen
      return [
        { label: 'Retenciones registradas', value: r.registros },
        { label: 'Base imponible', value: `Bs ${this.dinero(r.base)}` },
        { label: 'Total retenido', value: `Bs ${this.dinero(r.retenido)}` }
      ]
    },
    calculo() {
      return calcularRetencion(this.form, {
        conceptos: this.conceptos,
        unidadTributaria: this.parametros.unidadTributaria
      })
    },
    docCheck() {
      return validarDocumentoPersona(this.form.documento)
    },
    utMostrada() {
      const ut = Number(this.parametros.unidadTributaria) || 0
      return ut > 0 ? this.dinero(ut) : 'Sin definir'
    }
  },
  mounted() {
    this.cargar()
  },
  methods: {
    dinero,
    porcentaje,
    fechaMostrar,
    async cargar() {
      this.cargando = true
      try {
        const [lista, conceptos, parametros] = await Promise.allSettled([
          getRetencionesTrabajadores(),
          cargarConceptos(),
          cargarParametros()
        ])
        this.lista = lista.status === 'fulfilled' ? (lista.value || []) : []
        this.conceptos = conceptos.status === 'fulfilled' ? (conceptos.value || []) : []
        if (parametros.status === 'fulfilled' && parametros.value) {
          this.parametros = parametros.value
        }
      } finally {
        this.cargando = false
      }
    },
    abrirNuevo() {
      this.form = formVacio()
      this.modal = { visible: true, esNuevo: true }
    },
    cerrarModal() {
      this.modal = { visible: false, esNuevo: true }
    },
    aplicarConcepto() {
      const c = (this.conceptos || []).find(
        (x) => x.codigo === this.form.concepto || x.codigoSeniat === this.form.concepto
      )
      if (c) {
        this.form.porcentaje = Number(c.porcentaje) || 0
        this.form.sustraendoUt = Number(c.sustraendoUt) || 0
      }
    },
    async guardar() {
      const creado = crearRetencion({ ...this.form, uid: this.form.uid }, {
        conceptos: this.conceptos,
        unidadTributaria: this.parametros.unidadTributaria
      })
      if (!creado.ok) {
        showToast(creado.errores[0], { type: 'warning' })
        return
      }
      // Editar: conservar el uid original.
      const registro = { ...creado.retencion, uid: this.form.uid || creado.retencion.uid }
      try {
        await saveRetencionTrabajador(registro)
        const i = this.lista.findIndex((x) => x.uid === registro.uid)
        if (i >= 0) this.lista.splice(i, 1, registro)
        else this.lista.push(registro)
        showToast(
          this.modal.esNuevo
            ? `Retención registrada: Bs ${this.dinero(registro.monto)}`
            : 'Retención actualizada',
          { type: 'success' }
        )
        this.cerrarModal()
      } catch (e) {
        showToast((e && e.message) || 'No se pudo guardar la retención', { type: 'error' })
      }
    },
    async eliminar(r) {
      const ok = await showConfirm(
        `¿Eliminar la retención ${r.comprobante} de ${r.beneficiario}?`,
        { title: 'Eliminar retención', confirmText: 'Eliminar', danger: true }
      )
      if (!ok) return
      try {
        await borrarRetencionTrabajador(r.uid)
        this.lista = this.lista.filter((x) => x.uid !== r.uid)
        showToast('Retención eliminada')
      } catch (e) {
        showToast((e && e.message) || 'No se pudo eliminar la retención', { type: 'error' })
      }
    },
    editar(r) {
      this.form = {
        uid: r.uid,
        fechaPago: r.fechaPago,
        comprobante: r.comprobante,
        beneficiario: r.beneficiario,
        documento: r.documento,
        concepto: r.concepto,
        base: Number(r.base) || 0,
        porcentaje: Number(r.porcentaje) || 0,
        sustraendoUt: Number(r.sustraendoUt) || 0,
        notas: r.notas || ''
      }
      this.modal = { visible: true, esNuevo: false }
    },
    contextoComprobante() {
      const activa = empresaActiva() || {}
      const emp = this.empresa || {}
      return {
        empresa: {
          razonSocial: emp.razonSocial || activa.nombre || '',
          rif: emp.rif || activa.rif || '',
          direccion: emp.direccion || '',
          logo: activa.logo,
          firma: activa.firma,
          sello: activa.sello
        },
        proveedor: {}
      }
    },
    imprimir(r) {
      const w = window.open('', '_blank')
      if (!w) {
        showToast('El navegador bloqueó la ventana de impresión.', { type: 'warning' })
        return
      }
      w.document.write(htmlComprobanteIslr(datosComprobante(r), this.contextoComprobante()))
      w.document.close()
      w.focus()
      setTimeout(() => w.print(), 300)
    },
    async descargarPdf(r) {
      const datos = datosComprobante(r)
      const nombre = 'comprobante-islr-' + (datos.numeroComprobante || 'sin-numero') + '.pdf'
      try {
        await descargarHtmlComoPdf(htmlComprobanteIslr(datos, this.contextoComprobante()), nombre)
        showToast('PDF generado: ' + nombre)
      } catch {
        showToast('No se pudo generar el PDF directo; se abre la vista de impresion.', { type: 'warning' })
        this.imprimir(r)
      }
    },
    exportarTxt() {
      if (!this.filtradas.length) {
        showToast('No hay retenciones para exportar con los filtros actuales.', { type: 'warning' })
        return
      }
      const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      descargarTxt(
        `RetencionesTrabajadores_${fecha}.txt`,
        exportarRetencionesTrabajadoresTXT(this.filtradas)
      )
      showToast('TXT de retenciones a trabajadores generado.', { type: 'success' })
    },
    exportarCsv() {
      if (!this.filtradas.length) {
        showToast('No hay retenciones para exportar con los filtros actuales.', { type: 'warning' })
        return
      }
      const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, '')
      descargarCsv(
        `RetencionesTrabajadores_${fecha}.csv`,
        csvRetencionesTrabajadores(this.filtradas),
        'CSV de retenciones a trabajadores exportado a Excel.'
      )
    },
    aplicarMes() {
      const hoy = new Date()
      const y = hoy.getFullYear()
      const m = String(hoy.getMonth() + 1).padStart(2, '0')
      const ultimo = new Date(y, hoy.getMonth() + 1, 0).getDate()
      this.filtros = {
        ...this.filtros,
        desde: `${y}-${m}-01`,
        hasta: `${y}-${m}-${String(ultimo).padStart(2, '0')}`
      }
    },
    limpiarFiltros() {
      this.filtros = filtrosVacios()
    }
  }
}
</script>

<style scoped>
.rt-view { display: flex; flex-direction: column; gap: 16px; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.filtros-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field-wide { grid-column: 1 / -1; }
.field label { font-size: 0.78rem; font-weight: 600; color: var(--text-secondary); }
.input {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 9px 11px;
  font-size: 0.88rem;
  font-family: inherit;
  width: 100%;
  box-sizing: border-box;
}
.input:focus { outline: none; border-color: var(--primary); }
.input-error { border-color: var(--error); }
.input.num { text-align: right; font-variant-numeric: tabular-nums; }
.err { color: var(--error); font-size: 0.72rem; }
.atajos { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
.atajos-label { font-size: 0.78rem; color: var(--text-secondary); }
.resultado { margin-left: auto; font-size: 0.8rem; color: var(--text-secondary); }
.btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 0.82rem;
  cursor: pointer;
  font-family: inherit;
}
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn-small { padding: 6px 10px; font-size: 0.78rem; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-primary:hover:not(:disabled) { background: var(--primary-dark); }
.btn-danger { color: var(--error); }
.btn-danger:hover:not(:disabled) { border-color: var(--error); }
.table-scroll { overflow-x: auto; }
.rt-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; }
.rt-table th, .rt-table td {
  text-align: left; padding: 9px 10px;
  border-bottom: 1px solid var(--divider-weak); white-space: nowrap;
}
.rt-table th { color: var(--text-secondary); font-weight: 600; font-size: 0.75rem; }
.rt-table tr:last-child td { border-bottom: 0; }
.rt-table .num { text-align: right; font-variant-numeric: tabular-nums; }
.rt-table tfoot td { font-weight: 700; background: var(--surface-alt, transparent); border-top: 2px solid var(--border); }
.rt-table .acc { text-align: right; }
.rt-table .acc .btn { margin-left: 6px; }
.mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
.fuerte { font-weight: 600; }
.tag-concepto {
  display: inline-block; padding: 1px 7px; border-radius: 999px;
  background: rgba(124, 58, 237, 0.14); color: #7c3aed;
  font-size: 0.7rem; font-weight: 700; margin-right: 6px;
}
.empty-state { padding: 28px 12px; text-align: center; color: var(--text-secondary); font-size: 0.88rem; }
.nota { margin: 0; color: var(--text-secondary); font-size: 0.78rem; line-height: 1.5; }

/* Modal (mismo patrón que ComprasDiarias) */
.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center; z-index: 50;
}
.modal {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
  width: min(760px, 94vw);
  max-height: 92vh;
  overflow-y: auto;
  display: flex; flex-direction: column; gap: 12px;
}
.modal h3 { margin: 0; font-size: 1.02rem; color: var(--text); }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.form-grid .field-wide { grid-column: 1 / -1; }
.calc-box {
  display: flex; flex-direction: column; gap: 3px;
  background: rgba(124, 58, 237, 0.08);
  border: 1px solid rgba(124, 58, 237, 0.35);
  border-radius: 10px; padding: 12px 14px;
}
.calc-box span { font-size: 0.75rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
.calc-box strong { font-size: 1.35rem; color: #7c3aed; }
.calc-box small { color: var(--text-secondary); font-size: 0.78rem; }
.calc-aviso { background: rgba(var(--warning-rgb, 234, 88, 12), 0.1); border-color: rgba(234, 88, 12, 0.4); }
.calc-aviso strong { color: var(--warning, #ea580c); }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 980px) { .filtros-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) {
  .filtros-grid { grid-template-columns: 1fr; }
  .form-grid { grid-template-columns: 1fr; }
}
</style>
