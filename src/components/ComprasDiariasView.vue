<template>
  <div class="cd-view">
    <!-- ===================== LISTADO ===================== -->
    <template v-if="!editando">
      <ReportHeader
        title="Compras diarias"
        icon="&#128722;"
        badge="Registro · Libro de Compras"
        accent="#d97706"
        subtitle="Registro de facturas de compras, NC, ND y exportación. Al guardar se generan retenciones IVA/ISLR automáticamente."
      >
        <template #actions>
          <button class="btn" :disabled="cargando" @click="cargar">Ver (F5)</button>
          <button class="btn" :disabled="!seleccionado" @click="imprimir('iva')">Imprimir IVA (F6)</button>
          <button class="btn" :disabled="!seleccionado" @click="descargarPdf('iva')">PDF IVA</button>
          <button v-if="puedeExportar" class="btn" :disabled="cargando" @click="exportarExcel">Exportar Excel (F7)</button>
          <button class="btn btn-primary" @click="nuevo">+ Nuevo</button>
        </template>
      </ReportHeader>

      <div class="card">
        <div class="filtros">
          <div class="filtro">
            <label>Almacén</label>
            <select v-model="filtros.almacen" class="input">
              <option value="">Seleccione</option>
              <option v-for="a in almacenes" :key="a" :value="a">{{ a }}</option>
            </select>
          </div>
          <div class="filtro">
            <label>Desde</label>
            <input v-model="filtros.desde" class="input" type="date" />
          </div>
          <div class="filtro">
            <label>Hasta</label>
            <input v-model="filtros.hasta" class="input" type="date" />
          </div>
          <div class="filtro">
            <label>Tipo Doc.</label>
            <select v-model="filtros.tipoDocumento" class="input">
              <option value="">Todos</option>
              <option v-for="t in tiposDocumento" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
          </div>
          <div class="filtro">
            <label>Status</label>
            <select v-model="filtros.status" class="input">
              <option value="">Todos</option>
              <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="filtro filtro-buscar">
            <label>Buscar</label>
            <input v-model="filtros.busqueda" class="input" type="search" placeholder="Factura, control, RIF, proveedor…" />
          </div>
        </div>

        <div class="toolbar">
          <span class="count">{{ filtrados.length }} de {{ documentos.length }} documentos</span>
          <span v-if="origen === 'local'" class="sync-tag pendiente" title="La API no responde: se muestran los datos guardados en este equipo">
            Modo local
          </span>
          <button class="btn btn-small" :disabled="!filtrados.length" @click="procesarPendientes">Procesar</button>
          <button class="btn btn-small" @click="recalcularTodo">Re-Calcular</button>
        </div>

        <div v-if="filtrados.length" class="table-scroll">
          <table class="cd-table">
            <thead>
              <tr>
                <th>Serie</th>
                <th>Número</th>
                <th>Control</th>
                <th>Proveedor</th>
                <th>RIF</th>
                <th>Tipo</th>
                <th>Status</th>
                <th>Condición</th>
                <th>Fecha Vence</th>
                <th class="num">Total</th>
                <th>IVA</th>
                <th>Ret. IVA</th>
                <th>Ret. ISLR</th>
                <th>Inventario</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="d in filtrados"
                :key="d.uid"
                :class="{ selected: seleccionado && seleccionado.uid === d.uid, 'negativo': esNegativo(d) }"
                @click="seleccionado = d"
              >
                <td class="mono">{{ serie(d) }}</td>
                <td class="mono fuerte">{{ d.nroFactura || '—' }}</td>
                <td class="mono">{{ d.nroControl || '—' }}</td>
                <td>{{ d.nombreRazon || '—' }}</td>
                <td class="mono">{{ d.rif || '—' }}</td>
                <td><span class="pill tipo-pill">{{ tipoLabel(d) }}</span></td>
                <td><span class="pill">{{ d.estado || 'VALIDADO' }}</span></td>
                <td>{{ d.condicion || '—' }}</td>
                <td>{{ fechaMostrar(payloadDe(d).fechaVence || d.fecha) }}</td>
                <td class="num" :class="{ 'rojo': esNegativo(d) }">{{ signoTotal(d) }}{{ dinero(Math.abs(d.totalComprasIVA)) }}</td>
                <td class="num">{{ dinero(payloadDe(d).totales?.iva || 0) }}</td>
                <td class="num">{{ dinero(d.retIVA || 0) }}</td>
                <td class="num">{{ dinero(payloadDe(d).retenciones?.retIslr || 0) }}</td>
                <td>{{ payloadDe(d).inventario ? 'Verificado' : 'No Registrado' }}</td>
                <td class="row-actions">
                  <button class="btn btn-small" @click.stop="abrir(d)">Ver</button>
                  <button v-if="canDelete" class="btn btn-small btn-danger" @click.stop="eliminar(d)">Eliminar</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="empty-state">
          <p v-if="cargando">Cargando facturas…</p>
          <p v-else-if="documentos.length">No hay facturas que coincidan con los filtros.</p>
          <p v-else>
            No hay facturas registradas. Pulsa «+ Nuevo» para abrir la ficha.
          </p>
        </div>

        <div v-if="resumen.total" class="resumen">
          <span>Total compras: <strong>{{ dinero(resumen.total) }}</strong></span>
          <span>Base imponible: <strong>{{ dinero(resumen.base) }}</strong></span>
          <span>Ret. IVA: <strong>{{ dinero(resumen.retIva) }}</strong></span>
          <span>Ret. ISLR: <strong>{{ dinero(resumen.retIslr) }}</strong></span>
        </div>
      </div>
    </template>

    <!-- ===================== FICHA ===================== -->
    <template v-else>
      <div class="cd-head">
        <div>
          <h2>{{ esNuevo ? 'Nueva factura de compra' : 'Modificar factura de compra' }}</h2>
          <p class="sub">
            {{ esNuevo ? 'Ficha nueva' : `${proveedorLabel} · Factura ${factura.nroFactura || '—'}` }}
            · fecha de declaración = fecha de las retenciones
          </p>
        </div>
        <div class="head-actions">
          <button class="btn btn-volver" :disabled="guardando" @click="volver">
            &#8592; Volver a Compras diarias
          </button>
        </div>
      </div>

      <div class="card ficha">
        <!-- Barra de ACCIONES de la ficha. La creación de facturas
             vive en «+ Nuevo» del listado y las secciones de la
             ficha solo en .tabs (antes estaban duplicadas aquí). -->
        <div class="ficha-toolbar">
          <button class="btn btn-primary" :disabled="guardando" @click="guardar">
            {{ guardando ? 'Guardando…' : 'Guardar(F2)' }}
          </button>
          <button class="btn btn-danger" :disabled="guardando || esNuevo" @click="eliminarFactura">Eliminar(F11)</button>
          <button class="btn" :disabled="guardando" @click="cancelar">Cancelar(F12)</button>
        </div>

        <!-- Única navegación de secciones (fuente: computed pestañas) -->
        <div class="tabs">
          <button
            v-for="t in pestañas"
            :key="t.id"
            type="button"
            class="tab"
            :class="{ active: tab === t.id }"
            @click="tab = t.id"
          >{{ t.label }}</button>
        </div>

        <div class="ficha-cuerpo">
          <div class="ficha-principal">
            <!-- ---------- Validación (NUEVA - primera pestaña) ---------- -->
            <div v-if="tab === 'validacion'" class="tab-body">
              <ValidacionPanel :factura="factura" :parametros="parametros" :dinero="dinero" />
            </div>

            <!-- ---------- Encabezado ---------- -->
            <div v-else-if="tab === 'encabezado'" class="tab-body">
              <div class="grid">
                <!-- Imagen/Escaneo (NUEVO) -->
                <div class="field field-wide" style="grid-column: 1 / -1">
                  <label>Imagen / Escaneo de la factura</label>
                  <div class="imagen-preview">
                    <img v-if="factura.documentoDigital" :src="factura.documentoDigital" alt="Escaneo factura" @error="onImagenError" />
                    <div v-else class="imagen-placeholder">
                      <input type="file" accept="image/*,.pdf" @change="onImagenChange" style="display:none" ref="fileInput" />
                      <button class="btn" type="button" @click="$refs.fileInput.click()">Seleccionar imagen / PDF</button>
                      <span class="muted">Formatos: JPG, PNG, PDF. Se guarda como DataURL en el registro.</span>
                    </div>
                  </div>
                </div>

                <div class="field field-wide">
                  <label>Proveedor</label>
                  <div class="con-row">
                    <input :value="proveedorCodigo" class="input mono codigo-prov" readonly />
                    <input :value="factura.proveedorNombre" class="input" readonly placeholder="Seleccione un proveedor" />
                    <button class="btn" type="button" @click="abrirProveedores">Aceptar</button>
                  </div>
                </div>

                <div class="field">
                  <label>Fecha Emisión</label>
                  <input v-model="factura.fechaEmision" class="input" type="date" />
                </div>
                <div class="field">
                  <label>Fecha Vence</label>
                  <input v-model="factura.fechaVence" class="input" type="date" />
                </div>
                <div class="field">
                  <label>Fecha Declaración</label>
                  <input v-model="factura.fechaDeclaracion" class="input" type="date" />
                </div>
                <div class="field">
                  <label>Fecha Comprobante (editable)</label>
                  <input v-model="factura.fechaComprobante" class="input" type="date" />
                </div>
                <div class="field">
                  <label>Status</label>
                  <select v-model="factura.status" class="input">
                    <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
                  </select>
                </div>

                <div class="field">
                  <label>Tipo Documento</label>
                  <div class="con-row">
                    <select v-model="factura.tipoDocumento" class="input tipo-doc" @change="onTipoDocumentoChange">
                      <option v-for="t in tiposDocumento" :key="t.value" :value="t.value">{{ t.label }}</option>
                    </select>
                    <input v-model="factura.nroFactura" class="input" />
                  </div>
                </div>
                <div class="field">
                  <label>Doc. Aplica (NC/ND)</label>
                  <input v-model="factura.docAplica" class="input" placeholder="Número de factura a la que afecta la NC/ND" />
                </div>
                <div class="field">
                  <label>Nro. Control</label>
                  <input v-model="factura.nroControl" class="input mono" @change="normalizarControlFactura" />
                </div>
                <div class="field">
                  <label>Obras / Centro de Costo</label>
                  <select v-model="factura.obras" class="input">
                    <option value="">Seleccione</option>
                    <option v-for="o in obrasOpciones" :key="o" :value="o">{{ o }}</option>
                  </select>
                </div>

                <div class="field field-wide checks">
                  <label class="check-line">
                    <input v-model="factura.creditoFiscalNoDeducible" type="checkbox" />
                    Crédito fiscal no deducible
                  </label>
                  <label class="check-line">
                    <input v-model="factura.importacion" type="checkbox" />
                    Importación
                  </label>
                  <label class="check-line">
                    <input v-model="factura.esExportacion" type="checkbox" />
                    Factura de Exportación
                  </label>
                </div>

                <div class="field field-wide">
                  <label>Dirección</label>
                  <input v-model="factura.direccion" class="input" />
                </div>
                <div class="field field-wide">
                  <label>Dirección Fiscal (proveedor)</label>
                  <input v-model="factura.direccionFiscal" class="input" placeholder="Dirección fiscal del proveedor para comprobantes" />
                </div>
                <div class="field field-wide">
                  <label>Comentarios</label>
                  <input v-model="factura.comentarios" class="input" />
                </div>
                <!-- Punto 11: notas libres que viajan con el documento -->
                <div class="field field-wide">
                  <label>Observaciones</label>
                  <input v-model="factura.observaciones" class="input" placeholder="Marca, modelo, año del activo u otras notas…" />
                </div>
                <div class="field">
                  <label>Requisición</label>
                  <input v-model="factura.requisicion" class="input" />
                </div>
                <div class="field">
                  <label>Fletes y Otros gastos</label>
                  <input v-model.number="factura.fletesOtrosGastos" class="input" type="number" min="0" step="0.01" />
                </div>
                <div class="field">
                  <label>Expediente</label>
                  <input v-model="factura.expediente" class="input" />
                </div>
                <div class="field">
                  <label>Documento Digital (ruta/archivo)</label>
                  <input v-model="factura.documentoDigital" class="input" placeholder="Ruta o nombre del archivo (se autocompleta al subir imagen)" />
                </div>
                <div class="field">
                  <label>Almacén</label>
                  <select v-model="factura.almacen" class="input">
                    <option value="">Seleccione</option>
                    <option v-for="a in almacenes" :key="a" :value="a">{{ a }}</option>
                  </select>
                </div>
                <div class="field">
                  <label>Cuenta contable (C.C Compra)</label>
                  <div class="con-row">
                    <input :value="factura.codigoCuenta" class="input mono" readonly />
                    <button class="btn" type="button" @click="abrirCuentas">Seleccione…</button>
                  </div>
                </div>

                <!-- Motor de reglas -->
                <div class="field" style="grid-column: 1 / -1">
                  <SugerenciaCuenta
                    :sugerencia="sugerencia"
                    :cuentas="cuentas"
                    @aplicar="aplicarSugerencia"
                    @descartar="descartarSugerencia"
                  />
                </div>
              </div>
            </div>

            <!-- ---------- Detalles (con Triple IVA) ---------- -->
            <div v-else-if="tab === 'detalles'" class="tab-body">
              <div class="det-toolbar">
                <button class="btn" type="button" @click="abrirArticulos">Importar</button>
                <button class="btn" type="button" @click="agregarLinea">+ Línea</button>
                <span class="muted">Los códigos vienen del maestro Compras → Articulos. Alícuotas por línea: 0, 8, 16, 31%.</span>
              </div>
              <div class="table-scroll">
                <table class="lineas-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Descripción</th>
                      <th class="num">Cant.</th>
                      <th class="num">Precio</th>
                      <th>Tipo</th>
                      <th class="num">IVA %</th>
                      <th class="num">SubTotal</th>
                      <th class="num">IVA</th>
                      <th class="num">Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(l, i) in factura.detalles" :key="i">
                      <td><input v-model="l.codigo" class="input cell mono" /></td>
                      <td><input v-model="l.descripcion" class="input cell" /></td>
                      <td><input v-model.number="l.cantidad" class="input cell num" type="number" min="0" step="0.01" /></td>
                      <td><input v-model.number="l.precio" class="input cell num" type="number" min="0" step="0.01" /></td>
                      <td>
                        <select v-model="l.tipo" class="input cell">
                          <option>Producto</option>
                          <option>Servicio</option>
                        </select>
                      </td>
                      <td>
                        <select v-model.number="l.alicuotaIVA" class="input cell num" @change="actualizarValidacion">
                          <option v-for="a in alicuotas" :key="a" :value="a">{{ a }}%</option>
                        </select>
                      </td>
                      <td class="num">{{ dinero(lineas[i].subTotal) }}</td>
                      <td class="num">{{ dinero(lineas[i].montoIva) }}</td>
                      <td class="num fuerte">{{ dinero(lineas[i].total) }}</td>
                      <td><button class="btn btn-small btn-danger" type="button" @click="quitarLinea(i)">×</button></td>
                    </tr>
                    <tr v-if="!factura.detalles.length">
                      <td colspan="10" class="sin-lineas">Sin líneas. Pulsa «Importar» para traer artículos o «+ Línea».</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Triple IVA: Resumen por alícuota -->
              <div v-if="ivaDesglose.length" class="triple-iva-resumen">
                <h4>Triple IVA — Desglose por alícuota</h4>
                <table class="mini-table">
                  <thead><tr><th>Alícuota</th><th class="num">Base</th><th class="num">IVA</th></tr></thead>
                  <tbody>
                    <tr v-for="d in ivaDesglose" :key="d.alicuota">
                      <td>{{ d.alicuota }}%</td>
                      <td class="num">{{ dinero(d.base) }}</td>
                      <td class="num">{{ dinero(d.iva) }}</td>
                    </tr>
                    <tr class="total">
                      <td><strong>Total</strong></td>
                      <td class="num"><strong>{{ dinero(totales.baseImponible) }}</strong></td>
                      <td class="num"><strong>{{ dinero(totales.iva) }}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- ---------- Retenciones (con montos explícitos) ---------- -->
            <div v-else-if="tab === 'retenciones'" class="tab-body">
              <div class="ret-tabla">
                <div class="ret-row enc">
                  <span>Tipo</span><span>Concepto</span><span class="num">Base</span>
                  <span class="num">% IVA</span><span class="num">% Contrib.</span><span class="num">Ret. IVA Calculada</span><span>Fecha</span><span>Comprobante</span><span></span>
                </div>
                <div class="ret-row">
                  <span><strong>Ret. IVA</strong></span>
                  <span>RETENCIÓN IVA {{ factura.porcentajeContribucion }}%</span>
                  <span class="num">{{ dinero(retenciones.baseIva) }}</span>
                  <span class="num">{{ retenciones.alicuota }}%</span>
                  <span class="num">{{ factura.porcentajeContribucion }}%</span>
                  <span class="num fuerte">{{ dinero(retenciones.retIva) }}</span>
                  <span>{{ fechaMostrar(retenciones.fechaRetencion) }}</span>
                  <span class="mono">{{ retenciones.comprobanteIVA }}</span>
                  <span class="ret-actions">
                    <button class="btn btn-small" @click="actualizarComprobantes">Actualiza</button>
                    <button class="btn btn-small" @click="imprimir('iva')">Imprimir</button>
                    <button class="btn btn-small" @click="descargarPdf('iva')">PDF</button>
                  </span>
                </div>
                <div v-if="retenciones.ivaDesglose.length" class="ret-row iva-desglose">
                  <span>Detalle IVA</span>
                  <span>{{ retenciones.ivaDesglose.map(d => `${d.alicuota}%: B${dinero(d.base)} I${dinero(d.iva)}`).join(' | ') }}</span>
                  <span class="num"></span><span class="num"></span><span class="num"></span><span class="num"></span><span></span><span></span><span></span>
                </div>
                <div class="ret-row">
                  <span><strong>Ret. ISLR</strong></span>
                  <span>{{ retenciones.detalleIslr ? retenciones.detalleIslr.nombre : 'Sin concepto ISLR' }}</span>
                  <span class="num">{{ dinero(totales.baseImponible) }}</span>
                  <span class="num">{{ retenciones.detalleIslr ? retenciones.detalleIslr.porcentaje : 0 }}%</span>
                  <span class="num">{{ retenciones.detalleIslr ? retenciones.detalleIslr.sustraendoUt : 0 }} UT</span>
                  <span class="num fuerte">{{ dinero(retenciones.retIslr) }}</span>
                  <span>{{ fechaMostrar(retenciones.fechaRetencion) }}</span>
                  <span class="mono">{{ retenciones.comprobanteISLR }}</span>
                  <span class="ret-actions">
                    <button class="btn btn-small" @click="tab = 'islr'">Concepto</button>
                    <button class="btn btn-small" @click="imprimir('islr')">Imprimir</button>
                    <button class="btn btn-small" @click="descargarPdf('islr')">PDF</button>
                  </span>
                </div>
              </div>

              <!-- Ret ISLR Adicionales (Ret ISLR 2, 3...) -->
              <div v-if="retenciones.retIslrAdicionales.length" class="ret-adicionales">
                <h4>Retenciones ISLR Adicionales (Ret ISLR 2, 3...)</h4>
                <table class="mini-table">
                  <thead><tr><th>Concepto</th><th>Base</th><th>%</th><th>Sustraendo (UT)</th><th class="num">Monto</th></tr></thead>
                  <tbody>
                    <tr v-for="(r, i) in retenciones.retIslrAdicionales" :key="i">
                      <td>{{ r.nombre }} ({{ r.codigo }})</td>
                      <td>{{ dinero(r.base) }}</td>
                      <td>{{ r.porcentaje }}%</td>
                      <td>{{ r.sustraendoUt }} UT</td>
                      <td class="num">{{ dinero(r.monto) }}</td>
                    </tr>
                    <tr class="total">
                      <td><strong>Subtotal Adicionales</strong></td>
                      <td></td><td></td><td></td>
                      <td class="num"><strong>{{ dinero(retenciones.retIslrAdicionales.reduce((s,r)=>s+r.monto,0)) }}</strong></td>
                    </tr>
                    <tr class="total">
                      <td><strong>Total ISLR (Principal + Adicionales)</strong></td>
                      <td></td><td></td><td></td>
                      <td class="num"><strong>{{ dinero(retenciones.retIslr) }}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p class="nota-legal">
                LA CONDICIÓN DE ESTE CONTRIBUYENTE REQUIERE LA RETENCIÓN DEL
                {{ factura.porcentajeContribucion }}% DEL IMPUESTO CAUSADO, SALVO QUE INCURRA…
              </p>
              <p class="muted">{{ parametros.empresa && parametros.empresa.razonSocial }}</p>
            </div>

            <!-- ---------- ISLR (con carga manual Ret ISLR 2) ---------- -->
            <div v-else-if="tab === 'islr'" class="tab-body">
              <div class="grid">
                <div class="field field-wide">
                  <label>Concepto de retención ISLR (Principal)</label>
                  <select v-model="factura.conceptoIslr" class="input" @change="actualizarValidacion">
                    <option value="">Sin retención ISLR</option>
                    <option v-for="c in conceptos" :key="c.codigo" :value="c.codigo">
                      {{ c.codigo }} — {{ c.nombre }} ({{ c.porcentaje }}%)
                    </option>
                  </select>
                </div>
                <div class="field"><label>Porcentaje</label><input :value="conceptoSeleccionado ? conceptoSeleccionado.porcentaje : 0" class="input" readonly /></div>
                <div class="field"><label>Sustraendo (UT)</label><input :value="conceptoSeleccionado ? conceptoSeleccionado.sustraendoUt : 0" class="input" readonly /></div>
                <div class="field"><label>Base mínima (UT)</label><input :value="conceptoSeleccionado ? conceptoSeleccionado.baseMinimaUt : 0" class="input" readonly /></div>
                <div class="field"><label>Unidad Tributaria (UT)</label><input v-model.number="unidadTributaria" class="input" type="number" min="0" step="0.01" @input="actualizarValidacion" /></div>
                <div class="field"><label>Base imponible</label><input :value="totales.baseImponible" class="input" readonly /></div>
                <div class="field"><label>Retención ISLR Principal</label><input :value="retenciones.retIslrPrincipal" class="input fuerte" readonly /></div>
                <div class="field"><label>Comprobante ISLR</label><input :value="retenciones.comprobanteISLR" class="input mono" readonly /></div>
                <div class="field"><label>Fecha retención</label><input :value="retenciones.fechaRetencion" class="input" readonly /></div>
              </div>

              <p v-if="!unidadTributaria" class="aviso">
                La UT está en 0. Configúrala en Maestros → Parámetros para calcular la retención ISLR.
              </p>
              <p class="muted">
                Fórmula: (base × porcentaje / 100) − (sustraendo × UT). La fecha de declaración
                debe ser igual a la fecha de las retenciones (manual 1.3.1.3).
              </p>

              <!-- Carga manual Ret ISLR 2, 3... -->
              <div class="islr-manual-section">
                <h4>Retenciones ISLR Adicionales (Ret ISLR 2, 3... — Carga Manual)</h4>
                <p class="muted">Para retenciones de trabajadores u otros conceptos no vinculados a la factura principal.</p>
                <div class="grid" style="grid-template-columns: repeat(4, 1fr); gap: 8px;">
                  <div class="field"><label>Concepto (código SENIAT)</label><input v-model="islrManualNuevo.codigo" class="input" placeholder="Ej: 002" /></div>
                  <div class="field"><label>Nombre</label><input v-model="islrManualNuevo.nombre" class="input" placeholder="Honorarios profesionales" /></div>
                  <div class="field"><label>Base</label><input v-model.number="islrManualNuevo.base" class="input" type="number" min="0" step="0.01" /></div>
                  <div class="field"><label>%</label><input v-model.number="islrManualNuevo.porcentaje" class="input" type="number" min="0" max="100" step="0.01" /></div>
                </div>
                <div class="grid" style="grid-template-columns: repeat(3, 1fr); gap: 8px;">
                  <div class="field"><label>Sustraendo (UT)</label><input v-model.number="islrManualNuevo.sustraendoUt" class="input" type="number" min="0" step="1" /></div>
                  <div class="field"><label>UT actual</label><input :value="unidadTributaria" class="input" readonly /></div>
                  <div class="field"><label>Monto calculado</label><input :value="islrManualCalculado" class="input fuerte" readonly /></div>
                </div>
                <button class="btn" type="button" @click="agregarIslrManual">+ Agregar Ret ISLR Adicional</button>

                <table v-if="factura.retencionesIslrManual.length" class="mini-table">
                  <thead><tr><th>Código</th><th>Nombre</th><th>Base</th><th>%</th><th>Sustraendo UT</th><th class="num">Monto</th><th></th></tr></thead>
                  <tbody>
                    <tr v-for="(r, i) in factura.retencionesIslrManual" :key="i">
                      <td>{{ r.codigo }}</td>
                      <td>{{ r.nombre }}</td>
                      <td>{{ dinero(r.base) }}</td>
                      <td>{{ r.porcentaje }}%</td>
                      <td>{{ r.sustraendoUt }} UT</td>
                      <td class="num">{{ dinero(r.monto || calcularIslrManualMonto(r)) }}</td>
                      <td><button class="btn btn-small btn-danger" @click="quitarIslrManual(i)">×</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- ---------- Inventario ---------- -->
            <div v-else-if="tab === 'inventario'" class="tab-body">
              <div class="det-toolbar">
                <button class="btn" type="button" @click="verificarInventario">Verificar Inventario</button>
                <select v-model="filtroArticulosInventario" class="input filtro-inv">
                  <option value="todos">Todos los Artículos</option>
                  <option value="factura">Solo los artículos de la factura</option>
                </select>
                <span v-if="inventarioVerificado" class="pill ok">Verificado</span>
              </div>
              <div class="table-scroll tabla-inv">
                <table class="art-table">
                  <thead><tr><th>Status</th><th>Código</th><th>Descripción</th><th>Existencia</th><th>Almacén</th><th>Ubicación</th></tr></thead>
                  <tbody>
                    <tr v-for="a in articulosInventario" :key="a.codigo">
                      <td>{{ inventarioVerificado ? 'OK' : '—' }}</td>
                      <td class="mono">{{ a.codigo }}</td>
                      <td>{{ a.nombre }}</td>
                      <td class="num">{{ dinero(a.existencia) }}</td>
                      <td>{{ a.almacenInicial || '—' }}</td>
                      <td>{{ a.presentacionModelo || '—' }}</td>
                    </tr>
                    <tr v-if="!articulosInventario.length">
                      <td colspan="6" class="sin-lineas">No hay artículos para mostrar.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- ---------- Avanzado ---------- -->
            <div v-else class="tab-body">
              <div class="grid">
                <div class="field"><label>Expediente</label><input v-model="factura.expediente" class="input" /></div>
                <div class="field"><label>Nro. Planilla</label><input v-model="factura.nroPlanilla" class="input" /></div>
                <div class="field"><label>Requisición</label><input v-model="factura.requisicion" class="input" /></div>
                <div class="field"><label>Obras</label><input v-model="factura.obras" class="input" /></div>
                <div class="field"><label>Doc. Aplica</label><input v-model="factura.docAplica" class="input" /></div>
                <div class="field"><label>Documento Digital</label><input v-model="factura.documentoDigital" class="input" /></div>
                <div class="field"><label>Condición (CxP)</label><input :value="factura.status" class="input" readonly /></div>
                <div class="field"><label>Origen</label><input value="Compras diarias" class="input" readonly /></div>
                <div class="field field-wide"><label>Comentarios</label><input v-model="factura.comentarios" class="input" /></div>
                <div class="field field-wide"><label>Observaciones</label><input v-model="factura.observaciones" class="input" placeholder="Marca, modelo, año del activo u otras notas…" /></div>
                <div class="field"><label>UID</label><input :value="factura.uid" class="input mono" readonly /></div>
              </div>
            </div>
          </div>

          <!-- ---------- Panel lateral (siempre visible) ---------- -->
          <aside class="panel-retenciones">
            <h3>Totales y Retenciones</h3>
            <div class="totales">
              <div><span>Subtotal</span><strong>{{ dinero(totales.subtotal) }}</strong></div>
              <div><span>Exento</span><strong>{{ dinero(totales.exento) }}</strong></div>
              <div><span>IVA</span><strong>{{ dinero(totales.iva) }}</strong></div>
              <div><span>IVA Adicional</span><strong>{{ dinero(0) }}</strong></div>
              <div class="total"><span>Total General</span><strong>{{ dinero(totales.totalGeneral) }}</strong></div>
              <div class="total"><span>Total General IGTF</span><strong>{{ dinero(totales.igtf) }}</strong></div>
            </div>
            <div class="panel-ret">
              <span class="ret-titulo">Ret. IVA {{ factura.porcentajeContribucion }}%</span>
              <button class="btn btn-small" @click="actualizarComprobantes">Actualiza</button>
              <strong class="mono">{{ retenciones.comprobanteIVA }}</strong>
              <span>{{ dinero(retenciones.retIva) }}</span>
            </div>
            <div class="panel-ret">
              <span class="ret-titulo">Ret. ISLR Total</span>
              <button class="btn btn-small" @click="tab = 'islr'">Concepto</button>
              <strong class="mono">{{ retenciones.comprobanteISLR }}</strong>
              <span>{{ dinero(retenciones.retIslr) }}</span>
            </div>
            <label class="check-line igtf-check">
              <input v-model="factura.aplicarIgtf" type="checkbox" />
              Aplicar IGTF ({{ parametros.tasaIGTF }}%)
            </label>
            <p class="nota-legal corta">
              LA CONDICIÓN DE ESTE CONTRIBUYENTE REQUIERE LA RETENCIÓN DEL
              {{ factura.porcentajeContribucion }}% DEL IMPUESTO CAUSADO, SALVO QUE INCURRA…
            </p>
            <div class="panel-actions">
              <button class="btn btn-small" @click="imprimir('islr')">Imprimir retención ISLR</button>
              <button class="btn btn-small" @click="imprimir('iva')">Imprimir retención IVA</button>
              <button class="btn btn-small" @click="descargarPdf('islr')">PDF ISLR</button>
              <button class="btn btn-small" @click="descargarPdf('iva')">PDF IVA</button>
            </div>
          </aside>
        </div>
      </div>
    </template>

    <!-- ===== Modales de selección ===== -->
    <div v-if="modalProveedores" class="modal-backdrop">
      <div class="modal">
        <h3>Seleccionar proveedor</h3>
        <input v-model="busquedaProveedores" class="input" type="search" placeholder="Nombre, RIF o código…" />
        <div class="modal-list">
          <button
            v-for="(p, i) in proveedoresFiltrados"
            :key="p.rif"
            type="button"
            class="modal-item"
            @click="elegirProveedor(p, i)"
          >
            <span class="mono">{{ p.codigo || codigoProveedor(i) }}</span>
            <span class="mono">{{ p.rif }}</span>
            <span class="fuerte">{{ p.nombre }}</span>
          </button>
          <p v-if="!proveedoresFiltrados.length" class="muted">
            No hay proveedores. Regístralos en Compras → Proveedores.
          </p>
        </div>
        <button class="btn" @click="modalProveedores = false">Cerrar</button>
      </div>
    </div>

    <div v-if="modalArticulos" class="modal-backdrop">
      <div class="modal">
        <h3>Consulta Artículos — Importar</h3>
        <input v-model="busquedaArticulos" class="input" type="search" placeholder="Código o descripción…" />
        <div class="modal-list">
          <button
            v-for="a in articulosFiltrados"
            :key="a.uid || a.codigo"
            type="button"
            class="modal-item"
            @click="importarArticulo(a)"
          >
            <span class="mono">{{ a.codigo }}</span>
            <span class="fuerte">{{ a.nombre }}</span>
            <span>{{ a.tipo }}</span>
            <span class="num">{{ dinero(a.precioVenta) }}</span>
            <span>{{ a.iva || '16%' }}</span>
          </button>
          <p v-if="!articulosFiltrados.length" class="muted">
            No hay artículos. Regístralos en Compras → Articulos.
          </p>
        </div>
        <button class="btn" @click="modalArticulos = false">Cerrar</button>
      </div>
    </div>

    <div v-if="modalCuentas" class="modal-backdrop">
      <div class="modal">
        <h3>Seleccionar cuenta contable</h3>
        <input v-model="busquedaCuentas" class="input" type="search" placeholder="Código o nombre de la cuenta…" />
        <div class="modal-list">
          <button
            v-for="c in cuentasFiltradas"
            :key="c.codigo"
            type="button"
            class="modal-item"
            @click="elegirCuenta(c)"
          >
            <span class="mono">{{ c.codigo }}</span>
            <span class="fuerte">{{ c.nombre }}</span>
          </button>
          <p v-if="!cuentasFiltradas.length" class="muted">No hay cuentas que coincidan.</p>
        </div>
        <button class="btn" @click="modalCuentas = false">Cerrar</button>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import SugerenciaCuenta from './SugerenciaCuenta.vue'
import { showAlert, showConfirm, showToast } from '../utils/dialog.js'
import { canModulo } from '../utils/auth.js'
import { getCuentas, getProveedores } from '../stores/maestrosDb.js'
import { getArticulos } from '../stores/articulosDb.js'
import { generarUid } from '../stores/comprasDb.js'
import { normalizeControlNumber } from '../utils/parse.js'
import { getReglas, guardarRegla, sembrarReglas } from '../stores/reglasCuentasDb.js'
import {
  aprenderDeRegistro,
  contextoDesdeFactura,
  descartarRegla,
  evaluarReglas,
  reglasDesdeHistorial
} from '../services/motorReglas.js'
import { listarDocumentos, guardarDocumento, eliminarDocumentoOffline } from '../services/compras.js'
import { cargarConceptos, resolverConcepto } from '../services/conceptosIslr.js'
import { cargarParametros } from '../services/parametros.js'
import { codigoProveedor, cuentaPredeterminada } from '../services/proveedores.js'
import { cargarAlicuotas, valoresIva } from '../services/alicuotasIva.js'
import {
  TIPOS_DOCUMENTO_COMPRA,
  aDocumentoLibro,
  calcularLinea,
  calcularRetenciones,
  calcularTotales,
  facturaVacia,
  lineaVacia,
  validarFacturaDiaria,
  validarFacturaCompleta,
  agruparIvaPorAlicuota
} from '../services/comprasDiarias.js'
import {
  htmlComprobanteIva,
  htmlComprobanteIslr,
  descargarHtmlComoPdf
} from '../utils/comprobanteRetencion.js'
import { empresaActiva } from '../utils/empresa.js'

// Componente de validación en línea (inline)
const ValidacionPanel = {
  template: `
    <div class="validacion-panel">
      <h4>✓ Validación Automática en Tiempo Real</h4>
      <div v-if="validacion.errores.length" class="val-errors">
        <div class="val-error" v-for="(e, i) in validacion.errores" :key="i">
          <span class="badge error">ERROR</span>
          <span>{{ e.mensaje }}</span>
        </div>
      </div>
      <div v-if="validacion.warnings.length" class="val-warnings">
        <div class="val-warning" v-for="(w, i) in validacion.warnings" :key="i">
          <span class="badge warn">ADVERTENCIA</span>
          <span>{{ w.mensaje }}</span>
        </div>
      </div>
      <div v-if="validacion.valido && !validacion.warnings.length" class="val-ok">
        <span class="badge ok">OK</span>
        <span>La factura pasa todas las validaciones automáticas.</span>
      </div>
      <div class="val-resumen">
        <span>Base: {{ dinero(totales.baseImponible) }}</span>
        <span>IVA: {{ dinero(totales.iva) }}</span>
        <span>Total: {{ dinero(totales.totalGeneral) }}</span>
        <span>Ret. IVA: {{ dinero(retenciones.retIva) }}</span>
        <span>Ret. ISLR: {{ dinero(retenciones.retIslr) }}</span>
      </div>
    </div>
  `,
  props: ['factura', 'parametros', 'dinero'],
  computed: {
    totales() {
      return calcularTotales(this.factura, this.parametros.tasaIGTF)
    },
    retenciones() {
      return calcularRetenciones(this.factura, {
        totales: this.totales,
        unidadTributaria: this.parametros.unidadTributaria || 0,
        conceptos: this.parametros.conceptos || []
      })
    },
    validacion() {
      return validarFacturaCompleta(this.factura, this.parametros)
    }
  }
}

function hoyIso() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export default {
  name: 'ComprasDiariasView',
  components: { ReportHeader, SugerenciaCuenta, ValidacionPanel },
  data() {
    return {
      documentos: [],
      proveedores: [],
      articulos: [],
      cuentas: [],
      reglas: [],
      alicuotasMaestro: [],
      conceptos: [],
      parametros: { empresa: {}, unidadTributaria: 0, tasaIVA: 16, tasaIGTF: 3 },
      unidadTributaria: 0,
      cargando: false,
      guardando: false,
      origen: 'local',
      seleccionado: null,
      filtros: { almacen: '', desde: '', hasta: '', status: '', busqueda: '', tipoDocumento: '' },
      editando: false,
      esNuevo: false,
      factura: facturaVacia(),
      // JSON de la ficha al abrirla: sirve para detectar cambios
      // sin guardar antes de salir (ver cambiosSinGuardar).
      facturaOriginal: '',
      tab: 'validacion', // NUEVO: empezar en validación
      secuencia: 1,
      inventarioVerificado: false,
      filtroArticulosInventario: 'todos',
      modalProveedores: false,
      busquedaProveedores: '',
      modalArticulos: false,
      busquedaArticulos: '',
      modalCuentas: false,
      busquedaCuentas: '',
      // ISLR manual
      islrManualNuevo: { codigo: '', nombre: '', base: 0, porcentaje: 0, sustraendoUt: 0 }
    }
  },
  computed: {
    canDelete() { return canModulo('compras', 'eliminar') },
    // ¿Quedaron cambios en la ficha sin guardar? Se compara el
    // estado actual con el JSON tomado al abrirla (nuevo/abrir).
    // Es perezoso: solo se calcula cuando salirSeguro() lo consulta.
    cambiosSinGuardar() {
      return this.editando && JSON.stringify(this.factura) !== this.facturaOriginal
    },
    puedeExportar() {
      return canModulo('compras', 'exportar')
    },
    pestañas() {
      return [
        { id: 'validacion', label: '✓ Validación' },
        { id: 'encabezado', label: 'Encabezado' },
        { id: 'detalles', label: 'Detalles' },
        { id: 'retenciones', label: 'Retenciones' },
        { id: 'islr', label: 'ISLR' },
        { id: 'inventario', label: 'Inventario' },
        { id: 'avanzado', label: 'Avanzado' }
      ]
    },
    tiposDocumento() { return TIPOS_DOCUMENTO_COMPRA },
    alicuotas() {
      return valoresIva(this.alicuotasMaestro, this.factura.fechaEmision)
    },
    lineas() {
      return (this.factura.detalles || []).map(calcularLinea)
    },
    totales() {
      return calcularTotales(this.factura, this.parametros.tasaIGTF)
    },
    retenciones() {
      return calcularRetenciones(this.factura, {
        totales: this.totales,
        unidadTributaria: this.unidadTributaria,
        conceptos: this.conceptos,
        secuencia: this.secuencia
      })
    },
    conceptoSeleccionado() {
      return resolverConcepto(this.factura.conceptoIslr, this.conceptos) || null
    },
    proveedorCodigo() {
      const i = (this.proveedores || []).findIndex((p) => p.rif === this.factura.proveedorRif)
      return i >= 0 ? (this.proveedores[i].codigo || codigoProveedor(i)) : ''
    },
    proveedorLabel() {
      return this.factura.proveedorNombre
        ? `${this.factura.proveedorNombre} · RIF ${this.factura.proveedorRif}`
        : 'Sin proveedor'
    },
    almacenes() {
      return [...new Set((this.articulos || []).map((a) => a.almacenInicial).filter(Boolean))].sort()
    },
    obrasOpciones() {
      return [...new Set((this.documentos || []).map((d) => this.payloadDe(d).obras).filter(Boolean))].sort()
    },
    statuses() {
      const base = ['PENDIENTE', 'CONTADO', 'CRÉDITO', 'PROCESADO']
      const extra = [...(this.documentos || []).map((d) => d.condicion), ...(this.proveedores || []).map((p) => p.condicion)]
      return [...new Set([...base, ...extra.filter(Boolean)])]
    },
    filtrados() {
      const f = this.filtros
      const q = String(f.busqueda || '').trim().toLowerCase()
      return (this.documentos || [])
        .filter((d) => {
          if (f.almacen && this.payloadDe(d).almacen !== f.almacen) return false
          if (f.desde && (d.fecha || '') < f.desde) return false
          if (f.hasta && (d.fecha || '') > f.hasta) return false
          if (f.status && String(d.condicion || '').trim().toUpperCase() !== String(f.status).trim().toUpperCase()) return false
          if (f.tipoDocumento && (d.tipoDocumento || 'factura') !== f.tipoDocumento) return false
          if (!q) return true
          return [d.nroFactura, d.nroControl, d.rif, d.nombreRazon]
            .some((v) => String(v || '').toLowerCase().includes(q))
        })
        .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
    },
    resumen() {
      const docs = this.filtrados
      return {
        total: docs.reduce((s, d) => s + Math.abs(Number(d.totalComprasIVA) || 0), 0),
        base: docs.reduce((s, d) => s + (Number(d.baseNacional) || 0), 0),
        retIva: docs.reduce((s, d) => s + (Number(d.retIVA) || 0), 0),
        retIslr: docs.reduce((s, d) => s + (Number(this.payloadDe(d).retenciones?.retIslr) || 0), 0)
      }
    },
    proveedoresFiltrados() {
      const q = String(this.busquedaProveedores || '').trim().toLowerCase()
      return (this.proveedores || [])
        .filter((p) => !q || [p.nombre, p.rif, p.codigo].some((v) => String(v || '').toLowerCase().includes(q)))
        .slice(0, 200)
    },
    articulosFiltrados() {
      const q = String(this.busquedaArticulos || '').trim().toLowerCase()
      return (this.articulos || [])
        .filter((a) => !q || [a.codigo, a.nombre, a.descripcion].some((v) => String(v || '').toLowerCase().includes(q)))
        .slice(0, 200)
    },
    cuentasFiltradas() {
      const q = String(this.busquedaCuentas || '').trim().toLowerCase()
      return (this.cuentas || [])
        .filter((c) => !q || [c.codigo, c.nombre].some((v) => String(v || '').toLowerCase().includes(q)))
        .slice(0, 200)
    },
    sugerencia() {
      if (!this.editando) return null
      const ctx = contextoDesdeFactura(this.factura, this.articulos)
      const r = evaluarReglas(this.reglas, ctx)
      if (!r || !r.codigo) return null
      if (r.codigo === this.factura.codigoCuenta) return null
      return r
    },
    codigosFactura() {
      return new Set((this.factura.detalles || []).map((l) => l.codigo).filter(Boolean))
    },
    articulosInventario() {
      if (this.filtroArticulosInventario === 'factura') {
        return (this.articulos || []).filter((a) => this.codigosFactura.has(a.codigo))
      }
      return this.articulos || []
    },
    ivaDesglose() {
      return agruparIvaPorAlicuota(this.lineas)
    },
    islrManualCalculado() {
      const r = this.islrManualNuevo
      if (!r.base || !r.porcentaje) return 0
      const ut = this.unidadTributaria || 0
      const sustr = r.sustraendoUt || 0
      return Math.max(0, r.base * r.porcentaje / 100 - sustr * ut)
    }
  },
  mounted() {
    this.cargar().catch(() => {}).finally(() => this.abrirPorUid())
  },
  watch: {
    // Llegar desde "Documentos guardados" (fila clicada) con ?uid=...
    // estando ya en la vista: al cambiar la query hay que abrir la ficha.
    '$route.query.uid'() {
      this.abrirPorUid()
    }
  },
  methods: {
    // Número de control: al salir del campo queda con el prefijo 00-.
    normalizarControlFactura() {
      if (this.factura) this.factura.nroControl = normalizeControlNumber(this.factura.nroControl)
    },
    dinero(v) {
      const n = Number(v)
      if (!isFinite(n)) return '0,00'
      return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    fechaMostrar(iso) {
      if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '—'
      return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    },
    payloadDe(d) {
      const p = d && d.payload
      if (!p) return {}
      return typeof p === 'string' ? (() => { try { return JSON.parse(p) } catch { return {} } })() : p
    },
    serie(d) {
      const t = (d && d.tipoDocumento) || ''
      if (t === 'nota_debito') return 'ND'
      if (t === 'nota_credito') return 'NC'
      if (t === 'factura_exportacion') return 'FE'
      return 'FC'
    },
    tipoLabel(d) {
      const t = (d && d.tipoDocumento) || 'factura'
      const map = { factura: 'FC', nota_debito: 'ND', nota_credito: 'NC', factura_exportacion: 'FE' }
      return map[t] || 'FC'
    },
    esNegativo(d) {
      return (d.tipoDocumento || 'factura') === 'nota_credito' && (d.totalComprasIVA || 0) < 0
    },
    signoTotal(d) {
      return this.esNegativo(d) ? '− ' : ''
    },
    async cargar() {
      this.cargando = true
      try {
        const [res, proveedores, articulos, cuentas, conceptos, parametros, alicuotas] = await Promise.all([
          listarDocumentos().catch(() => ({ documentos: [], origen: 'local' })),
          getProveedores().catch(() => []),
          getArticulos().catch(() => []),
          getCuentas().catch(() => []),
          cargarConceptos().catch(() => []),
          cargarParametros().catch(() => ({})),
          cargarAlicuotas().catch(() => [])
        ])
        this.documentos = res.documentos || []
        this.origen = res.origen || 'local'
        this.proveedores = proveedores || []
        this.articulos = articulos || []
        this.cuentas = cuentas || []
        this.conceptos = conceptos || []
        this.alicuotasMaestro = alicuotas || []
        this.parametros = parametros || this.parametros
        this.unidadTributaria = Number(parametros && parametros.unidadTributaria) || 0
        await this.cargarReglas()
      } finally {
        this.cargando = false
      }
    },
    async cargarReglas() {
      try {
        let reglas = await getReglas()
        if (!reglas.length) {
          const sembradas = reglasDesdeHistorial(this.documentos)
          if (sembradas.length) {
            await sembrarReglas(sembradas)
            reglas = sembradas
          }
        }
        this.reglas = reglas || []
      } catch {
        this.reglas = []
      }
    },
    nuevo() {
      const hoy = hoyIso()
      this.factura = {
        ...facturaVacia(),
        uid: generarUid('fac'),
        fechaEmision: hoy,
        fechaVence: hoy,
        fechaDeclaracion: hoy,
        fechaComprobante: hoy,
        status: 'PENDIENTE'
      }
      this.esNuevo = true
      this.editando = true
      this.tab = 'validacion'
      this.secuencia = Math.max(1, this.documentos.length + 1)
      this.inventarioVerificado = false
      this.islrManualNuevo = { codigo: '', nombre: '', base: 0, porcentaje: 0, sustraendoUt: 0 }
      this.facturaOriginal = JSON.stringify(this.factura)
    },
    // Venido de "Documentos guardados" (fila clicada → ?uid=...):
    // se abre la ficha del documento y la query se limpia para que
    // volver a entrar al módulo no reabra la misma ficha sola.
    abrirPorUid() {
      const uid = this.$route && this.$route.query ? this.$route.query.uid : null
      if (!uid) return
      const doc = (this.documentos || []).find((x) => x.uid === uid)
      if (doc) {
        this.abrir(doc)
        const query = { ...this.$route.query }
        delete query.uid
        this.$router.replace({ query }).catch(() => {})
      }
    },
    abrir(doc) {
      const p = this.payloadDe(doc)
      const base = p.factura || {}
      const det = Array.isArray(p.detalles) && p.detalles.length
        ? p.detalles
        : (base.detalles || [])
      this.factura = {
        ...facturaVacia(),
        ...base,
        uid: doc.uid || base.uid || generarUid('fac'),
        proveedorRif: base.proveedorRif || doc.proveedorRif || doc.rif || '',
        proveedorNombre: base.proveedorNombre || doc.nombreRazon || '',
        direccion: base.direccion || '',
        direccionFiscal: base.direccionFiscal || '',
        fechaEmision: base.fechaEmision || doc.fecha || '',
        fechaComprobante: base.fechaComprobante || '',
        nroFactura: base.nroFactura || doc.nroFactura || '',
        nroControl: base.nroControl || doc.nroControl || '',
        codigoCuenta: base.codigoCuenta || doc.codigoCuenta || '',
        conceptoIslr: base.conceptoIslr || doc.conceptoIslr || '',
        comentarios: base.comentarios || doc.notas || '',
        observaciones: base.observaciones || doc.observaciones || '',
        porcentajeContribucion: Number(base.porcentajeContribucion || doc.porcentajeContribucion || 75),
        retencionesIslrManual: base.retencionesIslrManual || [],
        documentoDigital: base.documentoDigital || '',
        esExportacion: base.esExportacion === true,
        detalles: det.map((l) => ({ ...lineaVacia(), ...l }))
      }
      if (p.retenciones && p.retenciones.comprobanteIVA) {
        const m = String(p.retenciones.comprobanteIVA).match(/(\d{8})$/)
        if (m) this.secuencia = Number(m[1]) || 1
      }
      this.inventarioVerificado = p.inventario === true
      this.esNuevo = false
      this.editando = true
      this.seleccionado = doc
      this.tab = 'validacion'
      this.facturaOriginal = JSON.stringify(this.factura)
    },
    buscar() {
      this.editando = false
      this.esNuevo = false
    },
    // Salida de la ficha SIN guardar: si hay cambios pendientes,
    // pregunta antes de descartarlos. Guardar y Eliminar cierran
    // directo con buscar() (son salidas intencionales, no hay nada
    // que avisar).
    async salirSeguro() {
      if (this.cambiosSinGuardar) {
        const ok = await showConfirm(
          'Tienes cambios sin guardar en la factura. ¿Salir sin guardar?',
          {
            title: 'Cambios sin guardar',
            confirmText: 'Salir',
            cancelText: 'Seguir editando',
            danger: true
          }
        )
        if (!ok) return
      }
      this.buscar()
    },
    cancelar() { return this.salirSeguro() },
    volver() { return this.salirSeguro() },
    codigoProveedor(i) { return codigoProveedor(i) },
    abrirProveedores() {
      this.busquedaProveedores = ''
      this.modalProveedores = true
    },
    elegirProveedor(p) {
      this.factura.proveedorRif = p.rif
      this.factura.proveedorNombre = p.nombre
      this.factura.direccion = p.direccion || ''
      this.factura.direccionFiscal = p.direccionFiscal || p.direccion || ''
      if (!this.factura.codigoCuenta) this.factura.codigoCuenta = cuentaPredeterminada(p)
      if (!this.factura.conceptoIslr) this.factura.conceptoIslr = p.conceptoIslr || ''
      if (p.porcentajeRetIva) this.factura.porcentajeContribucion = Number(p.porcentajeRetIva)
      if (p.creditoFiscalNoDeducible) this.factura.creditoFiscalNoDeducible = true
      if (p.condicion && (!this.factura.status || this.factura.status === 'PENDIENTE')) {
        this.factura.status = p.condicion
      }
      this.modalProveedores = false
      showToast(`Proveedor seleccionado: ${p.nombre}`)
    },
    abrirArticulos() {
      this.busquedaArticulos = ''
      this.modalArticulos = true
    },
    importarArticulo(a) {
      const iva = String(a.iva || '')
      const alicuota = iva.includes('8') ? 8 : (iva.includes('16') ? 16 : (iva.includes('31') ? 31 : 16))
      this.factura.detalles.push({
        ...lineaVacia(),
        codigo: a.codigo || '',
        descripcion: a.nombre || a.descripcion || '',
        precio: Number(a.precioVenta) || 0,
        tipo: a.tipo || 'Servicio',
        alicuotaIVA: alicuota
      })
      this.modalArticulos = false
      showToast(`Artículo agregado: ${a.codigo}`)
      this.actualizarValidacion()
    },
    abrirCuentas() {
      this.busquedaCuentas = ''
      this.modalCuentas = true
    },
    elegirCuenta(c) {
      this.factura.codigoCuenta = c.codigo
      this.modalCuentas = false
      showToast(`Cuenta contable: ${c.codigo}`)
    },
    // Motor de reglas
    aplicarSugerencia() {
      if (!this.sugerencia) return
      this.factura.codigoCuenta = this.sugerencia.codigo
      showToast(`Cuenta sugerida aplicada: ${this.sugerencia.codigo}`)
    },
    async descartarSugerencia() {
      const s = this.sugerencia
      if (!s) return
      const r = descartarRegla(this.reglas, s.regla)
      this.reglas = r.reglas
      if (r.descartada) await guardarRegla(r.descartada)
      showToast('Sugerencia descartada: ya no se ofrecerá para esta combinación.')
    },
    async aprenderDeLaFactura(doc) {
      const ctx = contextoDesdeFactura(this.factura, this.articulos)
      if (!ctx.tipoDocumento) ctx.tipoDocumento = doc.tipoDocumento || 'factura'
      const r = aprenderDeRegistro(this.reglas, ctx, doc.codigoCuenta || '')
      this.reglas = r.reglas
      if (r.aprendio) await guardarRegla(r.aprendio)
    },
    agregarLinea() {
      this.factura.detalles.push(lineaVacia())
    },
    quitarLinea(i) {
      this.factura.detalles.splice(i, 1)
      this.actualizarValidacion()
    },
    actualizarComprobantes() {
      this.secuencia += 1
      showToast(`Comprobantes actualizados: ${this.retenciones.comprobanteIVA} / ${this.retenciones.comprobanteISLR}`)
    },
    verificarInventario() {
      const codigos = this.articulos.map((a) => a.codigo)
      const faltan = [...this.codigosFactura].filter((c) => !codigos.includes(c))
      this.inventarioVerificado = !faltan.length
      if (faltan.length) {
        showToast(`Artículos no registrados en el maestro: ${faltan.join(', ')}`, { type: 'warning', duration: 5000 })
      } else {
        showToast('Inventario verificado: todos los códigos existen en el maestro.')
      }
    },
    onTipoDocumentoChange() {
      // Al cambiar a NC/ND, el total se vuelve negativo en aDocumentoLibro
      this.actualizarValidacion()
    },
    onImagenChange(e) {
      const file = e.target.files[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = (evt) => {
        this.factura.documentoDigital = evt.target.result
        showToast('Imagen cargada correctamente')
      }
      reader.readAsDataURL(file)
    },
    onImagenError() {
      showToast('Error al cargar la imagen', { type: 'error' })
    },
    actualizarValidacion() {
      // Fuerza recálculo de computed (reactividad)
      this.factura = { ...this.factura }
    },
    // ISLR Manual
    agregarIslrManual() {
      const r = this.islrManualNuevo
      if (!r.codigo || !r.nombre || !r.base || !r.porcentaje) {
        showToast('Completa código, nombre, base y porcentaje', { type: 'warning' })
        return
      }
      const ut = this.unidadTributaria || 0
      const monto = Math.max(0, r.base * r.porcentaje / 100 - (r.sustraendoUt || 0) * ut)
      this.factura.retencionesIslrManual.push({
        ...r,
        monto,
        manual: true
      })
      this.islrManualNuevo = { codigo: '', nombre: '', base: 0, porcentaje: 0, sustraendoUt: 0 }
      this.actualizarValidacion()
      showToast('Retención ISLR adicional agregada')
    },
    calcularIslrManualMonto(r) {
      const ut = this.unidadTributaria || 0
      return Math.max(0, r.base * r.porcentaje / 100 - (r.sustraendoUt || 0) * ut)
    },
    quitarIslrManual(i) {
      this.factura.retencionesIslrManual.splice(i, 1)
      this.actualizarValidacion()
    },
    async guardar() {
      const mensaje = validarFacturaDiaria(this.factura)
      if (mensaje) {
        await showAlert(mensaje, { type: 'warning', title: 'Revisa la factura' })
        return
      }
      this.guardando = true
      try {
        const totales = calcularTotales(this.factura, this.parametros.tasaIGTF)
        const retenciones = calcularRetenciones(this.factura, {
          totales,
          unidadTributaria: this.unidadTributaria,
          conceptos: this.conceptos,
          secuencia: this.secuencia
        })
        const doc = aDocumentoLibro(this.factura, { totales, retenciones })
        doc.payload.inventario = this.inventarioVerificado
        doc.payload.almacen = this.factura.almacen
        const res = await guardarDocumento(doc)
        await this.aprenderDeLaFactura(doc)
        showToast(
          res.offline
            ? 'Factura guardada en este equipo; sincronización pendiente.'
            : 'Factura guardada y retenciones generadas.',
          { type: res.offline ? 'warning' : 'success' }
        )
        this.buscar()
        await this.cargar()
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo guardar la factura', {
          type: 'error',
          title: (e && e.duplicado) ? 'Factura ya registrada' : 'Compras diarias'
        })
      } finally {
        this.guardando = false
      }
    },
    async eliminarFactura() {
      if (this.esNuevo || !this.factura.uid) return
      const doc = { uid: this.factura.uid, nroFactura: this.factura.nroFactura }
      this.buscar()
      await this.eliminar(doc)
    },
    async eliminar(doc) {
      const ok = await showConfirm(
        `¿Eliminar la factura ${doc.nroFactura || '(sin número)'} de ${doc.nombreRazon || '—'}?`,
        { title: 'Eliminar factura', confirmText: 'Eliminar', danger: true }
      )
      if (!ok) return
      try {
        const res = await eliminarDocumentoOffline(doc.uid)
        this.documentos = this.documentos.filter((d) => d.uid !== doc.uid)
        if (this.seleccionado && this.seleccionado.uid === doc.uid) this.seleccionado = null
        showToast(
          res.offline ? 'Factura eliminada; baja pendiente de sincronizar.' : 'Factura eliminada.',
          { type: res.offline ? 'warning' : 'success' }
        )
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo eliminar la factura', { type: 'error', title: 'Compras diarias' })
      }
    },
    procesarPendientes() {
      const pendientes = this.filtrados.filter((d) => String(d.condicion || '').toUpperCase() === 'PENDIENTE')
      if (!pendientes.length) {
        showToast('No hay facturas PENDIENTE con los filtros actuales.', { type: 'warning' })
        return
      }
      this.abrir(pendientes[0])
      showToast(`Abriendo factura ${pendientes[0].nroFactura} para procesarla.`)
    },
    recalcularTodo() {
      if (this.editando) {
        this.actualizarComprobantes()
        this.actualizarValidacion()
      } else {
        showToast('Abre una factura para recalcular sus retenciones.', { type: 'warning' })
      }
    },
    exportarExcel() {
      const columnas = ['Serie', 'Número', 'Control', 'RIF', 'Proveedor', 'Tipo', 'Status', 'Condición', 'Fecha Vence', 'Total', 'IVA', 'Ret. IVA', 'Ret. ISLR', 'Inventario']
      const filas = this.filtrados.map((d) => [
        this.serie(d), d.nroFactura, d.nroControl, d.rif, d.nombreRazon, this.tipoLabel(d), d.estado, d.condicion,
        this.fechaMostrar(this.payloadDe(d).fechaVence || d.fecha), d.totalComprasIVA,
        this.payloadDe(d).totales?.iva || 0, d.retIVA || 0, this.payloadDe(d).retenciones?.retIslr || 0,
        this.payloadDe(d).inventario ? 'Verificado' : 'No Registrado'
      ])
      const csv = [columnas, ...filas]
        .map((fila) => fila.map((v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';'))
        .join('\r\n')
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'compras-diarias.csv'
      a.click()
      URL.revokeObjectURL(url)
      showToast('Listado exportado a Excel (CSV).')
    },
    // Hoja oficial del comprobante (mismo formato que en
    // Operaciones > Retenciones), con los datos de la factura en
    // edicion y sus retenciones ya calculadas.
    htmlComprobante(kind) {
      const r = this.retenciones
      const f = this.factura
      const e = this.parametros.empresa || {}
      const activa = empresaActiva() || {}
      const ctx = {
        empresa: {
          razonSocial: e.razonSocial || activa.nombre || '',
          rif: e.rif || activa.rif || '',
          direccion: e.direccion || '',
          logo: activa.logo,
          firma: activa.firma,
          sello: activa.sello
        },
        proveedor: {},
        porcentajeContribucion: f.porcentajeContribucion
      }
      const comun = {
        fechaDeclaracion: f.fechaComprobante || f.fechaDeclaracion || r.fechaRetencion,
        nombreRetenido: f.proveedorNombre || '',
        rifRetenido: f.proveedorRif || '',
        direccionFiscal: f.direccionFiscal || f.direccion || ''
      }
      if (kind === 'iva') {
        return htmlComprobanteIva(
          {
            ...comun,
            comprobante: r.comprobanteIVA,
            fechaDocumento: f.fechaEmision,
            numeroDocumento: f.nroFactura,
            numeroControl: f.nroControl,
            numeroNotaCredito: f.nroNotaCredito,
            numeroNotaDebito: f.nroNotaDebito,
            documentoAfectado: f.nroFacturaAfectada || '0',
            tipoDocumento: f.tipoDocumento,
            montoDocumento: this.totales.totalGeneral,
            montoExento: this.totales.exento,
            baseImponible: r.baseIva,
            alicuota: r.alicuota,
            iva: this.totales.iva,
            retencion: r.retIva
          },
          ctx
        )
      }
      const det = r.detalleIslr
      return htmlComprobanteIslr(
        {
          ...comun,
          numeroComprobante: r.comprobanteISLR,
          fechaFactura: f.fechaEmision,
          numeroFactura: f.nroFactura,
          numeroControl: f.nroControl,
          conceptoNombre: det
            ? det.nombre
            : this.conceptoSeleccionado
              ? this.conceptoSeleccionado.nombre
              : '',
          conceptoCodigo: det ? det.codigoSeniat || det.codigo : '',
          montoDocumento: this.totales.totalGeneral,
          baseImponible: det ? det.base : this.totales.baseImponible,
          porcentaje: det ? det.porcentaje : 0,
          sustraendo: det ? det.sustraendoUt * det.unidadTributaria : 0,
          montoRetenido: det ? r.retIslrPrincipal : r.retIslr
        },
        ctx
      )
    },
    async descargarPdf(kind) {
      if (!this.editando && !this.seleccionado) {
        showToast('Selecciona una factura para descargar el comprobante en PDF.', { type: 'warning' })
        return
      }
      if (!this.editando) this.abrir(this.seleccionado)
      const esIva = kind === 'iva'
      const r = this.retenciones
      const nombre =
        'comprobante-' + (esIva ? 'iva' : 'islr') + '-' +
        ((esIva ? r.comprobanteIVA : r.comprobanteISLR) || 'sin-numero') + '.pdf'
      try {
        await descargarHtmlComoPdf(this.htmlComprobante(kind), nombre)
        showToast('PDF generado: ' + nombre)
      } catch {
        showToast('No se pudo generar el PDF directo; se abre la vista de impresion.', { type: 'warning' })
        this.imprimir(kind)
      }
    },
    imprimir(kind) {
      if (!this.editando && !this.seleccionado) {
        showToast('Selecciona una factura para imprimir el comprobante.', { type: 'warning' })
        return
      }
      if (!this.editando) this.abrir(this.seleccionado)
      const w = window.open('', '_blank')
      if (!w) {
        showToast('El navegador bloqueó la ventana de impresión.', { type: 'warning' })
        return
      }
      w.document.write(this.htmlComprobante(kind))
      w.document.close()
      w.focus()
      setTimeout(() => w.print(), 300)
    }
  }
}
</script>

<style scoped>
.cd-view { display: flex; flex-direction: column; gap: 16px; }
.btn-volver { border-color: var(--primary); color: var(--primary); font-weight: 600; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.filtros { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
.filtro { display: flex; flex-direction: column; gap: 4px; }
.filtro label, .field label { font-size: 0.76rem; font-weight: 600; color: var(--text-secondary); }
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
.toolbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin: 12px 0 8px; }
.count { color: var(--text-secondary); font-size: 0.8rem; margin-right: auto; }
.sync-tag { font-size: 0.75rem; border-radius: 999px; padding: 3px 9px; }
.sync-tag.pendiente { background: rgba(255, 165, 0, 0.15); color: #b26a00; }
.table-scroll { overflow-x: auto; }
.cd-table, .lineas-table, .art-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.cd-table th, .cd-table td, .lineas-table th, .lineas-table td, .art-table th, .art-table td {
  text-align: left;
  padding: 8px 9px;
  border-bottom: 1px solid var(--divider-weak);
  white-space: nowrap;
}
.cd-table th, .lineas-table th, .art-table th { color: var(--text-secondary); font-size: 0.74rem; }
.cd-table tbody tr { cursor: pointer; }
.cd-table tbody tr:hover { background: var(--hover, rgba(0, 0, 0, 0.03)); }
.cd-table tbody tr.selected { outline: 1px solid var(--primary); }
.cd-table tbody tr.negativo { background: rgba(220, 38, 38, 0.05); }
.cd-table .num, .lineas-table .num, .art-table .num { text-align: right; }
.cd-table .rojo { color: var(--error); font-weight: 600; }
.tipo-pill { font-size: 0.7rem; padding: 2px 6px; }
.pill { background: rgba(0, 0, 0, 0.06); border-radius: 999px; padding: 2px 8px; font-size: 0.72rem; }
.pill.ok { background: rgba(40, 167, 69, 0.15); color: #207a35; }
.row-actions { display: flex; gap: 5px; }
.btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 0.8rem;
  cursor: pointer;
  font-family: inherit;
}
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-small { padding: 5px 9px; font-size: 0.75rem; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-danger { color: var(--error); border-color: rgba(var(--error-rgb), 0.4); }
.empty-state { padding: 28px 12px; text-align: center; color: var(--text-secondary); font-size: 0.88rem; }
.resumen { display: flex; gap: 24px; flex-wrap: wrap; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--divider-weak); font-size: 0.82rem; color: var(--text-secondary); }
.resumen strong { color: var(--text); }
.ficha-toolbar { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 14px; border-bottom: 1px solid var(--divider-weak); }
.tab {
  border: 0; background: transparent; color: var(--text-secondary);
  padding: 9px 12px; font-size: 0.82rem; cursor: pointer; font-family: inherit;
  border-bottom: 2px solid transparent;
}
.tab.active { color: var(--primary); font-weight: 600; border-bottom-color: var(--primary); }
.ficha-cuerpo { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 18px; padding-top: 14px; }
.tab-body { min-width: 0; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field-wide { grid-column: 1 / -1; }
.con-row { display: flex; gap: 7px; align-items: center; }
.con-row .input { flex: 1; }
.codigo-prov { max-width: 130px; flex: 0 0 130px !important; }
.tipo-doc { max-width: 90px; flex: 0 0 90px !important; }
.checks { flex-direction: row; gap: 26px; flex-wrap: wrap; }
.check-line { display: flex; align-items: center; gap: 7px; font-size: 0.82rem; }
.muted { color: var(--text-secondary); font-size: 0.78rem; }
.aviso { color: #b26a00; background: rgba(255, 165, 0, 0.12); padding: 9px 11px; border-radius: 8px; font-size: 0.8rem; }
.det-toolbar { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
.input.cell { padding: 5px 7px; font-size: 0.78rem; }
.sin-lineas { text-align: center; color: var(--text-secondary); padding: 18px; }
.ret-tabla { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
.ret-row { display: grid; grid-template-columns: 70px minmax(120px, 1fr) 80px 50px 50px 100px 100px 110px 100px; gap: 4px; padding: 7px; font-size: 0.74rem; align-items: center; border-bottom: 1px solid var(--divider-weak); }
.ret-row.enc { background: var(--surface-alt, rgba(0, 0, 0, 0.03)); color: var(--text-secondary); font-weight: 600; }
.ret-row.iva-desglose { background: rgba(15, 118, 110, 0.08); font-size: 0.68rem; }
.ret-row:last-child { border-bottom: 0; }
.ret-actions { display: flex; gap: 4px; }
.nota-legal { color: var(--text-secondary); font-size: 0.72rem; line-height: 1.5; margin: 14px 0 4px; }
.nota-legal.corta { font-size: 0.68rem; }
.filtro-inv { max-width: 280px; }
.tabla-inv { max-height: 340px; overflow-y: auto; }
.panel-retenciones { background: var(--surface-alt, rgba(0, 0, 0, 0.02)); border: 1px solid var(--border); border-radius: 10px; padding: 12px; align-self: start; }
.panel-retenciones h3 { margin: 0 0 12px; font-size: 0.95rem; }
.totales > div { display: flex; justify-content: space-between; font-size: 0.8rem; padding: 4px 0; }
.totales .total { border-top: 1px solid var(--border); margin-top: 4px; padding-top: 7px; font-weight: 600; }
.panel-ret { margin-top: 10px; padding: 8px; border: 1px solid var(--border); border-radius: 8px; display: grid; grid-template-columns: 1fr auto; gap: 4px; font-size: 0.76rem; }
.panel-ret .ret-titulo { font-weight: 600; }
.panel-ret .mono { grid-column: 1 / -1; font-size: 0.72rem; color: var(--text-secondary); }
.igtf-check { margin-top: 12px; }
.panel-actions { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }

/* Validación Panel */
.validacion-panel { background: var(--surface-alt); border: 1px solid var(--border); border-radius: 8px; padding: 12px; margin-bottom: 12px; }
.validacion-panel h4 { margin: 0 0 10px; font-size: 0.85rem; color: var(--primary); }
.val-errors, .val-warnings, .val-ok { margin-bottom: 8px; }
.val-error, .val-warning { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; font-size: 0.78rem; }
.val-error { background: rgba(220, 38, 38, 0.1); color: var(--error); }
.val-warning { background: rgba(234, 88, 12, 0.1); color: #ea580c; }
.val-ok { display: flex; align-items: center; gap: 8px; padding: 8px; background: rgba(15, 118, 110, 0.1); color: var(--primary); border-radius: 6px; font-size: 0.8rem; }
.badge { font-size: 0.65rem; padding: 2px 6px; border-radius: 4px; font-weight: 700; }
.badge.error { background: var(--error); color: #fff; }
.badge.warn { background: #ea580c; color: #fff; }
.badge.ok { background: var(--primary); color: #fff; }
.val-resumen { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 0.75rem; color: var(--text-secondary); }

/* Imagen preview */
.imagen-preview { border: 1px dashed var(--border); border-radius: 8px; min-height: 120px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.imagen-preview img { max-width: 100%; max-height: 200px; border-radius: 4px; }
.imagen-placeholder { text-align: center; padding: 20px; color: var(--text-secondary); }
.imagen-placeholder .muted { display: block; margin-top: 8px; font-size: 0.7rem; }

/* Triple IVA resumen */
.triple-iva-resumen { margin-top: 14px; padding: 10px; background: rgba(15, 118, 110, 0.06); border: 1px solid rgba(15, 118, 110, 0.2); border-radius: 8px; }
.triple-iva-resumen h4 { margin: 0 0 8px; font-size: 0.8rem; color: var(--primary); }
.mini-table { width: 100%; border-collapse: collapse; font-size: 0.78rem; }
.mini-table th, .mini-table td { border: 1px solid var(--border); padding: 5px 8px; text-align: left; }
.mini-table th { background: var(--surface-alt); font-size: 0.7rem; }
.mini-table .num { text-align: right; }
.mini-table tr.total { font-weight: 700; background: var(--surface-alt); }

/* Retenciones adicionales */
.ret-adicionales { margin-top: 14px; padding: 10px; background: rgba(219, 39, 119, 0.06); border: 1px solid rgba(219, 39, 119, 0.2); border-radius: 8px; }
.ret-adicionales h4 { margin: 0 0 8px; font-size: 0.8rem; color: #db2777; }

/* ISLR Manual section */
.islr-manual-section { margin-top: 16px; padding: 12px; background: rgba(234, 88, 12, 0.06); border: 1px solid rgba(234, 88, 12, 0.2); border-radius: 8px; }
.islr-manual-section h4 { margin: 0 0 10px; font-size: 0.8rem; color: #ea580c; }

.modal-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; z-index: 50; }
.modal { background: var(--surface); border-radius: var(--radius); padding: 18px; width: min(760px, 94vw); display: flex; flex-direction: column; gap: 10px; }
.modal h3 { margin: 0; font-size: 1rem; }
.modal-list { max-height: 360px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.modal-item { display: grid; grid-template-columns: auto auto 1fr auto auto; gap: 10px; text-align: left; border: 1px solid transparent; background: transparent; color: var(--text); padding: 7px 8px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-family: inherit; }
.modal-item:hover { border-color: var(--primary); }
@media (max-width: 1200px) { .ficha-cuerpo { grid-template-columns: 1fr; } }
@media (max-width: 900px) { .filtros { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 620px) { .filtros, .grid { grid-template-columns: 1fr; } }
</style>