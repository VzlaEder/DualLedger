<template>
  <div class="cont-view">
    <ReportHeader
      title="Contabilizar"
      icon="&#128203;"
      badge="Generación de asientos contables desde compras, retenciones y nómina"
      accent="#7c3aed"
      subtitle="Previsualiza, valida y exporta asientos. El sistema genera automáticamente: compras (D: gasto H: proveedor), retenciones IVA/ISLR, nómina (D: gasto H: acreedores)."
    >
      <template #actions>
        <button class="btn" :disabled="cargando" @click="cargar">Recargar (F5)</button>
        <button class="btn btn-primary" @click="generarTodo">Generar Todos</button>
        <button v-if="puedeExportar" class="btn" :disabled="!asientos.length" @click="exportarTXT">Exportar TXT</button>
        <button v-if="puedeExportar" class="btn" :disabled="!asientos.length" @click="exportarCSV">Exportar CSV</button>
        <button v-if="puedeExportar" class="btn" :disabled="!asientos.length" @click="exportarExcel">Exportar Excel</button>
      </template>
    </ReportHeader>

    <!-- Filtros -->
    <div class="card">
      <div class="filtros">
        <div class="filtro">
          <label>Período</label>
          <input v-model="filtros.periodo" class="input" type="month" />
        </div>        <div class="filtro">
          <label>Apartado</label>
          <select v-model="filtros.ambito" class="input">
            <option value="">Todos</option>
            <option value="compras">Compras</option>
            <option value="ventas">Ventas</option>
          </select>
        </div>
        <div class="filtro">
          <label>Tipo Asiento</label>
          <select v-model="filtros.tipo" class="input">
            <option value="">Todos</option>
            <option value="compras">Facturas Compras</option>
            <option value="venta">Facturas Ventas</option>
            <option value="nota_credito">Notas Crédito</option>
            <option value="nota_debito">Notas Débito</option>
            <option value="retencion_iva">Ret. IVA</option>
            <option value="retencion_islr">Ret. ISLR</option>
            <option value="igtf">IGTF</option>
            <option value="nomina">Nómina</option>
          </select>
        </div>
        <div class="filtro">
          <label>Estado</label>
          <select v-model="filtros.estado" class="input">
            <option value="">Todos</option>
            <option value="pendiente">Pendiente</option>
            <option value="generado">Generado</option>
            <option value="contabilizado">Contabilizado</option>
            <option value="anulado">Anulado</option>
          </select>
        </div>
        <div class="filtro filtro-buscar">
          <label>Buscar</label>
          <input v-model="filtros.busqueda" class="input" type="search" placeholder="Documento, proveedor, concepto…" />
        </div>
      </div>

      <div class="toolbar">
        <span class="count">{{ filtrados.length }} de {{ asientos.length }} asientos</span>
        <span v-if="errores.length" class="sync-tag error">{{ errores.length }} errores</span>
        <span v-if="!valido" class="sync-tag warn">Cuentas faltantes</span>
        <span v-if="descuadrados.length" class="sync-tag error">
          &#9888; {{ descuadrados.length }} asiento(s) descuadrados
        </span>
        <span v-else-if="valido && !errores.length" class="sync-tag ok">Todo cuadrado</span>
      </div>

      <!-- Validación de cuentas requeridas -->
      <div v-if="!valido" class="alerta-faltantes">
        <strong>⚠ Faltan cuentas contables requeridas:</strong>
        <ul>
          <li v-for="c in cuentasFaltantes" :key="c.clave">{{ c.etiqueta }} (ej. <code>{{ c.ejemplo }}</code>)</li>
        </ul>
        <p class="muted">Configúralas en <b>Contabilidad → Plan de Cuentas</b> antes de contabilizar.</p>
      </div>

      <!-- Cuentas que el cliente aún no definió: no bloquean, solo avisan -->
      <div v-if="cuentasPendientes.length" class="alerta-pendientes">
        <strong>ℹ Por definir con el cliente:</strong>
        <ul>
          <li v-for="c in cuentasPendientes" :key="c.clave">{{ c.etiqueta }} (ej. <code>{{ c.ejemplo }}</code>) — no está en el plan de cuentas actual.</li>
        </ul>
      </div>

      <div v-if="filtrados.length" class="table-scroll">
        <table class="cont-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Documento</th>
              <th>Descripción</th>
              <th>Estado</th>
              <th class="num">Debe</th>
              <th class="num">Haber</th>
              <th>Cuadrado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="a in filtrados"
              :key="a.uid"
              :class="{ 'desc-cuadrado': !a.cuadrado, selected: seleccionado && seleccionado.uid === a.uid }"
              @click="seleccionado = a"
            >
              <td>{{ fechaMostrar(a.fecha) }}</td>
              <td><span class="pill tipo-pill">{{ tipoLabel(a.tipo) }}</span></td>
              <td class="mono">{{ a.numeroDocumento }}</td>
              <td>{{ a.descripcion }}</td>
              <td><span class="pill estado-pill">{{ estadoLabel(a.estado) }}</span></td>
              <td class="num">{{ dinero(a.totalDebe) }}</td>
              <td class="num">{{ dinero(a.totalHaber) }}</td>
              <td>
                <span class="pill" :class="{ ok: a.cuadrado, warn: !a.cuadrado }">
                  {{ a.cuadrado ? '✓ Cuadra' : '✗ Descuadra' }}
                </span>
              </td>
              <td class="row-actions">
                <button class="btn btn-small" @click.stop="verDetalle(a)">Ver líneas</button>
                <button v-if="a.estado === 'pendiente' || a.estado === 'generado'" class="btn btn-small btn-primary" @click.stop="marcarContabilizado(a)">Contabilizar</button>
                <button v-if="a.estado === 'contabilizado'" class="btn btn-small" @click.stop="anularAsiento(a)">Anular</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="empty-state">
        <p v-if="cargando">Cargando documentos y generando asientos…</p>
        <p v-else>No hay asientos para los filtros actuales. Pulsa «Generar Todos».</p>
      </div>
    </div>

    <!-- Detalle de asiento (modal lateral) -->
    <div v-if="seleccionado" class="detalle-asiento" @click.self="seleccionado = null">
      <div class="detalle-panel" @click.stop>
        <div class="detalle-header">
          <h3>Líneas del asiento</h3>
          <button class="btn btn-small" @click="seleccionado = null">× Cerrar</button>
        </div>
        <div class="detalle-info">
          <div><strong>Tipo:</strong> {{ tipoLabel(seleccionado.tipo) }}</div>
          <div><strong>Fecha:</strong> {{ fechaMostrar(seleccionado.fecha) }}</div>
          <div><strong>Documento:</strong> {{ seleccionado.numeroDocumento }}</div>
          <div><strong>Descripción:</strong> {{ seleccionado.descripcion }}</div>
          <div><strong>Estado:</strong> <span class="pill estado-pill">{{ estadoLabel(seleccionado.estado) }}</span></div>
          <div class="totales-detalle">
            <span>Debe: <strong>{{ dinero(seleccionado.totalDebe) }}</strong></span>
            <span>Haber: <strong>{{ dinero(seleccionado.totalHaber) }}</strong></span>
            <span :class="{ ok: seleccionado.cuadrado, warn: !seleccionado.cuadrado }">
              {{ seleccionado.cuadrado ? '✓ Cuadra' : '✗ Descuadra (' + dinero(Math.abs(seleccionado.totalDebe - seleccionado.totalHaber)) + ')' }}
            </span>
          </div>
        </div>
        <div class="table-scroll">
          <table class="lineas-table">
            <thead>
              <tr>
                <th>Cuenta</th>
                <th>Nombre</th>
                <th class="num">Debe</th>
                <th class="num">Haber</th>
                <th>Concepto</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in seleccionado.lineas" :key="l.cuenta + l.concepto">
                <td class="mono">{{ l.cuenta }}</td>
                <td>{{ nombreCuenta(l.cuenta) }}</td>
                <td class="num">{{ dinero(l.debe) }}</td>
                <td class="num">{{ dinero(l.haber) }}</td>
                <td>{{ l.concepto }}</td>
              </tr>
              <tr class="total">
                <td colspan="2"><strong>TOTALES</strong></td>
                <td class="num"><strong>{{ dinero(seleccionado.totalDebe) }}</strong></td>
                <td class="num"><strong>{{ dinero(seleccionado.totalHaber) }}</strong></td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import { showAlert, showConfirm, showToast } from '../utils/dialog.js'
import { canModulo } from '../utils/auth.js'
import { getCuentas } from '../stores/maestrosDb.js'
import { listarDocumentos } from '../services/compras.js'
import { getNominas, getNominaLineas } from '../stores/maestrosDb.js'
import {
  sincronizarAsientos,
  contabilizarAsiento,
  anularAsiento
} from '../services/asientos.js'
import {
  validarCuentasRequeridas,
  exportarAsientosTXT,
  exportarAsientosCSV,
  exportarAsientosXLSX
} from '../services/contabilizar.js'
export default {
  name: 'ContabilizarView',
  components: { ReportHeader },
  data() {
    return {
      asientos: [],
      errores: [],
      cuentas: [],
      documentos: [],
      nominas: [],
      cargando: false,
      guardando: false,
      seleccionado: null,
      validacionCuentas: null,
      filtros: { periodo: '', tipo: '', estado: '', ambito: '', busqueda: '' }
    }
  },
  computed: {
    canDelete() { return canModulo('contabilidad', 'eliminar') },
    puedeExportar() {
      return canModulo('contabilidad', 'exportar')
    },
    filtrados() {
      const f = this.filtros
      const q = String(f.busqueda || '').trim().toLowerCase()
      return (this.asientos || [])
        .filter((a) => {
          if (f.periodo && a.fecha?.slice(0, 7) !== f.periodo) return false
          if (f.tipo && a.tipo !== f.tipo) return false
          if (f.estado && a.estado !== f.estado) return false
          if (f.ambito && (a.ambito || 'compras') !== f.ambito) return false
          if (!q) return true
          return [a.numeroDocumento, a.descripcion, a.proveedor].some((v) => String(v || '').toLowerCase().includes(q))
        })
        .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
    },
    valido() {
      return this.validacionCuentas?.valido ?? true
    },
    // El banner se deriva de los asientos REALES: nunca decir
    // "Todo cuadrado" si alguno descuadra (debe = haber).
    descuadrados() {
      return (this.asientos || []).filter((a) => !a.cuadrado)
    },
    todosCuadrados() {
      return this.descuadrados.length === 0
    },
    cuentasFaltantes() {
      return this.validacionCuentas?.faltantes ?? []
    },
    cuentasPendientes() {
      return this.validacionCuentas?.pendientes ?? []
    }
  },
  mounted() {
    // Sin filtro de período al entrar: el mes actual ocultaba todos los
    // asientos de meses anteriores ("0 de 18 asientos" con un toast de 18).
    this.cargar()
  },
  methods: {
    dinero(v) {
      const n = Number(v)
      if (!isFinite(n)) return '0,00'
      return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    fechaMostrar(iso) {
      if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '—'
      return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    },
    tipoLabel(t) {
      const map = {
        compras: 'Factura Compra',
        venta: 'Factura Venta',
        nota_credito: 'Nota Crédito',
        nota_debito: 'Nota Débito',
        factura_exportacion: 'Fact. Exportación',
        retencion_iva: 'Ret. IVA',
        retencion_islr: 'Ret. ISLR',
        igtf: 'IGTF',
        nomina: 'Nómina'
      }
      return map[t] || t
    },
    estadoLabel(e) {
      const map = { pendiente: 'Pendiente', generado: 'Generado', contabilizado: 'Contabilizado', anulado: 'Anulado' }
      return map[e] || e
    },
    nombreCuenta(codigo) {
      const c = (this.cuentas || []).find(x => x.codigo === codigo)
      return c ? c.nombre : '—'
    },
    async cargar() {
      this.cargando = true
      try {
        const [resCuentas, resDocs, resNominas] = await Promise.all([
          getCuentas().catch(() => []),
          listarDocumentos().catch(() => ({ documentos: [] })),
          getNominas().catch(() => [])
        ])
        this.cuentas = resCuentas || []
        this.documentos = resDocs.documentos || []
        // Adjuntar las líneas por empleado (tienda nominaLineas) a cada
        // cabecera: sin ellas, generarAsientoNomina() no tendría de qué
        // calcular el asiento.
        const nominas = resNominas || []
        this.nominas = await Promise.all(
          nominas.map(async (n) => {
            try {
              const lineas = await getNominaLineas(n.uid)
              return { ...n, lineas }
            } catch {
              return n
            }
          })
        )
        await this.generarTodo()
      } finally {
        this.cargando = false
      }
    },
    async generarTodo() {
      this.cargando = true
      try {
        // Validar cuentas requeridas
        this.validacionCuentas = validarCuentasRequeridas(this.cuentas)

        // Regenera los asientos de los documentos/nóminas y los PERSISTE:
        // el Libro Diario y los libros por apartado se leen de ahí, así
        // que no pueden divergir de lo que se ve aquí.
        const { asientos, errores } = await sincronizarAsientos(this.documentos, this.nominas)
        this.asientos = asientos
        this.errores = errores

        if (errores.length) {
          showToast(`${errores.length} errores al generar asientos`, { type: 'warning' })
        }
        showToast(`${asientos.length} asientos en el libro`, { type: asientos.length ? 'success' : 'info' })
      } catch (e) {
        await showAlert((e && e.message) || 'Error generando asientos', { type: 'error', title: 'Contabilizar' })
      } finally {
        this.cargando = false
      }
    },
    verDetalle(a) {
      this.seleccionado = a
    },
    async marcarContabilizado(a) {
      a.estado = 'contabilizado'
      try {
        await contabilizarAsiento(a.uid)
      } catch { /* sin IndexedDB el cambio vive en memoria */ }
      showToast(`Asiento ${a.numeroDocumento} marcado como contabilizado`)
    },
    async anularAsiento(a) {
      const ok = await showConfirm(`¿Anular asiento ${a.numeroDocumento}?`, { title: 'Anular', confirmText: 'Anular', danger: true })
      if (!ok) return
      a.estado = 'anulado'
      try {
        await anularAsiento(a.uid)
      } catch { /* sin IndexedDB el cambio vive en memoria */ }
      showToast('Asiento anulado')
    },
    exportarTXT() {
      if (!this.asientos.length) { showToast('No hay asientos para exportar', { type: 'warning' }); return }
      const txt = exportarAsientosTXT(this.asientos)
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `asientos-${this.filtros.periodo || 'todos'}.txt`
      a.click()
      URL.revokeObjectURL(url)
      showToast('TXT exportado')
    },
    exportarCSV() {
      if (!this.asientos.length) { showToast('No hay asientos para exportar', { type: 'warning' }); return }
      const csv = exportarAsientosCSV(this.asientos)
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `asientos-${this.filtros.periodo || 'todos'}.csv`
      a.click()
      URL.revokeObjectURL(url)
      showToast('CSV exportado')
    },
    exportarExcel() {
      // .xlsx real (antes este botón bajaba el CSV renombrado)
      if (!this.asientos.length) { showToast('No hay asientos para exportar', { type: 'warning' }); return }
      const buf = exportarAsientosXLSX(this.asientos)
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `asientos-${this.filtros.periodo || 'todos'}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Excel exportado')
    }
  }
}
</script>

<style scoped>
.cont-view { display: flex; flex-direction: column; gap: 16px; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.filtros { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.filtro { display: flex; flex-direction: column; gap: 4px; }
.filtro label { font-size: 0.76rem; font-weight: 600; color: var(--text-secondary); }
.input {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 8px 10px;
  font-size: 0.85rem;
  font-family: inherit;
  width: 100%;
  box-sizing: border-box;
}
.filtro-buscar { grid-column: 1 / -1; }
.toolbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin: 12px 0 8px; }
.count { color: var(--text-secondary); font-size: 0.8rem; margin-right: auto; }
.sync-tag { font-size: 0.75rem; border-radius: 999px; padding: 3px 9px; }
.sync-tag.ok { background: rgba(15,118,110,0.15); color: #0f766e; }
.sync-tag.warn { background: rgba(234,88,12,0.15); color: #ea580c; }
.sync-tag.error { background: rgba(220,38,38,0.15); color: var(--error); }
.sync-tag.pendiente { background: rgba(255,165,0,0.15); color: #b26a00; }
.alerta-faltantes { background: rgba(234,88,12,0.1); border: 1px solid rgba(234,88,12,0.3); border-radius: 8px; padding: 12px; margin-bottom: 12px; color: #ea580c; }
.alerta-faltantes ul { margin: 8px 0 0 18px; }
.alerta-faltantes code { background: var(--surface); padding: 2px 4px; border-radius: 4px; font-size: 0.8em; }
.alerta-pendientes { background: rgba(37,99,235,0.08); border: 1px solid rgba(37,99,235,0.25); border-radius: 8px; padding: 12px; margin-bottom: 12px; color: #2563eb; }
.alerta-pendientes ul { margin: 8px 0 0 18px; }
.alerta-pendientes code { background: var(--surface); padding: 2px 4px; border-radius: 4px; font-size: 0.8em; }
.table-scroll { overflow-x: auto; }
.cont-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.cont-table th, .cont-table td { text-align: left; padding: 8px 9px; border-bottom: 1px solid var(--divider-weak); white-space: nowrap; }
.cont-table th { color: var(--text-secondary); font-size: 0.74rem; }
.cont-table tbody tr { cursor: pointer; }
.cont-table tbody tr:hover { background: var(--hover, rgba(0,0,0,0.03)); }
.cont-table tbody tr.selected { outline: 1px solid var(--primary); }
.cont-table tbody tr.desc-cuadrado { background: rgba(220,38,38,0.05); }
.cont-table .num { text-align: right; }
.fuerte { font-weight: 600; }
.pill { background: rgba(0,0,0,0.06); border-radius: 999px; padding: 2px 8px; font-size: 0.72rem; }
.pill.ok { background: rgba(40,167,69,0.15); color: #207a35; }
.pill.warn { background: rgba(220,38,38,0.15); color: var(--error); }
.tipo-pill { font-size: 0.7rem; }
.estado-pill { text-transform: capitalize; }
.row-actions { display: flex; gap: 5px; }
.btn {
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  border-radius: 8px; padding: 8px 12px; font-size: 0.8rem; cursor: pointer; font-family: inherit;
}
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-small { padding: 5px 9px; font-size: 0.75rem; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-danger { color: var(--error); border-color: rgba(var(--error-rgb),0.4); }
.empty-state { padding: 28px 12px; text-align: center; color: var(--text-secondary); font-size: 0.88rem; }

/* Detalle lateral */
.detalle-asiento { position: fixed; inset: 0; background: rgba(0,0,0,0.3); display: flex; justify-content: flex-end; z-index: 100; }
.detalle-panel { background: var(--surface); width: min(520px, 100%); height: 100%; display: flex; flex-direction: column; box-shadow: -4px 0 20px rgba(0,0,0,0.1); }
.detalle-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-bottom: 1px solid var(--border); }
.detalle-header h3 { margin: 0; font-size: 1rem; }
.detalle-info { padding: 14px 16px; border-bottom: 1px solid var(--border); font-size: 0.85rem; }
.detalle-info > div { margin-bottom: 6px; }
.totales-detalle { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 0.85rem; }
.totales-detalle span { flex: 1 1 auto; }
.lineas-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.lineas-table th, .lineas-table td { text-align: left; padding: 8px 9px; border-bottom: 1px solid var(--divider-weak); }
.lineas-table th { color: var(--text-secondary); font-size: 0.74rem; }
.lineas-table .num { text-align: right; }
.lineas-table tr.total { font-weight: 700; background: var(--surface-alt); }
.pill { background: rgba(0,0,0,0.06); border-radius: 999px; padding: 2px 8px; font-size: 0.72rem; }
.pill.ok { background: rgba(40,167,69,0.15); color: #207a35; }
.pill.warn { background: rgba(220,38,38,0.15); color: var(--error); }
.tipo-pill { font-size: 0.7rem; }
.estado-pill { text-transform: capitalize; }
</style>
