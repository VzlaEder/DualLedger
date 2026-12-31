<template>
  <div class="exp-view">
    <ReportHeader
      title="Exportación"
      icon="&#128190;"
      badge="Libros, reportes y comprobantes en múltiples formatos"
      accent="#2563eb"
      subtitle="Genera y descarga: Libro de Compras, Libro Mayor, Balance, Retenciones IVA/ISLR, Comprobantes — en TXT, CSV, XML, PDF."
    >
      <template #actions>
        <button class="btn" :disabled="cargando" @click="cargarTodo">Recargar datos (F5)</button>
        <button v-if="puedeExportar" class="btn btn-primary" @click="exportarTodo">⬇ Exportar TODO (10 archivos)</button>
      </template>
    </ReportHeader>

    <div class="card">
      <div class="toolbar">
        <span class="count">{{ stats.totalDocumentos }} facturas · {{ stats.totalAsientos }} asientos · {{ stats.totalNominas }} nóminas</span>
        <span v-if="origen === 'local'" class="sync-tag pendiente">Modo local</span>
      </div>

      <!-- Sección: Libro de Compras -->
      <div class="export-section">
        <h3>📚 Libro de Compras</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarLibroComprasTXT">📄 TXT (SENIAT)</button>
          <button class="btn" @click="descargarLibroComprasCSV">📊 CSV (Excel)</button>
          <button class="btn" @click="descargarLibroComprasExcel">📈 Excel (.xlsx)</button>
        </div>
      </div>

      <!-- Sección: Libro Mayor -->
      <div class="export-section">
        <h3>📖 Libro Mayor</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarLibroMayorTXT">📄 TXT (SENIAT)</button>
          <button class="btn" @click="descargarLibroMayorCSV">📊 CSV (Excel)</button>
        </div>
      </div>

      <!-- Sección: Balance de Comprobación -->
      <div class="export-section">
        <h3>⚖ Balance de Comprobación</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarBalanceTXT">📄 TXT</button>
          <button class="btn" @click="descargarBalanceCSV">📊 CSV (Excel)</button>
        </div>
      </div>

      <!-- Sección: Retenciones IVA -->
      <div class="export-section">
        <h3>🧾 Retenciones IVA</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarRetIVATXT">📄 TXT (SENIAT)</button>
          <button class="btn" @click="descargarRetIVAXML">🗂 XML (SENIAT)</button>
          <button class="btn" @click="descargarRetIVACSV">📊 CSV (Excel)</button>
        </div>
      </div>

      <!-- Sección: Retenciones ISLR -->
      <div class="export-section">
        <h3>💼 Retenciones ISLR</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarRetISLRTXT">📄 TXT (SENIAT)</button>
          <button class="btn" @click="descargarRetISLRXML">🗂 XML (SENIAT)</button>
          <button class="btn" @click="descargarRetISLRCSV">📊 CSV (Excel)</button>
        </div>
      </div>

      <!-- Sección: Comprobantes de Retención -->
      <div class="export-section">
        <h3>📋 Comprobantes de Retención (PDF/HTML)</h3>
        <div class="comprobantes-list" v-if="comprobantes.length">
          <div class="comprobante-item" v-for="c in comprobantes" :key="c.uid">
            <div class="comp-info">
              <strong>{{ c.tipo === 'iva' ? '🧾 IVA' : '💼 ISLR' }}</strong>
              {{ c.comprobante }} · {{ c.fecha }} · {{ c.proveedor }}
              <span class="monto">{{ dinero(c.monto) }}</span>
            </div>
            <button class="btn btn-small" @click="imprimirComprobante(c)">🖨 Imprimir</button>
            <button class="btn btn-small" @click="descargarPdfComprobante(c)">PDF</button>
          </div>
        </div>
        <p v-else class="muted">No hay comprobantes para el período seleccionado.</p>
      </div>

      <!-- Sección: Asientos Contables -->
      <div class="export-section">
        <h3>📝 Asientos Contables</h3>
        <div class="export-buttons">
          <button class="btn" @click="descargarAsientosTXT">📄 TXT</button>
          <button class="btn" @click="descargarAsientosCSV">📊 CSV (Excel)</button>
        </div>
      </div>

      <!-- Sección: Exportación masiva -->
      <div class="export-section export-todo">
        <h3>📦 Exportación Masiva</h3>
        <p class="muted">Descarga todos los archivos de una vez (se abren múltiples descargas):</p>
        <button v-if="puedeExportar" class="btn btn-primary btn-large" @click="exportarTodo">⬇ Exportar TODO (10 archivos)</button>
      </div>
    </div>

    <!-- Parámetros de empresa (para XML/PDF) -->
    <div class="card" style="margin-top:16px">
      <h3>⚙ Parámetros de Empresa (para XML y Comprobantes)</h3>
      <div class="grid">
        <div class="field"><label>Razón Social</label><input v-model="empresa.razonSocial" class="input" /></div>
        <div class="field"><label>RIF</label><input v-model="empresa.rif" class="input" placeholder="J000000000" /></div>
        <div class="field"><label>Dirección</label><input v-model="empresa.direccion" class="input" /></div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import { canModulo } from '../utils/auth.js'
import { showToast } from '../utils/dialog.js'
import { listarDocumentos } from '../services/compras.js'
import { getCuentas } from '../stores/maestrosDb.js'
import { getNominas } from '../stores/maestrosDb.js'
import {
  generarLibroComprasTXT,
  generarLibroComprasCSV,
  generarLibroMayorTXT,
  generarBalanceComprobacion,
  generarRetencionesIVATXT,
  generarRetencionesISLRTXT,
  generarXMLRetencionesIVA,
  generarXMLRetencionesISLR,
  descargarArchivo,
  generarLibroComprasXLSX,
  descargarXLSX,
  normalizarDocumentos,
  exportarTodo as exportarTodoService
} from '../services/exportacion.js'
import { generarAsientosPeriodo, exportarAsientosTXT, exportarAsientosCSV } from '../services/contabilizar.js'
import { descargarXml as descargarXmlSeniat } from '../utils/seniatXml.js'
import {
  htmlComprobanteIva,
  htmlComprobanteIslr,
  descargarHtmlComoPdf
} from '../utils/comprobanteRetencion.js'
import { empresaActiva } from '../utils/empresa.js'

function hoyIso() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}`
}

export default {
  name: 'ExportacionView',
  components: { ReportHeader },
  data() {
    return {
      documentos: [],
      asientos: [],
      cuentas: [],
      nominas: [],
      comprobantes: [],
      cargando: false,
      origen: 'local',
      empresa: { razonSocial: 'GRUPO HIERROCA, C.A.', rif: 'J500821484', direccion: 'Av. Principal, Edificio Faja, Local 3, Maracaibo' }
    }
  },
  computed: {
    puedeExportar() {
      return canModulo('contabilidad', 'exportar')
    },
    stats() {
      return {
        totalDocumentos: this.documentos.length,
        totalAsientos: this.asientos.length,
        totalNominas: this.nominas.length
      }
    }
  },
  mounted() {
    this.cargarTodo()
  },
  methods: {
    dinero(v) {
      const n = Number(v)
      if (!isFinite(n)) return '0,00'
      return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    async cargarTodo() {
      this.cargando = true
      try {
        const [resDocs, resCuentas, resNominas] = await Promise.all([
          listarDocumentos().catch(() => ({ documentos: [], origen: 'local' })),
          getCuentas().catch(() => []),
          getNominas().catch(() => [])
        ])
        // Los documentos del panel Procesar llegan con payload = { ambito }
        // y los importes en columnas planas: sin normalizar, todas las
        // exportaciones salían con montos en 0.00 y sin comprobantes.
        this.documentos = normalizarDocumentos(resDocs.documentos || [])
        this.origen = resDocs.origen || 'local'
        this.cuentas = resCuentas || []
        this.nominas = resNominas || []

        // El XML del SENIAT exige código de concepto de 3 dígitos: si falta
        // (dato de captura), se avisa en vez de generar un archivo inválido.
        const sinConcepto = this.documentos.filter((d) => {
          const r = (d.payload && d.payload.retenciones) || {}
          const det = r.detalleIslr || {}
          const codigo = det.codigoSeniat || det.codigo || d.conceptoIslr || r.conceptoIslr || ''
          return Number(r.retIslr) > 0 && !codigo
        }).length
        if (sinConcepto) {
          showToast(
            `${sinConcepto} retención(es) ISLR sin código de concepto: no entran al XML del SENIAT.`,
            { type: 'warning' }
          )
        }
        
        // Generar asientos y comprobantes
        await this.generarAsientosYComprobantes()
      } finally {
        this.cargando = false
      }
    },
    async generarAsientosYComprobantes() {
      try {
        const { asientos, errores } = generarAsientosPeriodo(this.documentos, this.nominas)
        this.asientos = asientos
        this.comprobantes = this.extraerComprobantes(this.documentos)
        if (errores.length) showToast(`${errores.length} errores generando asientos`, { type: 'warning' })
      } catch (e) {
        console.error('Error generando asientos:', e)
      }
    },
    // Helper local
    num(v, def = 0) {
      const n = Number(v)
      return isFinite(n) ? n : def
    },
    extraerComprobantes(documentos) {
      const comps = []
      for (const doc of (documentos || [])) {
        if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
        const p = doc.payload
        const f = p.factura || {}
        const r = p.retenciones || {}
        
        if (r.retIva) {
          comps.push({
            uid: `c_iva_${doc.uid}`,
            tipo: 'iva',
            comprobante: r.comprobanteIVA,
            fecha: r.fechaRetencion,
            proveedor: f.proveedorNombre || '',
            monto: this.num(r.retIva),
            retencion: r,
            factura: f,
            totales: p.totales || {}
          })
        }
        if (r.retIslr) {
          comps.push({
            uid: `c_islr_${doc.uid}`,
            tipo: 'islr',
            comprobante: r.comprobanteISLR,
            fecha: r.fechaRetencion,
            proveedor: f.proveedorNombre || '',
            monto: this.num(r.retIslr),
            retencion: r,
            factura: f,
            totales: p.totales || {}
          })
        }
      }
      return comps
    },
    // --- Descargas individuales ---
    descargarLibroComprasTXT() {
      const txt = generarLibroComprasTXT(this.documentos, this.empresa)
      descargarArchivo(txt, `LibroCompras_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarLibroComprasCSV() {
      const csv = generarLibroComprasCSV(this.documentos)
      descargarArchivo('\uFEFF' + csv, `LibroCompras_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    descargarLibroComprasExcel() {
      // .xlsx real (antes bajaba un CSV renombrado como "Excel")
      descargarXLSX(
        generarLibroComprasXLSX(this.documentos),
        `LibroCompras_${hoyIso().replace(/-/g, '')}.xlsx`
      )
    },
    descargarLibroMayorTXT() {
      const txt = generarLibroMayorTXT(this.asientos, this.cuentas)
      descargarArchivo(txt, `LibroMayor_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarLibroMayorCSV() {
      // Reutilizar lógica de asientos CSV
      const csv = exportarAsientosCSV(this.asientos)
      descargarArchivo('\uFEFF' + csv, `LibroMayor_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    descargarBalanceTXT() {
      const txt = generarBalanceComprobacion(this.asientos, this.cuentas)
      descargarArchivo(txt, `BalanceComprobacion_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarBalanceCSV() {
      const txt = generarBalanceComprobacion(this.asientos, this.cuentas)
      descargarArchivo('\uFEFF' + txt, `BalanceComprobacion_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    descargarRetIVATXT() {
      // Formato oficial SENIAT: 16 columnas TAB (el rif del agente
      // sale de los parámetros de empresa).
      const txt = generarRetencionesIVATXT(this.documentos, this.empresa)
      descargarArchivo(txt, `RetencionesIVA_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarRetIVAXML() {
      const xml = generarXMLRetencionesIVA(this.documentos, this.empresa)
      descargarArchivo(xml, `RetencionesIVA_${hoyIso().replace(/-/g, '')}.xml`, 'application/xml')
    },
    descargarRetIVACSV() {
      // Generar CSV simple de retenciones IVA
      const lineas = ['COMPROBANTE;FECHA;RIF;PROVEEDOR;BASE;ALICUOTA;PORC_CONTRIB;RETENCION;FACTURA']
      for (const doc of this.documentos) {
        if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
        const p = doc.payload
        const f = p.factura || {}
        const r = p.retenciones || {}
        if (!r.retIva) continue
        lineas.push([r.comprobanteIVA, r.fechaRetencion, f.proveedorRif, f.proveedorNombre,
          p.totales?.baseImponible?.toFixed(2), r.alicuota, f.porcentajeContribucion,
          r.retIva.toFixed(2), f.nroFactura].join(';'))
      }
      descargarArchivo('\uFEFF' + lineas.join('\r\n'), `RetencionesIVA_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    descargarRetISLRTXT() {
      const txt = generarRetencionesISLRTXT(this.documentos)
      descargarArchivo(txt, `RetencionesISLR_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarRetISLRXML() {
      // ISO-8859-1 (encoding real del archivo del cliente), no UTF-8
      const xml = generarXMLRetencionesISLR(this.documentos, this.empresa)
      descargarXmlSeniat(`RetencionesISLR_${hoyIso().replace(/-/g, '')}.xml`, xml)
    },
    descargarRetISLRCSV() {
      const lineas = ['COMPROBANTE;FECHA;RIF;PROVEEDOR;CONCEPTO;PORCENTAJE;BASE;SUSTRAENDO;RETENCION;FACTURA']
      for (const doc of this.documentos) {
        if (doc.payload?.origenModulo && doc.payload.origenModulo !== 'compras_diarias') continue
        const p = doc.payload
        const f = p.factura || {}
        const r = p.retenciones || {}
        if (!r.retIslr) continue
        if (r.detalleIslr) {
          lineas.push([r.comprobanteISLR, r.fechaRetencion, f.proveedorRif, f.proveedorNombre,
            r.detalleIslr.codigoSeniat, r.detalleIslr.porcentaje, r.detalleIslr.base,
            r.detalleIslr.sustraendoUt, r.retIslrPrincipal, f.nroFactura].join(';'))
        }
        for (const ad of (r.retIslrAdicionales || [])) {
          lineas.push([r.comprobanteISLR, r.fechaRetencion, f.proveedorRif, f.proveedorNombre,
            ad.codigo, ad.porcentaje, ad.base, ad.sustraendoUt, ad.monto, f.nroFactura].join(';'))
        }
      }
      descargarArchivo('\uFEFF' + lineas.join('\r\n'), `RetencionesISLR_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    descargarAsientosTXT() {
      const txt = exportarAsientosTXT(this.asientos)
      descargarArchivo(txt, `Asientos_${hoyIso().replace(/-/g, '')}.txt`)
    },
    descargarAsientosCSV() {
      const csv = exportarAsientosCSV(this.asientos)
      descargarArchivo('\uFEFF' + csv, `Asientos_${hoyIso().replace(/-/g, '')}.csv`, 'text/csv')
    },
    // Hoja oficial del comprobante, segun el tipo de la fila.
    htmlComprobante(c) {
      const f = c.factura || {}
      const r = c.retencion || {}
      const t = c.totales || {}
      const activa = empresaActiva() || {}
      const ctx = {
        empresa: {
          razonSocial: this.empresa.razonSocial || activa.nombre || '',
          rif: this.empresa.rif || activa.rif || '',
          direccion: this.empresa.direccion || '',
          logo: activa.logo,
          firma: activa.firma,
          sello: activa.sello
        },
        proveedor: {},
        porcentajeContribucion: f.porcentajeContribucion
      }
      const comun = {
        fechaDeclaracion: r.fechaRetencion || f.fechaComprobante || f.fechaDeclaracion,
        nombreRetenido: f.proveedorNombre || '',
        rifRetenido: f.proveedorRif || '',
        direccionFiscal: f.direccionFiscal || f.direccion || ''
      }
      if (c.tipo === 'iva') {
        return htmlComprobanteIva(
          {
            ...comun,
            comprobante: r.comprobanteIVA || c.comprobante,
            fechaDocumento: f.fechaEmision,
            numeroDocumento: f.nroFactura,
            numeroControl: f.nroControl,
            numeroNotaCredito: f.nroNotaCredito,
            numeroNotaDebito: f.nroNotaDebito,
            documentoAfectado: f.nroFacturaAfectada || '0',
            tipoDocumento: f.tipoDocumento,
            montoDocumento: t.totalGeneral,
            montoExento: t.exento,
            baseImponible: r.baseIva,
            alicuota: r.alicuota,
            iva: t.iva,
            retencion: r.retIva
          },
          ctx
        )
      }
      const det = r.detalleIslr || {}
      return htmlComprobanteIslr(
        {
          ...comun,
          numeroComprobante: r.comprobanteISLR || c.comprobante,
          fechaFactura: f.fechaEmision,
          numeroFactura: f.nroFactura,
          numeroControl: f.nroControl,
          conceptoNombre: det.nombre || '',
          conceptoCodigo: det.codigoSeniat || det.codigo || '',
          montoDocumento: t.totalGeneral,
          baseImponible: det.base || t.baseImponible,
          porcentaje: det.porcentaje || 0,
          sustraendo: (det.sustraendoUt || 0) * (det.unidadTributaria || 0),
          montoRetenido: det.nombre ? r.retIslrPrincipal : r.retIslr
        },
        ctx
      )
    },
    imprimirComprobante(c) {
      const w = window.open('', '_blank')
      if (!w) { showToast('El navegador bloqueó la ventana de impresión.', { type: 'warning' }); return }
      w.document.write(this.htmlComprobante(c))
      w.document.close()
      w.focus()
      setTimeout(() => w.print(), 300)
    },
    async descargarPdfComprobante(c) {
      const nombre =
        'comprobante-' + (c.tipo === 'iva' ? 'iva' : 'islr') + '-' +
        (c.comprobante || 'sin-numero') + '.pdf'
      try {
        await descargarHtmlComoPdf(this.htmlComprobante(c), nombre)
        showToast('PDF generado: ' + nombre)
      } catch {
        showToast('No se pudo generar el PDF directo; se abre la vista de impresion.', { type: 'warning' })
        this.imprimirComprobante(c)
      }
    },
    async exportarTodo() {
      try {
        showToast('Generando todos los archivos...', { type: 'info' })
        await exportarTodoService(this.documentos, this.asientos, this.cuentas, this.nominas, this.empresa)
        showToast('¡Exportación completa!', { type: 'success' })
      } catch (e) {
        showToast('Error en exportación masiva: ' + e.message, { type: 'error' })
      }
    }
  }
}
</script>

<style scoped>
.exp-view { display: flex; flex-direction: column; gap: 16px; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.toolbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin: 12px 0 8px; }
.count { color: var(--text-secondary); font-size: 0.8rem; margin-right: auto; }
.sync-tag { font-size: 0.75rem; border-radius: 999px; padding: 3px 9px; }
.sync-tag.pendiente { background: rgba(255, 165, 0, 0.15); color: #b26a00; }
.export-section { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--divider-weak); }
.export-section:last-child { border-bottom: none; }
.export-section h3 { margin: 0 0 12px; font-size: 1rem; color: var(--text); }
.export-buttons { display: flex; gap: 8px; flex-wrap: wrap; }
.btn {
  border: 1px solid var(--border); background: var(--surface); color: var(--text);
  border-radius: 8px; padding: 8px 12px; font-size: 0.8rem; cursor: pointer; font-family: inherit;
}
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-small { padding: 5px 9px; font-size: 0.75rem; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-large { padding: 12px 24px; font-size: 0.9rem; }
.export-todo { background: rgba(15, 118, 110, 0.06); border: 1px solid rgba(15, 118, 110, 0.2); border-radius: 8px; padding: 16px; }
.export-todo h3 { margin-top: 0; }
.muted { color: var(--text-secondary); font-size: 0.78rem; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field label { font-size: 0.76rem; font-weight: 600; color: var(--text-secondary); }
.input {
  background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
  color: var(--text); padding: 8px 10px; font-size: 0.85rem; font-family: inherit; width: 100%; box-sizing: border-box;
}
.comprobantes-list { display: flex; flex-direction: column; gap: 8px; }
.comprobante-item { display: flex; justify-content: space-between; align-items: center; padding: 10px; background: var(--surface-alt); border: 1px solid var(--border); border-radius: 8px; }
.comp-info { display: flex; align-items: center; gap: 12px; flex: 1; }
.comp-info .monto { color: var(--primary); font-weight: 600; }
.mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
</style>