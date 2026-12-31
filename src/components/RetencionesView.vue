<template>
  <div class="ret-view">
    <ReportHeader
      title="Retenciones"
      icon="&#128203;"
      badge="Reporte · SENIAT"
      accent="#7c3aed"
      subtitle="Generación de archivos TXT (IVA) y XML (ISLR) para el portal del SENIAT. Selecciona el intervalo de fechas y pulsa generar."
    >
      <template #actions>
        <button class="btn" :disabled="cargando" @click="cargar">Recargar</button>
        <button
          class="btn btn-primary"
          :disabled="!retencionesIva.length"
          title="Genera el archivo TXT con el reporte total de retenciones de IVA"
          @click="generarTxt"
        >
          Generar TXT IVA
        </button>
        <button
          class="btn btn-primary"
          :disabled="!retencionesIslr.length"
          title="Genera el archivo XML con el reporte total de retenciones de ISLR"
          @click="generarXml"
        >
          Generar XML ISLR
        </button>
      </template>
    </ReportHeader>

    <div class="card filtros">
      <div class="filtros-grid">
        <div class="field">
          <label>Desde</label>
          <input v-model="filtros.desde" class="input" type="date" />
        </div>
        <div class="field">
          <label>Hasta</label>
          <input v-model="filtros.hasta" class="input" type="date" />
        </div>
        <div class="field">
          <label>Tipo de retención</label>
          <select v-model="filtros.tipo" class="input">
            <option value="">Todas</option>
            <option value="iva">IVA</option>
            <option value="islr">ISLR</option>
          </select>
        </div>
        <div class="field field-wide">
          <label>Proveedor</label>
          <input
            v-model="filtros.proveedor"
            class="input"
            type="search"
            placeholder="Nombre o RIF del proveedor…"
          />
        </div>
      </div>
      <div class="atajos">
        <span class="atajos-label">Atajos de fecha:</span>
        <button class="btn btn-small" @click="aplicarMes(0)">Este mes</button>
        <button class="btn btn-small" @click="aplicarMes(-1)">Mes anterior</button>
        <button class="btn btn-small" @click="limpiarFiltros">Limpiar filtros</button>
        <span class="resultado">{{ filtradas.length }} de {{ lineas.length }} retenciones</span>
      </div>
    </div>

    <div v-if="cargando" class="card empty-state">Cargando retenciones…</div>

    <template v-else>
      <SummaryCards :metrics="metricas" accent="#7c3aed" />

      <div class="card">
        <div class="tabs">
          <button class="tab" :class="{ activa: tab === 'iva' }" @click="tab = 'iva'">
            Retenciones IVA ({{ retencionesIva.length }})
          </button>
          <button class="tab" :class="{ activa: tab === 'islr' }" @click="tab = 'islr'">
            Retenciones ISLR ({{ retencionesIslr.length }})
          </button>
        </div>

        <div v-if="!filtradas.length" class="empty-state">
          <p v-if="lineas.length">No hay retenciones que coincidan con los filtros seleccionados.</p>
          <p v-else>
            Todavía no hay retenciones registradas. Registra facturas en
            <strong>Compras diarias</strong>; las retenciones se generan automáticamente al guardar.
          </p>
        </div>

        <div v-else-if="tab === 'iva'" class="table-scroll">
          <table class="ret-table">
            <thead>
              <tr>
                <th>Fecha decl.</th>
                <th>Proveedor</th>
                <th>RIF</th>
                <th class="num">Base</th>
                <th class="num">IVA</th>
                <th class="num">Retención</th>
                <th>Comprobante</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in soloIva" :key="'iva-' + i">
                <td class="mono">{{ fechaMostrar(r.fechaDeclaracion) }}</td>
                <td>{{ r.nombreRetenido || '—' }}</td>
                <td class="mono">{{ r.rifRetenido || '—' }}</td>
                <td class="num">{{ dinero(r.baseImponible) }}</td>
                <td class="num">{{ dinero(r.iva) }}</td>
                <td class="num fuerte">{{ dinero(r.retencion) }}</td>
                <td class="mono">
                  <!-- Manual 1.4.2.2: pulsar el número despliega la retención -->
                  <button
                    class="link-comprobante"
                    :title="'Ver comprobante ' + r.comprobante"
                    @click="abrirComprobante(r, 'iva')"
                  >
                    {{ r.comprobante || '—' }}
                  </button>
                </td>
                <td>
                  <button class="btn btn-small" @click="abrirComprobante(r, 'iva')">Ver</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="table-scroll">
          <table class="ret-table">
            <thead>
              <tr>
                <th>Fecha decl.</th>
                <th>Proveedor</th>
                <th>RIF</th>
                <th>Concepto</th>
                <th class="num">Base</th>
                <th class="num">%</th>
                <th class="num">Retención</th>
                <th>Comprobante</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in soloIslr" :key="'islr-' + i">
                <td class="mono">{{ fechaMostrar(r.fechaDeclaracion) }}</td>
                <td>{{ r.nombreRetenido || '—' }}</td>
                <td class="mono">{{ r.rifRetenido || '—' }}</td>
                <td>{{ r.conceptoNombre || r.conceptoCodigo || '—' }}</td>
                <td class="num">{{ dinero(r.baseImponible) }}</td>
                <td class="num">{{ dinero(r.porcentaje) }}%</td>
                <td class="num fuerte">{{ dinero(r.montoRetenido) }}</td>
                <td class="mono">
                  <!-- Manual 1.4.3.2: pulsar el número despliega la retención -->
                  <button
                    class="link-comprobante"
                    :title="'Ver comprobante ' + r.numeroComprobante"
                    @click="abrirComprobante(r, 'islr')"
                  >
                    {{ r.numeroComprobante || '—' }}
                  </button>
                </td>
                <td>
                  <button class="btn btn-small" @click="abrirComprobante(r, 'islr')">Ver</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p class="nota">
        El archivo TXT reúne las retenciones de IVA del período filtrado y el XML las retenciones
        de ISLR, ambos en el formato que pide el SENIAT para cargar la información en su portal.
        El formato definitivo debe confirmarse con el cliente antes de declarar.
      </p>
    </template>

    <!-- F-04: comprobante desplegado desde el listado -->
    <div
      v-if="comprobante.visible"
      class="modal-overlay"
      role="dialog"
      aria-modal="true"
      @click.self="cerrarComprobante"
    >
      <div class="modal modal-comprobante">
        <div class="modal-head">
          <h3>{{ comprobante.tipo === 'iva' ? 'COMPROBANTE DE RETENCIÓN DE IVA' : 'COMPROBANTE DE RETENCIÓN DE ISLR' }}</h3>
          <button class="icon-btn" title="Cerrar" @click="cerrarComprobante">&#10005;</button>
        </div>

        <div class="modal-body">
          <!-- Vista previa con el formato oficial del comprobante,
               igual a la hoja que sale al imprimir. -->
          <iframe
            class="comprobante-preview"
            :srcdoc="htmlComprobante()"
            title="Comprobante de retencion"
            @load="ajustarVistaComprobante"
          ></iframe>
        </div>

        <div class="modal-actions">
          <button class="btn" @click="imprimirComprobante">Imprimir</button>
          <button class="btn" @click="descargarPdfComprobante">Guardar PDF</button>
          <button class="btn" @click="descargarExcelComprobante">Excel</button>
          <button class="btn btn-primary" @click="cerrarComprobante">Cerrar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import SummaryCards from './SummaryCards.vue'
import { listarDocumentos, buscarProveedor } from '../services/compras.js'
import { cargarParametros } from '../services/parametros.js'
import { empresaActiva } from '../utils/empresa.js'
import { showToast } from '../utils/dialog.js'
import { dinero, fechaMostrar, imprimirReporte, descargarCsv } from '../utils/reporte.js'
import {
  htmlComprobanteIva,
  htmlComprobanteIslr,
  construirPdfImagen
} from '../utils/comprobanteRetencion.js'
import {
  construirTxtRetencionesIva,
  descargarTxt,
  listarRetencionesIva,
  nombreArchivoTxt
} from '../utils/seniatTxt.js'
import {
  construirXmlRetencionesIslr,
  descargarXml,
  listarRetencionesIslr,
  nombreArchivoXml
} from '../utils/seniatXml.js'

function filtrosVacios() {
  return { desde: '', hasta: '', tipo: '', proveedor: '' }
}

export default {
  name: 'RetencionesView',
  components: { ReportHeader, SummaryCards },
  data() {
    return {
      documentos: [],
      parametros: { empresa: {}, unidadTributaria: 0, tasaIVA: 16, tasaIGTF: 3 },
      cargando: false,
      filtros: filtrosVacios(),
      tab: 'iva',
      comprobante: { visible: false, tipo: 'iva', datos: {} },
      // Maestro del proveedor (dirección fiscal y teléfono del
      // comprobante oficial): se carga al abrir el comprobante.
      proveedorComprobante: null
    }
  },
  computed: {
    empresa() {
      return (this.parametros && this.parametros.empresa) || {}
    },
    // Todas las retenciones del Libro, en una sola lista con su tipo.
    lineas() {
      const iva = listarRetencionesIva(this.documentos).map((r) => ({ ...r, tipo: 'iva' }))
      const islr = listarRetencionesIslr(this.documentos).map((r) => ({ ...r, tipo: 'islr' }))
      return [...iva, ...islr]
    },
    filtradas() {
      const { desde, hasta, tipo, proveedor } = this.filtros
      const busq = String(proveedor || '').trim().toLowerCase()
      return this.lineas.filter((r) => {
        if (tipo && r.tipo !== tipo) return false
        const fecha = r.fechaDeclaracion || ''
        if (desde && fecha && fecha < desde) return false
        if (hasta && fecha && fecha > hasta) return false
        if (busq) {
          const enProveedor = String(r.nombreRetenido || '').toLowerCase().includes(busq)
          const enRif = String(r.rifRetenido || '').toLowerCase().includes(busq)
          if (!enProveedor && !enRif) return false
        }
        return true
      })
    },
    // Para los botones "generar": cada archivo usa su propio conjunto.
    retencionesIva() {
      return this.filtradas.filter((r) => r.tipo === 'iva')
    },
    retencionesIslr() {
      return this.filtradas.filter((r) => r.tipo === 'islr')
    },
    soloIva() {
      return this.tab === 'iva' ? this.retencionesIva : []
    },
    soloIslr() {
      return this.tab === 'islr' ? this.retencionesIslr : []
    },
    metricas() {
      const totalIva = this.retencionesIva.reduce((s, r) => s + Number(r.retencion || 0), 0)
      const totalIslr = this.retencionesIslr.reduce((s, r) => s + Number(r.montoRetenido || 0), 0)
      return [
        { label: 'Retenciones IVA', value: `Bs ${this.dinero(totalIva)}` },
        { label: 'Retenciones ISLR', value: `Bs ${this.dinero(totalIslr)}` },
        { label: 'Total retenido', value: `Bs ${this.dinero(totalIva + totalIslr)}` },
        { label: 'Comprobantes IVA', value: String(this.retencionesIva.length) },
        { label: 'Comprobantes ISLR', value: String(this.retencionesIslr.length) }
      ]
    },
    porcentajeContribucion() {
      const d = this.comprobante.datos || {}
      if (this.comprobante.tipo === 'iva' && d.comprobante) {
        // Se recupera del documento original para mostrar la nota legal.
        const doc = this.documentos.find(
          (x) => ((x.payload || {}).retenciones || {}).comprobanteIVA === d.comprobante
        )
        if (doc && doc.porcentajeContribucion) return doc.porcentajeContribucion
      }
      return 75
    }
  },
  mounted() {
    this.cargar()
      // Enlace "ver comprobante" desde Procesar (punto 5): llega con
      // ?comprobante=AAAAMM00000001 y se abre el comprobante directo.
      .then(() => this.abrirPorComprobante())
      .catch(() => {})
  },
  methods: {
    dinero,
    fechaMostrar,
    async cargar() {
      this.cargando = true
      try {
        const [docs, params] = await Promise.allSettled([
          listarDocumentos(),
          cargarParametros()
        ])
        this.documentos = docs.status === 'fulfilled' ? (docs.value.documentos || []) : []
        if (params.status === 'fulfilled' && params.value) this.parametros = params.value
      } finally {
        this.cargando = false
      }
    },
    aplicarMes(desplazamiento) {
      const ahora = new Date()
      const inicio = new Date(ahora.getFullYear(), ahora.getMonth() + desplazamiento, 1)
      const fin = new Date(ahora.getFullYear(), ahora.getMonth() + desplazamiento + 1, 0)
      const iso = (d) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      this.filtros.desde = iso(inicio)
      this.filtros.hasta = iso(fin)
    },
    limpiarFiltros() {
      this.filtros = filtrosVacios()
    },

    // ---- F-01: reporte total de retenciones de IVA en formato TXT ----
    generarTxt() {
      if (!this.retencionesIva.length) {
        showToast('No hay retenciones de IVA para generar en el período seleccionado.', { type: 'warning' })
        return
      }
      // Sin el RIF del agente el portal rechaza el archivo completo.
      if (!String(this.empresa.rif || '').trim()) {
        showToast('Falta el RIF de la empresa (agente de retención). Configúralo en Maestros → Parámetros.', { type: 'error' })
        return
      }
      const contenido = construirTxtRetencionesIva(this.retencionesIva, {
        rifAgente: this.empresa.rif
      })
      const nombre = nombreArchivoTxt(this.retencionesIva)
      descargarTxt(nombre, contenido)
      showToast(`Archivo TXT generado: ${nombre}`)
    },

    // ---- F-02: reporte total de retenciones de ISLR en formato XML ----
    generarXml() {
      if (!this.retencionesIslr.length) {
        showToast('No hay retenciones de ISLR para generar en el período seleccionado.', { type: 'warning' })
        return
      }
      // Sin el RIF del agente el portal rechaza el archivo completo.
      if (!String(this.empresa.rif || '').trim()) {
        showToast('Falta el RIF de la empresa (agente de retención). Configúralo en Maestros → Parámetros.', { type: 'error' })
        return
      }
      const contenido = construirXmlRetencionesIslr(this.retencionesIslr, this.empresa)
      const nombre = nombreArchivoXml(this.retencionesIslr)
      descargarXml(nombre, contenido)
      showToast(`Archivo XML generado: ${nombre}`)
    },

    // ---- F-04: desplegar el comprobante desde el número del listado ----
    async abrirComprobante(r, tipo) {
      this.comprobante = { visible: true, tipo, datos: { ...r } }
      this.proveedorComprobante = null
      // Dirección fiscal y teléfono del sujeto retenido (campos 8 y 9
      // del comprobante oficial de IVA).
      try {
        const p = await buscarProveedor(r.rifRetenido)
        if (this.comprobante.visible) this.proveedorComprobante = p
      } catch {
        // Sin maestro: el comprobante se emite con los datos disponibles.
      }
    },
    cerrarComprobante() {
      this.comprobante = { visible: false, tipo: 'iva', datos: {} }
      this.proveedorComprobante = null
    },

    // Abre el comprobante que vino en la ruta (?comprobante=...).
    async abrirPorComprobante() {
      const query = (this.$route && this.$route.query) || {}
      const comp = String(query.comprobante || '').trim()
      if (!comp) return
      await this.$nextTick()
      const fila = this.lineas.find((r) => {
        const num = String(r.comprobante || r.numeroComprobante || '').trim()
        return num === comp
      })
      if (fila) this.abrirComprobante(fila, fila.tipo)
    },
    // Contexto compartido por los dos comprobantes: datos fiscales de
    // Parámetros + logo/firma/sello de la empresa activa + maestro del
    // proveedor.
    contextoComprobante() {
      const activa = empresaActiva() || {}
      return {
        empresa: {
          razonSocial: this.empresa.razonSocial,
          rif: this.empresa.rif,
          direccion: this.empresa.direccion,
          logo: activa.logo,
          firma: activa.firma,
          sello: activa.sello
        },
        proveedor: this.proveedorComprobante || {},
        porcentajeContribucion: this.porcentajeContribucion
      }
    },
    htmlComprobante() {
      const ctx = this.contextoComprobante()
      return this.comprobante.tipo === 'iva'
        ? htmlComprobanteIva(this.comprobante.datos || {}, ctx)
        : htmlComprobanteIslr(this.comprobante.datos || {}, ctx)
    },
    // La hoja oficial mide 842 pt de ancho: si el recuadro es mas
    // angosto, se encoge completa (sin cortarla a la derecha) y el
    // alto del recuadro se ajusta a la hoja ya escalada.
    ajustarVistaComprobante(evento) {
      const marco = evento && evento.target
      const doc = marco && marco.contentDocument
      const hoja = doc && doc.querySelector('.hoja')
      if (!marco || !hoja) return
      const escala = Math.min(1, (marco.clientWidth || 842) / 842)
      hoja.style.transformOrigin = 'top left'
      hoja.style.transform = escala < 1 ? 'scale(' + escala + ')' : ''
      marco.style.height = Math.ceil(hoja.offsetHeight * escala) + 4 + 'px'
    },
    imprimirComprobante() {
      const w = window.open('', '_blank')
      if (!w) {
        showToast('El navegador bloqueó la ventana de impresión.', { type: 'warning' })
        return
      }
      w.document.write(this.htmlComprobante())
      w.document.close()
      w.focus()
      setTimeout(() => w.print(), 300)
    },
    // PDF directo: se dibuja la hoja oficial (SVG) en un lienzo a
    // alta resolucion y se descarga como .pdf A4 apaisado, sin pasar
    // por el dialogo de impresion. Si algo falla, se abre la vista
    // de impresion como respaldo (alli tambien se puede guardar).
    async descargarPdfComprobante() {
      const d = this.comprobante.datos || {}
      const esIva = this.comprobante.tipo === 'iva'
      const nombre =
        'comprobante-' + (esIva ? 'iva' : 'islr') + '-' +
        (d.comprobante || d.numeroComprobante || 'sin-numero') + '.pdf'
      try {
        const html = this.htmlComprobante()
        const svg = html.slice(html.indexOf('<svg'), html.indexOf('</svg>') + 6)
        const altoHoja = Number((svg.match(/viewBox="0 0 842 ([\d.]+)"/) || [])[1]) || 595
        const factor = 3
        const svgGrande = svg.replace(
          'width="842" height="' + altoHoja + '"',
          'width="' + 842 * factor + '" height="' + Math.round(altoHoja * factor) + '"'
        )
        const url = URL.createObjectURL(
          new Blob([svgGrande], { type: 'image/svg+xml;charset=utf-8' })
        )
        try {
          const imagen = await new Promise((resolve, reject) => {
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = reject
            img.src = url
          })
          const lienzo = document.createElement('canvas')
          lienzo.width = imagen.naturalWidth || 842 * factor
          lienzo.height = imagen.naturalHeight || Math.round(altoHoja * factor)
          const ctx = lienzo.getContext('2d')
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, lienzo.width, lienzo.height)
          ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
          const dataUrl = lienzo.toDataURL('image/jpeg', 0.92)
          const binario = atob(dataUrl.split(',')[1] || '')
          const bytes = new Uint8Array(binario.length)
          for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
          const pdf = construirPdfImagen(bytes, lienzo.width, lienzo.height, altoHoja)
          const blob = new Blob([pdf], { type: 'application/pdf' })
          const enlace = document.createElement('a')
          enlace.href = URL.createObjectURL(blob)
          enlace.download = nombre
          document.body.appendChild(enlace)
          enlace.click()
          enlace.remove()
          setTimeout(() => URL.revokeObjectURL(enlace.href), 2000)
          showToast('PDF generado: ' + nombre)
        } finally {
          URL.revokeObjectURL(url)
        }
      } catch {
        showToast('No se pudo generar el PDF directo; se abre la vista de impresion.', { type: 'warning' })
        this.imprimirComprobante()
      }
    },
    descargarExcelComprobante() {
      const d = this.comprobante.datos || {}
      const esIva = this.comprobante.tipo === 'iva'
      const encabezados = esIva
        ? ['Campo', 'Valor']
        : ['Campo', 'Valor']
      const filas = esIva
        ? [
            ['Fecha emisión', this.fechaMostrar(d.fechaFactura)],
            ['Fecha declaración', this.fechaMostrar(d.fechaDeclaracion)],
            ['Proveedor', d.nombreRetenido || ''],
            ['RIF', d.rifRetenido || ''],
            ['Base imponible', d.baseImponible],
            ['IVA', d.iva],
            ['Retención', d.retencion],
            ['Comprobante', d.comprobante || '']
          ]
        : [
            ['Fecha factura', this.fechaMostrar(d.fechaFactura)],
            ['Fecha declaración', this.fechaMostrar(d.fechaDeclaracion)],
            ['Proveedor', d.nombreRetenido || ''],
            ['RIF', d.rifRetenido || ''],
            ['N° factura', d.numeroFactura || ''],
            ['N° control', d.numeroControl || ''],
            ['Concepto', d.conceptoNombre || d.conceptoCodigo || ''],
            ['Base imponible', d.baseImponible],
            ['Porcentaje', d.porcentaje],
            ['Retención', d.montoRetenido],
            ['Comprobante', d.numeroComprobante || '']
          ]

      const csv = [encabezados, ...filas]
        .map((fila) =>
          fila
            .map((c) => {
              const s = String(c == null ? '' : c)
              return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
            })
            .join(';')
        )
        .join('\r\n')

      const nombre = `comprobante-${esIva ? 'iva' : 'islr'}-${d.comprobante || d.numeroComprobante || 'sin-numero'}.csv`
      descargarCsv(nombre, csv, 'Comprobante exportado a Excel (CSV).')
    },
    imprimir() {
      if (!this.filtradas.length) {
        showToast('No hay retenciones para imprimir con los filtros actuales.', { type: 'warning' })
        return
      }
      imprimirReporte({
        titulo: 'RETENCIONES IVA E ISLR',
        subtitulo: `Desde: ${this.filtros.desde || 'inicio'} · Hasta: ${this.filtros.hasta || 'última fecha'}`,
        resumen: [
          { label: 'Retenciones IVA', valor: this.dinero(this.retencionesIva.reduce((s, r) => s + Number(r.retencion || 0), 0)) },
          { label: 'Retenciones ISLR', valor: this.dinero(this.retencionesIslr.reduce((s, r) => s + Number(r.montoRetenido || 0), 0)) },
          { label: 'Comprobantes IVA', valor: String(this.retencionesIva.length) },
          { label: 'Comprobantes ISLR', valor: String(this.retencionesIslr.length) }
        ],
        encabezados: ['Tipo', 'Fecha decl.', 'Proveedor', 'RIF', 'Base', 'Retención', 'Comprobante'],
        filas: this.filtradas.map((r) => [
          r.tipo === 'iva' ? 'IVA' : 'ISLR',
          this.fechaMostrar(r.fechaDeclaracion),
          r.nombreRetenido || '—',
          r.rifRetenido || '—',
          { valor: this.dinero(r.tipo === 'iva' ? r.baseImponible : r.baseImponible), numero: true },
          { valor: this.dinero(r.tipo === 'iva' ? r.retencion : r.montoRetenido), numero: true },
          r.tipo === 'iva' ? r.comprobante : r.numeroComprobante
        ]),
        nota: 'Reporte de retenciones con destino al portal del SENIAT. El formato de los archivos TXT/XML debe confirmarse con el cliente antes de declarar.'
      })
    }
  }
}
</script>

<style scoped>
.ret-view { display: flex; flex-direction: column; gap: 16px; }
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
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--background);
  color: var(--text);
  font-size: 0.86rem;
}
.atajos { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
.atajos-label { font-size: 0.78rem; color: var(--text-secondary); }
.resultado { margin-left: auto; font-size: 0.78rem; color: var(--text-secondary); }
.btn {
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}
.btn:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-primary:hover:not(:disabled) { background: var(--primary-dark); color: #fff; }
.btn-small { padding: 4px 9px; font-size: 0.76rem; }
.tabs { display: flex; gap: 6px; margin-bottom: 14px; border-bottom: 1px solid var(--border); padding-bottom: 10px; }
.tab {
  padding: 6px 14px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.tab.activa { background: #7c3aed; border-color: #7c3aed; color: #fff; }
.table-scroll { overflow-x: auto; }
.ret-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
.ret-table th, .ret-table td { padding: 8px 9px; border-bottom: 1px solid var(--border); text-align: left; }
.ret-table th { background: var(--background); font-size: 0.76rem; color: var(--text-secondary); }
.ret-table .num { text-align: right; font-variant-numeric: tabular-nums; }
.fuerte { font-weight: 700; }
.mono { font-family: Consolas, monospace; font-size: 0.82rem; }
.link-comprobante {
  background: none;
  border: none;
  padding: 0;
  color: var(--primary);
  font-family: Consolas, monospace;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
}
.link-comprobante:hover { color: var(--primary-dark); }
.empty-state { text-align: center; color: var(--text-secondary); padding: 30px 12px; font-size: 0.88rem; }
.nota { font-size: 0.76rem; color: var(--text-secondary); line-height: 1.5; margin: 0; }

.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,.55);
  display: flex; align-items: center; justify-content: center;
  padding: 16px; z-index: 1000;
}
.modal {
  background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow);
  max-width: 560px; width: 100%; max-height: 90vh; overflow: auto;
}
.modal-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 1px solid var(--border);
}
.modal-head h3 { margin: 0; font-size: 0.98rem; }
.icon-btn {
  background: none; border: none; font-size: 1rem; cursor: pointer; color: var(--text-secondary);
  padding: 4px 8px; border-radius: 6px;
}
.icon-btn:hover { background: var(--background); color: var(--text); }
.modal-body { padding: 16px; }
.modal-comprobante { max-width: 980px; }
.comprobante-preview {
  display: block; width: 100%; height: 640px;
  border: 1px solid var(--border); background: #fff;
}
.empresa { text-align: center; margin-bottom: 16px; display: flex; flex-direction: column; gap: 3px; }
.empresa strong { font-size: 0.98rem; }
.empresa span { font-size: 0.8rem; color: var(--text-secondary); }
.detalle { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
.detalle th, .detalle td { border: 1px solid var(--border); padding: 7px 9px; text-align: left; }
.detalle th { background: var(--background); width: 42%; font-weight: 600; }
.nota-modal {
  font-size: 0.68rem; color: var(--text-secondary); line-height: 1.5;
  margin-top: 14px; border-top: 1px solid var(--border); padding-top: 10px;
}
.modal-actions {
  display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end;
  padding: 12px 16px; border-top: 1px solid var(--border);
}
@media (max-width: 700px) {
  .filtros-grid { grid-template-columns: 1fr; }
  .resultado { margin-left: 0; width: 100%; }
}
</style>
