<template>
  <!-- maxHeight lo calcula el script: es el alto que le queda a la
       pantalla por debajo de esta cabecera, para que solo la lista
       scrollee y el resto (pestañas, cabecera, chips) se quede fijo. -->
  <div class="preview" :style="altoDisponible ? { maxHeight: altoDisponible } : null">
    <div class="section-header">
      <h2>&#128203; Datos Extraídos</h2>
      <div class="header-actions">
        <span class="record-count">{{ records.length }} registro(s)</span>
        <span v-if="pendientesSync > 0" class="sync-tag pendiente" title="Documentos sin sincronizar">
          &#9203; {{ pendientesSync }}
        </span>
        <button
          v-if="records.length > 0"
          class="btn-save"
          @click="guardarTodos"
          :disabled="guardando"
          title="Guardar los registros en la base de datos"
        >
          {{ guardando ? '&#9203; Guardando...' : '&#128190; Guardar en BD' }}
        </button>
        <button v-if="records.length > 0" class="btn-clear" @click="$emit('clear-records')">
          &#128465; Limpiar
        </button>
      </div>
    </div>

    <div class="raw-text-toggle" v-if="rawTexts.length > 0">
      <button class="toggle-btn" @click="showRawText = !showRawText">
        {{ showRawText ? '&#128065; Ocultar texto OCR' : '&#128270; Ver texto OCR crudo' }}
      </button>
      <div v-if="showRawText" class="raw-sources">
        <div v-for="(src, i) in rawTexts" :key="i" class="raw-source-block">
          <p class="raw-source-name">{{ src.fileName }}</p>
          <div class="raw-text-box">
            <pre>{{ src.text }}</pre>
          </div>
        </div>
      </div>
    </div>

    <div class="source-summary" v-if="sourceGroups.length > 0">
      <p class="source-label">Imágenes procesadas:</p>
      <div class="source-chips">
        <span v-for="src in sourceGroups" :key="src.name" class="source-chip">
          {{ src.name }} ({{ src.count }})
        </span>
      </div>
    </div>

    <div v-if="records.length === 0" class="empty-state">
      <div class="empty-icon">&#128196;</div>
      <p>No se encontraron registros</p>
      <p class="empty-hint">Sube imágenes para extraer datos automáticamente</p>
      <button class="btn btn-outline" @click="$emit('go-upload')">
        &#128228; Subir Imágenes
      </button>
      <button class="btn btn-outline" style="margin-top: 8px" @click="$emit('add-record')">
        &#10010; Agregar Registro Manual
      </button>
    </div>

    <div v-else class="records-list">
      <div
        v-for="record in records"
        :key="record.uid"
        class="record-card"
        :class="{ abierto: expandido === record.uid }"
      >
        <!-- Cabecera = disparador del acordeón: solo una factura
             abierta a la vez para que el listado no se estire. -->
        <div
          class="record-header"
          role="button"
          tabindex="0"
          :aria-expanded="expandido === record.uid ? 'true' : 'false'"
          @click="alternarFicha($event, record.uid)"
          @keydown.enter.prevent="alternarFicha(null, record.uid)"
          @keydown.space.prevent="alternarFicha(null, record.uid)"
        >
          <div class="record-header-left">
            <span class="flecha" aria-hidden="true">{{ expandido === record.uid ? '▾' : '▸' }}</span>
            <span class="record-num">#{{ record.nro }}</span>
            <span v-if="record.source" class="record-source">{{ record.source }}</span>
            <span v-if="record.engine" class="engine-tag" :class="record.engine">
              {{ record.engine === 'gemini' ? '&#9889; Gemini' : (record.engine === 'nvidia' ? '&#9889; NVIDIA' : '&#128269; Tesseract') }}
            </span>
            <span v-if="record.tipoDocumento && record.tipoDocumento !== 'otro'" class="doc-type-tag">
              {{ docTypeLabel(record.tipoDocumento) }}
            </span>
            <span
              v-if="record.ambito === 'ventas'"
              class="doc-type-tag tag-venta"
              title="Este documento se registra en el Libro de Ventas"
            >
              Venta
            </span>
          </div>
          <div class="record-actions">
            <span
              v-if="estadoSync(record)"
              class="sync-tag"
              :class="estadoSync(record)"
              :title="estadoSync(record) === 'guardado' ? 'Guardado en la base de datos' : 'Pendiente de sincronizar'"
            >
              {{ estadoSync(record) === 'guardado' ? '&#10003; BD' : '&#9203;' }}
            </span>
            <button
              class="icon-btn save"
              @click.stop="guardarRegistro(record.uid)"
              title="Guardar en la base de datos"
            >
              &#128190;
            </button>
            <button
              v-if="seniatBusy[record.uid]"
              class="seniat-cancel"
              @click.stop="cancelarSENIAT(record.uid)"
              title="Cancelar la verificación en curso"
            >
              &#10005; Cancelar
            </button>
            <button
              v-else-if="normalizeRif(record.rif) && hasPorcentaje(record)"
              class="seniat-btn revalidated"
              disabled
              title="RIF verificado en el SENIAT"
            >
              &#10003; Verificado
            </button>
            <button
              v-else-if="normalizeRif(record.rif)"
              class="seniat-btn"
              @click.stop="verificarSENIAT(record.uid)"
              title="Consultar nombre real y % contribución en el SENIAT"
            >
              &#127963; Verificar SENIAT
            </button>
            <button class="icon-btn delete" @click="handleDelete(record.uid)" title="Eliminar">&#128465;</button>
          </div>
        </div>
        <div v-if="seniatBusy[record.uid]" class="seniat-loading">
          &#128190; Verificando en el SENIAT...
        </div>
        <div v-if="seniatError[record.uid]" class="seniat-error">
          &#9888; {{ seniatError[record.uid] }}
        </div>
        <div v-if="record.note" class="engine-warning">
          &#9888; {{ record.note }}
        </div>
        <div v-if="record.handwritten" class="handwritten-banner">
          &#9997; Factura manuscrita: revisa los campos marcados en naranja
        </div>

        <!-- Fila resumida cuando la factura está cerrada: lo justo
             para identificarla y decidir si abrirla. -->
        <div
          v-if="expandido !== record.uid"
          class="record-resumen"
          role="button"
          tabindex="0"
          @click="alternarFicha($event, record.uid)"
          @keydown.enter.prevent="alternarFicha(null, record.uid)"
          @keydown.space.prevent="alternarFicha(null, record.uid)"
        >
          <span class="resumen-campo">{{ record.fecha || '—' }}</span>
          <span class="resumen-campo">{{ record.rif || 'Sin RIF' }}</span>
          <span class="resumen-campo resumen-nombre">{{ record.nombreRazon || (record.ambito === 'ventas' ? 'Sin cliente' : 'Sin proveedor') }}</span>
          <span class="resumen-campo resumen-nro">{{ nroDocumento(record) }}</span>
          <span class="resumen-campo resumen-total">{{ formatAmount(montoVista(record, 'totalComprasIVA')) }}</span>
          <span
            v-if="avisosDe(record).length"
            class="resumen-avisos"
            :class="claseAvisos(record)"
            :title="avisosDe(record)[0].mensaje"
          >
            &#9888; {{ avisosDe(record).length }}
          </span>
          <span class="resumen-abrir">Editar &#9656;</span>
        </div>

        <div v-if="expandido === record.uid" class="record-body" :data-uid="record.uid" @change.capture="onCambioCampo">
          <!-- ============ 1. ENCABEZADO ============ -->
          <div class="edit-seccion">
            <h4>1. Encabezado</h4>
            <span class="seccion-hint">Haz clic en cualquier valor para editarlo</span>
          </div>
          <div class="field-row validacion" v-for="(a, i) in avisosDe(record)" :key="'av-' + i" :class="a.nivel">
            <span class="field-label">{{ a.nivel === 'error' ? '&#10007;' : '&#9888;' }}</span>
            <span class="field-value">{{ a.mensaje }}<button v-if="a.verUid" type="button" class="btn-ver-guardado" title="Abrir el documento que ya está guardado en Compras diarias" @click="verDocumentoGuardado(a.verUid)">Ver el documento guardado</button></span>
          </div>
          <div class="encab-layout">
            <img
              v-if="record.miniatura"
              :src="record.miniatura"
              class="record-thumb"
              alt="Factura procesada"
              title="Clic para ver la imagen en pantalla completa"
              @click="lightboxSrc = record.miniatura"
            />
            <div class="encab-campos">
              <div class="field-row" :class="{ doubtful: isDoubtful(record, 'fecha') }">
                <span class="field-label">Fecha:</span>
                <input class="campo-inline" type="text" placeholder="DD/MM/AAAA" :value="record.fecha || ''" @input="asignarTexto(record, 'fecha', $event.target.value)" />
              </div>
              <div class="field-row">
                <span class="field-label">Tipo de Documento:</span>
                <select class="campo-inline" :value="record.tipoDocumento || 'factura'" @change="onTipoDocumentoChange(record, $event.target.value)">
                  <option v-for="t in tiposDocumento" :key="t.value" :value="t.value">{{ t.label }}</option>
                </select>
              </div>
              <div class="field-row" :class="{ doubtful: isDoubtful(record, 'rif') }">
                <span class="field-label">RIF:</span>
                <input class="campo-inline" type="text" placeholder="V-12345678" :value="record.rif || ''" @focus="onRifFocus(record)" @input="asignarTexto(record, 'rif', $event.target.value)" @change="onRifChange(record, $event.target.value)" />
              </div>
              <div class="field-row">
                <span class="field-label">Tipo Transacción:</span>
                <select class="campo-inline" :value="tipoTransaccionVista(record)" :disabled="!esNotaTransaccion(record)" @change="asignarTexto(record, 'tipoTransaccion', $event.target.value)">
                  <option v-for="t in tiposTransaccion" :key="t.value" :value="t.value">{{ t.label }}</option>
                </select>
              </div>
              <div class="field-row full" :class="{ doubtful: isDoubtful(record, 'nombreRazon') }">
                <span class="field-label">Nombre/Razón Social:</span>
                <input class="campo-inline" type="text" :value="record.nombreRazon || ''" @input="asignarTexto(record, 'nombreRazon', $event.target.value)" />
              </div>
              <div class="field-row" :class="{ doubtful: isDoubtful(record, 'porcentajeContribucion') }">
                <span class="field-label">% Contribución:</span>
                <input class="campo-inline num" type="number" step="1" min="0" max="100" :value="montoVista(record, 'porcentajeContribucion')" @change="asignarNumero(record, 'porcentajeContribucion', $event.target.value)" />
              </div>
              <div class="field-row">
                <span class="field-label">Condición:</span>
                <input class="campo-inline" type="text" :value="record.condicion || ''" @input="asignarTexto(record, 'condicion', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.tipoDocumento !== 'nota_credito' && record.tipoDocumento !== 'nota_debito'" :class="{ doubtful: isDoubtful(record, 'nroFactura') }">
                <span class="field-label">Nro. Factura:</span>
                <input class="campo-inline" type="text" :value="record.nroFactura || ''" @input="asignarTexto(record, 'nroFactura', $event.target.value)" />
              </div>
              <div class="field-row" :class="{ doubtful: isDoubtful(record, 'nroControl') }">
                <span class="field-label">Nro. Control:</span>
                <input class="campo-inline" type="text" :value="record.nroControl || ''" @input="asignarTexto(record, 'nroControl', $event.target.value)" @change="normalizarControl(record)" />
              </div>
              <div class="field-row" v-if="record.numeroMaquinaFiscal || record.tipoDocumento === 'reporte_z'">
                <span class="field-label">Nro. Máquina Fiscal:</span>
                <input class="campo-inline" type="text" :value="record.numeroMaquinaFiscal || ''" @input="asignarTexto(record, 'numeroMaquinaFiscal', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.nroFacturaAfectada || record.tipoDocumento === 'nota_credito' || record.tipoDocumento === 'nota_debito'">
                <span class="field-label">Nro. Factura Afectada:</span>
                <input class="campo-inline" type="text" :value="record.nroFacturaAfectada || ''" @input="asignarTexto(record, 'nroFacturaAfectada', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.tipoDocumento === 'nota_credito' || record.nroNotaCredito">
                <span class="field-label">Nro. Nota de Crédito:</span>
                <input class="campo-inline" type="text" :value="record.nroNotaCredito || ''" @input="asignarTexto(record, 'nroNotaCredito', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.tipoDocumento === 'nota_debito' || record.nroNotaDebito">
                <span class="field-label">Nro. Nota de Débito:</span>
                <input class="campo-inline" type="text" :value="record.nroNotaDebito || ''" @input="asignarTexto(record, 'nroNotaDebito', $event.target.value)" />
              </div>
              <div class="field-row full" :class="{ doubtful: isDoubtful(record, 'direccionFiscal') }">
                <span class="field-label">Dirección fiscal:</span>
                <input class="campo-inline" type="text" placeholder="Dirección fiscal del proveedor" :value="record.direccionFiscal || ''" @input="asignarTexto(record, 'direccionFiscal', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.importacion || record.numExpediente || record.numPlanilla">
                <span class="field-label">Nro. Expediente Imp.:</span>
                <input class="campo-inline" type="text" :value="record.numExpediente || ''" @input="asignarTexto(record, 'numExpediente', $event.target.value)" />
              </div>
              <div class="field-row" v-if="record.importacion || record.numExpediente || record.numPlanilla">
                <span class="field-label">Nro. Planilla Imp.:</span>
                <input class="campo-inline" type="text" :value="record.numPlanilla || ''" @input="asignarTexto(record, 'numPlanilla', $event.target.value)" />
              </div>
              <!-- Punto 6: siempre visible; el valor inicial lo sugiere el motor de reglas -->
              <div class="field-row full">
                <span class="field-label">Clasificar en cuenta:</span>
                <span class="cuenta-wrap">
                  <AccountSelector
                    :model-value="record.codigoCuenta || ''"
                    :cuentas="cuentasPlan"
                    placeholder="Compra, gasto, activo…"
                    @update:model-value="asignarTexto(record, 'codigoCuenta', $event)"
                  />
                  <small class="cuenta-hint">La sugiere el sistema (proveedor y artículos); cámbiala si corresponde.</small>
                </span>
              </div>
              <div class="field-row" v-if="cuentaVisible(record)">
                <span class="field-label">Días de Crédito:</span>
                <input class="campo-inline num" type="number" step="1" min="0" :value="montoVista(record, 'diasCredito')" @change="asignarNumero(record, 'diasCredito', $event.target.value)" />
              </div>
              <div class="field-row" v-if="cuentaVisible(record)">
                <span class="field-label">Concepto ISLR:</span>
                <input class="campo-inline" type="text" placeholder="01" :value="record.conceptoIslr || ''" @input="asignarTexto(record, 'conceptoIslr', $event.target.value)" />
              </div>
              <div class="field-row full">
                <span class="field-label">Proveedor (maestro):</span>
                <select class="campo-inline" :value="record.proveedorRif || ''" @change="onProveedorChange(record, $event.target.value)">
                  <option value="">&mdash; Sin asignar &mdash;</option>
                  <option v-for="p in proveedores" :key="p.rif" :value="p.rif">{{ p.nombre }} ({{ p.rif }})</option>
                </select>
              </div>
              <div class="field-row full" v-if="puedeAutoCompletar(record)">
                <span class="field-label">Datos del maestro:</span>
                <span class="field-value">
                  <button class="mini-btn" type="button" @click="aplicarDatosProveedor(record.uid)">&#9889; Completar con {{ datosProveedor(record).nombre }}</button>
                </span>
              </div>
              <!-- Punto 11: notas libres del usuario (marca, modelo, año del activo…) -->
              <div class="field-row full">
                <span class="field-label">Observaciones:</span>
                <textarea
                  class="campo-inline"
                  rows="2"
                  style="resize: vertical; min-height: 44px"
                  placeholder="Marca, modelo, año del activo u otras notas…"
                  :value="record.observaciones || ''"
                  @input="asignarTexto(record, 'observaciones', $event.target.value)"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- ============ 2. DETALLES (artículos de la factura) ============ -->
          <div class="edit-seccion">
            <h4>2. Detalles</h4>
            <span class="seccion-hint">Artículos de la factura</span>
          </div>
          <div class="tabla-detalles" v-if="lineasDe(record).length">
            <table>
              <thead>
                <tr>
                  <th class="col-nro">#</th>
                  <th>Código</th>
                  <th class="col-desc">Descripción</th>
                  <th class="num">Cantidad</th>
                  <th class="num">Precio</th>
                  <th class="num">IVA %</th>
                  <th class="num">Sub Total</th>
                  <th class="num">Total</th>
                  <th class="col-acc"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(l, i) in lineasDe(record)" :key="i">
                  <td class="col-nro">{{ i + 1 }}</td>
                  <td><input :value="l.codigo" type="text" class="celda" placeholder="—" @input="editarLinea(record, i, 'codigo', $event.target.value)" /></td>
                  <td class="col-desc"><input :value="l.descripcion" type="text" class="celda" placeholder="Descripción del artículo" @input="editarLinea(record, i, 'descripcion', $event.target.value)" /></td>
                  <td><input :value="l.cantidad" type="number" min="0" step="1" class="celda num" @change="editarLinea(record, i, 'cantidad', $event.target.value)" /></td>
                  <td><input :value="l.precio" type="number" min="0" step="0.01" class="celda num" @change="editarLinea(record, i, 'precio', $event.target.value)" /></td>
                  <td>
                    <select :value="l.alicuotaIVA" class="celda num" @change="editarLinea(record, i, 'alicuotaIVA', $event.target.value)">
                      <option value="0">0</option>
                      <option value="8">8</option>
                      <option value="16">16</option>
                      <option value="31">31</option>
                    </select>
                  </td>
                  <td class="num">{{ formatAmount(lineaCalculada(l).subTotal) }}</td>
                  <td class="num"><b>{{ formatAmount(lineaCalculada(l).total) }}</b></td>
                  <td class="col-acc">
                    <button class="icon-btn delete" type="button" @click="quitarLinea(record, i)" title="Quitar artículo">&#128465;</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="detalles-acciones">
              <button class="mini-btn" type="button" @click="agregarLinea(record)">&#10010; Agregar artículo</button>
              <button
                class="mini-btn"
                type="button"
                @click="aplicarTotalesDesdeLineas(record)"
                title="Copiar los totales calculados desde los artículos a los campos fiscales"
              >
                &#9889; Aplicar totales al documento
              </button>
            </div>
          </div>
          <div v-else class="detalles-vacio-wrap">
            <p class="detalles-vacio">
              Sin artículos registrados. Agrega los renglones de la factura o déjalos en blanco si solo vas a capturar los totales.
            </p>
            <div class="detalles-acciones">
              <button class="mini-btn" type="button" @click="agregarLinea(record)">&#10010; Agregar artículo</button>
            </div>
          </div>

          <!-- ============ 3. RETENCIONES + 4. TOTALES (en par) ============ -->
          <div class="dos-columnas">
            <div class="col-seccion">
              <div class="edit-seccion">
                <h4>3. Retenciones</h4>
                <span class="seccion-hint">IVA, ISLR e IGTF</span>
              </div>
              <div class="ret-campos">
                <!-- 5c: el monto retenido lo fija el sistema; el campo se
                     bloquea cuando hay cálculo y, si el documento trae otro
                     monto, el guardado pregunta cuál manda. -->
                <div class="field-row ret-iva" :class="{ discreta: retDiscrepa(record) }">
                  <span class="field-label">Ret IVA ({{ retIvaSugerido(record) !== null ? 'la fija el sistema' : 'IVA' }}):</span>
                  <span class="field-value">
                    <input
                      class="campo-inline num"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0,00"
                      :readonly="retIvaSugerido(record) !== null"
                      :title="retIvaSugerido(record) !== null ? 'Lo calcula el sistema: ' + formatAmount(retIvaSugerido(record)) + ' (' + formatAmount(record.baseNacional) + ' × ' + record.porcentajeContribucion + '%)' : ''"
                      :value="montoVista(record, 'retIVA')"
                      @change="asignarMonto(record, 'retIVA', $event.target.value)"
                    />
                    <button
                      v-if="retDiscrepa(record)"
                      class="mini-btn"
                      type="button"
                      title="Reemplazar el monto del documento por el que calcula el sistema"
                      @click="aplicarRetIva(record.uid)"
                    >
                      Usar el del sistema
                    </button>
                  </span>
                </div>
                <!-- 5b: generar e imprimir la retención desde la factura -->
                <div class="field-row ret-acciones">
                  <button
                    class="mini-btn"
                    type="button"
                    :disabled="guardando"
                    title="Calcula la retención de IVA, la guarda en el documento y abre el comprobante para imprimirlo"
                    @click="generarRetencionYVer(record, 'iva')"
                  >
                    🧾 Generar y ver retención IVA
                  </button>
                  <button
                    class="mini-btn"
                    type="button"
                    :disabled="guardando"
                    title="Calcula la retención de ISLR, la guarda en el documento y abre el comprobante para imprimirlo"
                    @click="generarRetencionYVer(record, 'islr')"
                  >
                    🧾 Generar y ver retención ISLR
                  </button>
                </div>
                <div class="field-row">
                  <span class="field-label">Comprobante Ret IVA:</span>
                  <input class="campo-inline" type="text" placeholder="AAAAMM########" :value="record.comprobanteIVA || ''" @input="asignarTexto(record, 'comprobanteIVA', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Fecha Comprobante:</span>
                  <input class="campo-inline" type="text" placeholder="DD/MM/AAAA" :value="record.fechaIVA || ''" @input="asignarTexto(record, 'fechaIVA', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Ret ISLR 1:</span>
                  <input class="campo-inline num" type="number" min="0" step="0.01" placeholder="0,00" :value="montoVista(record, 'retIslr1')" @change="asignarMonto(record, 'retIslr1', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">I.S.L.R. (1):</span>
                  <input class="campo-inline num" type="number" min="0" step="0.01" placeholder="0,00" :value="montoVista(record, 'islr1')" @change="asignarMonto(record, 'islr1', $event.target.value)" />
                </div>
                <div class="field-row" v-if="Number(record.retIslr2) || Number(record.islr2)">
                  <span class="field-label">Ret ISLR 2:</span>
                  <input class="campo-inline num" type="number" min="0" step="0.01" placeholder="0,00" :value="montoVista(record, 'retIslr2')" @change="asignarMonto(record, 'retIslr2', $event.target.value)" />
                </div>
                <div class="field-row" v-if="Number(record.retIslr2) || Number(record.islr2)">
                  <span class="field-label">I.S.L.R. (2):</span>
                  <input class="campo-inline num" type="number" min="0" step="0.01" placeholder="0,00" :value="montoVista(record, 'islr2')" @change="asignarMonto(record, 'islr2', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">(3%) IGTF:</span>
                  <input class="campo-inline num" type="number" min="0" step="0.01" placeholder="0,00" :value="montoVista(record, 'igtf')" @change="asignarMonto(record, 'igtf', $event.target.value)" />
                </div>
              </div>
            </div>

            <div class="col-seccion">
              <div class="edit-seccion">
                <h4>4. Totales</h4>
                <span class="seccion-hint">Importes del libro de compras</span>
              </div>
              <div class="tot-campos">
                <div class="field-row highlight" :class="{ doubtful: isDoubtful(record, 'totalComprasIVA') }">
                  <span class="field-label">Total Compras (IVA incl.):</span>
                  <input class="campo-inline num amount" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'totalComprasIVA')" @change="asignarMonto(record, 'totalComprasIVA', $event.target.value)" />
                </div>
                <div class="field-row" :class="{ doubtful: isDoubtful(record, 'baseNacional') }">
                  <span class="field-label">Base Imponible:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'baseNacional')" @change="asignarMonto(record, 'baseNacional', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Alícuota Nac. (%):</span>
                  <input class="campo-inline num" type="number" step="1" min="0" max="100" placeholder="16" :value="numeroVista(record, 'alicuotaNac')" @change="asignarNumero(record, 'alicuotaNac', $event.target.value)" />
                </div>
                <div class="field-row" :class="{ doubtful: isDoubtful(record, 'creditoFiscalNac') }">
                  <span class="field-label">Crédito Fiscal:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'creditoFiscalNac')" @change="asignarMonto(record, 'creditoFiscalNac', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Base Imponible Imp.:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'baseImportacion')" @change="asignarMonto(record, 'baseImportacion', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Crédito Fiscal Imp.:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'creditoFiscalImp')" @change="asignarMonto(record, 'creditoFiscalImp', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Base Adicional:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'baseAdicional')" @change="asignarMonto(record, 'baseAdicional', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Alícuota Adicional (%):</span>
                  <input class="campo-inline num" type="number" step="1" min="0" max="100" placeholder="8" :value="numeroVista(record, 'alicuotaAdic')" @change="asignarNumero(record, 'alicuotaAdic', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">Crédito Fiscal Adic.:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'creditoFiscalAdic')" @change="asignarMonto(record, 'creditoFiscalAdic', $event.target.value)" />
                </div>
                <div class="field-row">
                  <span class="field-label">No Gravadas:</span>
                  <input class="campo-inline num" type="number" step="0.01" placeholder="0,00" :value="montoVista(record, 'noGravadas')" @change="asignarMonto(record, 'noGravadas', $event.target.value)" />
                </div>
                <div class="field-row highlight" v-if="totalRetenidoDe(record) !== 0">
                  <span class="field-label">Total retenido:</span>
                  <span class="field-value amount">{{ formatAmount(totalRetenidoDe(record)) }}</span>
                </div>
                <div class="field-row" v-if="totalRetenidoDe(record) !== 0">
                  <span class="field-label">Total a pagar:</span>
                  <span class="field-value amount">{{ formatAmount(totalAPagarDe(record)) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <button class="btn btn-add" @click="$emit('add-record')">
        &#10010; Agregar Registro
      </button>
      <button class="btn btn-add" @click="$emit('add-record', 'factura_exportacion')" title="Registrar una factura de exportación">
        &#128228; Factura de exportación
      </button>
      <button class="btn btn-add" @click="$emit('go-upload')">
        &#128247; Agregar Más Imágenes
      </button>
    </div>

    <CaptchaModal
      v-if="captchaModalVisible"
      :image-base64="captchaImage"
      @submit="onCaptchaSubmit"
      @cancel="onCaptchaCancel"
      @retry="onCaptchaRetry"
    />

    <ImageLightbox :src="lightboxSrc" alt="Factura procesada en pantalla completa" @close="lightboxSrc = ''" />
  </div>
</template>

<script>
import { verificarRifEnSeniat, lookupSharedCache } from '../utils/seniat.js'
import CaptchaModal from './CaptchaModal.vue'
import ImageLightbox from './ImageLightbox.vue'
import { showConfirm, showChoice, showToast } from '../utils/dialog.js'
import { playErrorSound } from '../utils/sound.js'
import { canModulo } from '../utils/auth.js'
import {
  calcularLinea,
  calcularTotales,
  calcularRetenciones,
  facturaDeRegistroLibro,
  siguienteSecuenciaRetenciones
} from '../services/comprasDiarias.js'
import { cargarParametros } from '../services/parametros.js'
import { cargarConceptos } from '../services/conceptosIslr.js'
import {
  cargarProveedores,
  buscarProveedorEnLista,
  autoCompletarProveedor,
  calcularRetIva,
  validarDocumento,
  recalcularDocumento,
  totalRetenido,
  totalAPagar,
  signoDocumento,
  etiquetaTipoDocumento,
  cambiosPorTipoDocumento,
  TIPOS_DOCUMENTO_LIBRO,
  guardarDocumentos,
  buscarDuplicados,
  listarDocumentos
} from '../services/compras.js'
import { TIPOS_TRANSACCION, tipoTransaccionDel, esTipoNota } from '../utils/tipoTransaccion.js'
import { normalizeControlNumber } from '../utils/parse.js'
import { imagenCompacta } from '../utils/imagen.js'
import { getDocumentosLocales } from '../stores/comprasDb.js'
import { aPlano, getCuentas } from '../stores/maestrosDb.js'
import { getArticulos } from '../stores/articulosDb.js'
import { getReglas, guardarRegla } from '../stores/reglasCuentasDb.js'
import { aprenderDeRegistro, contextoDesdeFactura, cuentaInicial } from '../services/motorReglas.js'
import AccountSelector from './AccountSelector.vue'

export default {
  name: 'DataPreview',
  components: { CaptchaModal, AccountSelector, ImageLightbox },
  props: {
    records: { type: Array, default: () => [] },
    rawTexts: { type: Array, default: () => [] }
  },
  emits: ['update-record', 'delete-record', 'add-record', 'go-upload', 'clear-records', 'saved'],
  data() {
    return {
      showRawText: false,
      seniatBusy: {},
      seniatError: {},
      seniatControllers: {},
      captchaModalVisible: false,
      captchaImage: '',
      captchaPromiseResolve: null,
      captchaPromiseReject: null,
      captchaPromiseCleanup: null,
      captchaPromiseState: null,
      autoLookupPending: new Set(),
      // RIF anterior por registro (para detectar cambios al salir del
      // campo y limpiar los datos del SENIAT que ya no aplican).
      rifPrevio: {},
      // Debounce de las consultas automáticas al SENIAT.
      autoLookupTimer: null,
      proveedores: [],
      guardando: false,
      syncEstado: {},
      // Duplicados detectados (uid -> mensaje): una factura que ya
      // está en la base no se puede guardar otra vez.
      duplicados: {},
      dupTimer: null,
      // Punto 6: catálogo para "Clasificar en cuenta" (selector del
      // plan) + reglas del motor para el valor inicial.
      cuentasPlan: [],
      reglasCuentas: [],
      articulosMaestro: [],
      // UIDs a los que ya se les puso la cuenta inicial: si el
      // usuario la borra a mano no se vuelve a rellenar sola.
      cuentasAuto: {},
      // Acordeón: uid de la única factura con el detalle abierto.
      expandido: null,
      // Punto 12: src de la miniatura abierta en pantalla completa
      // (vacío = visor cerrado).
      lightboxSrc: '',
      // Alto disponible para el bloque (lo fija el script en px para
      // que solo .records-list tenga scroll propio).
      altoDisponible: ''
    }
  },
  async mounted() {
    this.expandido = this.ultimoUid()
    this.cargarCatalogoCuentas()
    await this.cargarMaestroProveedores()
    await this.refrescarEstadoSync()
    this.autoLookupAll()
    this.programarRevisionDuplicados()
    this.$nextTick(this.ajustarAltura)
    window.addEventListener('resize', this.ajustarAltura)
    // Si el contenedor cambia de alto (o su CSS llega después del
    // primer cálculo), se vuelve a medir: nunca queda un max-height
    // viejo que deje la lista sin scroll propio.
    if (typeof ResizeObserver !== 'undefined' && this.$el) {
      this.alturaObs = new ResizeObserver(() => this.ajustarAltura())
      const cont = typeof this.$el.closest === 'function'
        ? this.$el.closest('.content-area')
        : null
      this.alturaObs.observe(cont || this.$el)
    }
  },
  beforeUnmount() {
    if (this.autoLookupTimer) clearTimeout(this.autoLookupTimer)
    if (this.dupTimer) clearTimeout(this.dupTimer)
    if (this.alturaObs) this.alturaObs.disconnect()
    window.removeEventListener('resize', this.ajustarAltura)
  },
  watch: {
    records: {
      handler(nuevos, viejos) {
        this.autoLookupAll()
        this.programarRevisionDuplicados()
        this.aplicarCuentaInicial()
        // Acordeón: si entró un registro nuevo se abre él; si se
        // borró el que estaba abierto se pasa a otro; si no queda
        // ninguno se cierra.
        const anteriores = new Set((viejos || []).map(r => r.uid))
        const ultimo = this.ultimoUid()
        if (ultimo && !anteriores.has(ultimo.uid)) {
          this.expandido = ultimo
        } else if (this.expandido && !(nuevos || []).some(r => r.uid === this.expandido)) {
          this.expandido = ultimo
        } else if (!(nuevos || []).length) {
          this.expandido = null
        }
        this.$nextTick(this.ajustarAltura)
      },
      deep: true
    }
  },
  computed: {
    sourceGroups() {
      const map = {}
      this.records.forEach(r => {
        const name = r.source || 'Manual'
        map[name] = (map[name] || 0) + 1
      })
      return Object.entries(map).map(([name, count]) => ({ name, count }))
    },
    pendientesSync() {
      return Object.values(this.syncEstado).filter(s => s !== 'guardado').length
    },
    canDelete() {
      return canModulo('compras', 'eliminar')
    },
    // Helpers para acceder a estado por uid
    getSeniatBusy(uid) {
      return !!this.seniatBusy[uid]
    },
    getSeniatError(uid) {
      return this.seniatError[uid] || ''
    },
    getCaptchaImage() {
      return this.captchaImage || ''
    },
    tiposDocumento() {
      return TIPOS_DOCUMENTO_LIBRO
    },
    // Códigos de la columna "Tipo de Transacción" del libro.
    tiposTransaccion() {
      return TIPOS_TRANSACCION
    }
  },
  methods: {
    normalizeRif(rif) {
      return String(rif || '').replace(/[\s-]/g, '').toUpperCase()
    },

    // === Detalles (artículos de la factura) ===

    // Artículos guardados del registro: viven en payload.detalles (la API
    // solo persiste columnas conocidas + payload) o en un detalle suelto.
    lineasDe(record) {
      if (!record) return []
      const d = Array.isArray(record.detalles)
        ? record.detalles
        : (record.payload && Array.isArray(record.payload.detalles)
            ? record.payload.detalles
            : [])
      return d.map((l) => ({ ...l }))
    },

    lineaNueva() {
      return { codigo: '', descripcion: '', cantidad: 1, precio: 0, alicuotaIVA: 16 }
    },

    // Escribe los artículos en el registro: van en payload.detalles
    // (la API solo persiste columnas conocidas + payload JSON) y
    // también en la clave suelta, por si el registro ya la traía.
    emitirLineas(record, lineas) {
      this.emitirCambio(record, {
        detalles: lineas,
        payload: { ...(record.payload || {}), detalles: lineas }
      })
    },

    // Edición en línea de un artículo (celdas de la tabla).
    editarLinea(record, i, campo, valor) {
      const lineas = this.lineasDe(record)
      const l = lineas[i]
      if (!l) return
      if (campo === 'cantidad' || campo === 'precio') l[campo] = Number(valor) || 0
      else if (campo === 'alicuotaIVA') l[campo] = Number(valor)
      else l[campo] = valor
      this.emitirLineas(record, lineas)
    },

    agregarLinea(record) {
      this.emitirLineas(record, [...this.lineasDe(record), this.lineaNueva()])
    },

    quitarLinea(record, i) {
      const lineas = this.lineasDe(record)
      lineas.splice(i, 1)
      this.emitirLineas(record, lineas)
    },

    lineaCalculada(l) {
      return calcularLinea(l)
    },

    // Aplica los totales calculados desde los artículos a los campos
    // fiscales del documento (Total, Base, Crédito Fiscal), con el
    // signo del documento (las notas de crédito restan).
    aplicarTotalesDesdeLineas(record) {
      const lineas = this.lineasDe(record)
      if (!lineas.length) {
        showToast('Agrega al menos un artículo para calcular los totales', { type: 'warning' })
        return
      }
      const t = calcularTotales({ detalles: lineas })
      const s = signoDocumento(record)
      const m = (v) => Math.round(Math.abs(v) * s * 100) / 100
      this.emitirCambio(record, {
        totalComprasIVA: m(t.totalGeneral),
        baseNacional: m(t.baseImponible),
        creditoFiscalNac: m(t.iva),
        noGravadas: m(t.exento)
      })
      showToast('Totales actualizados desde los artículos')
    },

    // === Maestro de proveedores (auto-completado) ===

    async cargarMaestroProveedores() {
      try {
        this.proveedores = await cargarProveedores({ force: true })
      } catch {
        this.proveedores = []
      }
    },

    datosProveedor(record) {
      if (!record) return null
      const rif = this.normalizeRif(record.proveedorRif || record.rif)
      if (!rif) return null
      return buscarProveedorEnLista(this.proveedores, rif)
    },

    puedeAutoCompletar(record) {
      const prov = this.datosProveedor(record)
      if (!prov) return false
      const vacio = (v) => v === undefined || v === null || v === '' || (typeof v === 'number' && v === 0)
      if (!record.proveedorRif) return true
      return vacio(record.nombreRazon) || vacio(record.condicion) ||
        vacio(record.diasCredito) || vacio(record.codigoCuenta) ||
        vacio(record.direccionFiscal) || vacio(record.porcentajeContribucion)
    },

    aplicarDatosProveedor(uid) {
      const record = this.records.find(r => r.uid === uid)
      const prov = this.datosProveedor(record)
      if (!record || !prov) return
      const cambios = autoCompletarProveedor(record, prov)
      if (!Object.keys(cambios).length) {
        showToast('El registro ya tiene los datos del maestro')
        return
      }
      this.$emit('update-record', uid, { ...record, ...cambios })
      showToast('Datos del proveedor aplicados')
    },

    onProveedorChange(record, rif) {
      const cambios = { proveedorRif: rif }
      const prov = buscarProveedorEnLista(this.proveedores, rif)
      if (prov) Object.assign(cambios, autoCompletarProveedor(record, prov, { forzar: true }))
      this.emitirCambio(record, cambios)
    },

    // === Retención de IVA ===

    retIvaSugerido(record) {
      if (!record) return null
      if (!record.porcentajeContribucion) return null
      return calcularRetIva(record)
    },

    aplicarRetIva(uid) {
      const record = this.records.find(r => r.uid === uid)
      if (!record) return
      const valor = calcularRetIva(record)
      if (valor === null) return
      this.$emit('update-record', uid, { ...record, retIVA: valor })
      showToast('Retención de IVA aplicada')
    },

    // 5c: el monto del documento no cuadra con el que calcula el sistema.
    retDiscrepa(record) {
      const calc = this.retIvaSugerido(record)
      if (calc === null) return false
      return Math.abs((Number(record.retIVA) || 0) - calc) > 0.01
    },

    // 5b: genera la retención desde la factura y abre el comprobante
    // para imprimirlo o bajarlo en PDF, sin salir de la pantalla.
    async generarRetencionYVer(record, tipo = 'iva') {
      if (!record || this.guardando) return
      if (tipo === 'iva' && this.retIvaSugerido(record) === null) {
        await showChoice('Esta factura no tiene base imponible ni porcentaje de contribución, así que no se puede calcular la retención de IVA.', {
          title: 'Retención de IVA',
          options: [{ value: 'ok', label: 'Entendido' }]
        })
        return
      }
      if (tipo === 'islr' && !String(record.conceptoIslr || '').trim()) {
        await showChoice('Esta factura no trae concepto de I.S.L.R. Elige el concepto en el campo «Concepto» y vuelve a pulsar el botón.', {
          title: 'Retención de I.S.L.R.',
          options: [{ value: 'ok', label: 'Entendido' }]
        })
        return
      }
      const estado = await this.guardarRegistro(record.uid, { avisar: false, tipo })
      if (estado !== 'ok') return
      const numero = tipo === 'iva'
        ? record.comprobanteIVA
        : (record.comprobanteISLR || record.comprobanteIVA)
      if (!numero) return
      this.$router.push({ name: 'compras-retenciones', query: { comprobante: numero } })
    },

    // === Persistencia en base de datos ===

    async refrescarEstadoSync() {
      try {
        const locales = await getDocumentosLocales()
        const estado = {}
        for (const d of locales) {
          estado[d.uid] = d.sincronizado === 1 ? 'guardado' : 'pendiente'
        }
        this.syncEstado = estado
      } catch {
        this.syncEstado = {}
      }
    },

    estadoSync(record) {
      if (!record || !record.uid) return ''
      return this.syncEstado[record.uid] || ''
    },

    // Punto 13: convierte la miniatura (object URL, que muere al
    // recargar) en una imagen compacta que viaja con el documento y
    // se guarda en IndexedDB. Si no hay miniatura o no se puede
    // convertir, el documento se guarda sin imagen (como antes).
    async adjuntarImagen(plano, record) {
      const src = record && record.miniatura
      if (!src || !plano) return
      plano.imagen = await imagenCompacta(src)
    },

    async guardarRegistro(uid, opciones = {}) {
      const { avisar = true, tipo = 'ambas' } = opciones
      const record = this.records.find(r => r.uid === uid)
      if (!record) return
      this.guardando = true
      try {
        const duplicados = await buscarDuplicados([record])
        if (duplicados.length) {
          this.marcarDuplicado(record.uid, duplicados[0].mensaje, duplicados[0].verUid)
          showToast(duplicados[0].mensaje, { type: 'error' })
          return 'error'
        }
        const { generados, cancelados } = await this.generarRetencionesDe([record], tipo)
        if (cancelados.includes(record.uid)) {
          showToast('Guardado cancelado: no se modificó el monto retenido.', { type: 'warning' })
          return 'cancelado'
        }
        const plano = aPlano(record)
        await this.adjuntarImagen(plano, record)
        const res = await guardarDocumentos([plano], { revisarDuplicados: false })
        if (res.duplicados && res.duplicados.length) {
          this.marcarDuplicado(record.uid, res.duplicados[0].mensaje, res.duplicados[0].verUid)
          showToast(res.duplicados[0].mensaje, { type: 'error' })
          return 'error'
        }
        if (res.offline) {
          this.syncEstado = { ...this.syncEstado, [record.uid]: 'pendiente' }
          showToast('Sin conexión con la API: se guardó localmente y se sincronizará luego', { type: 'warning' })
          return 'offline'
        }
        if (res.errores && res.errores.length) {
          this.syncEstado = { ...this.syncEstado, [record.uid]: 'error' }
          showToast('No se pudo guardar el registro', { type: 'error' })
          return 'error'
        }
        this.syncEstado = { ...this.syncEstado, [record.uid]: 'guardado' }
        await this.aprenderCuenta(record)
        showToast('Registro guardado en la base de datos')
        this.$emit('saved')
        if (avisar && generados.length) this.avisarRetenciones(generados)
        return 'ok'
      } catch (e) {
        this.syncEstado = { ...this.syncEstado, [record.uid]: 'error' }
        showToast('Error al guardar: ' + (e.message || e), { type: 'error' })
        return 'error'
      } finally {
        this.guardando = false
      }
    },

    // Deja el registro en rojo con el motivo para que no se vuelva a
    // intentar guardar mientras el usuario lo corrige. `verUid` es el
    // documento ya guardado que choca (si se conoce): permite abrirlo
    // desde el aviso con "Ver el documento guardado".
    marcarDuplicado(uid, mensaje, verUid = null) {
      this.duplicados = { ...this.duplicados, [uid]: { mensaje, verUid: verUid || null } }
      this.syncEstado = { ...this.syncEstado, [uid]: 'error' }
    },

    async guardarTodos() {
      if (!this.records.length) return
      // Nunca guardar registros con errores de validación (sin fecha, sin
      // RIF, sin importes... ni repetidos): contaminarían el Libro, el
      // Dashboard, CxP y la contabilidad. Se quedan en pantalla para que
      // el usuario los corrija; el resto sí se guarda.
      const conError = []
      const listos = []
      for (const r of this.records) {
        (this.avisosDe(r).some((a) => a.nivel === 'error') ? conError : listos).push(r)
      }
      if (!listos.length) {
        showToast(`No se guardó nada: ${conError.length} registro(s) tienen errores (fecha, RIF, importes o repetidos). Corrígelos primero.`, { type: 'error' })
        return
      }

      // Duplicados aparte: se dice cuáles son y no frenan el resto
      // del lote (una factura repetida no arruina las demás).
      const repetidos = new Map()
      for (const r of conError) {
        if (this.duplicados[r.uid]) repetidos.set(r.uid, this.duplicados[r.uid])
      }
      const duplicados = await buscarDuplicados(listos)
      const unicos = []
      for (const r of listos) {
        const dup = duplicados.find((d) => d.uid === r.uid)
        if (dup) repetidos.set(r.uid, { mensaje: dup.mensaje, verUid: dup.verUid || null })
        else unicos.push(r)
      }
      if (repetidos.size) {
        const mapa = { ...this.duplicados }
        const estados = { ...this.syncEstado }
        for (const [uid, info] of repetidos) {
          mapa[uid] = info
          estados[uid] = 'error'
        }
        this.duplicados = mapa
        this.syncEstado = estados
      }
      const otrosError = conError.length - repetidos.size
      if (!unicos.length) {
        showToast(`No se guardó nada: ${repetidos.size} factura(s) ya están en la base de datos${otrosError ? ` y ${otrosError} registro(s) tienen otros errores` : ''}.`, { type: 'error' })
        return
      }
      if (otrosError > 0) {
        showToast(`${otrosError} registro(s) con errores no se guardaron; se quedan para corregir.`, { type: 'warning' })
      }

      this.guardando = true
      try {
        const { generados, cancelados } = await this.generarRetencionesDe(unicos)
        // 5c: registros cuyo monto retenido no cuadra y que el usuario
        // decidió no corregir: no entran a la base.
        const guardables = cancelados.length
          ? unicos.filter((r) => !cancelados.includes(r.uid))
          : unicos
        if (cancelados.length) {
          showToast(`${cancelados.length} registro(s) no se guardaron: se canceló la corrección del monto retenido.`, { type: 'warning' })
        }
        if (!guardables.length) return
        // IndexedDB hace "structured clone" y no acepta los objetos
        // reactivos de Vue (payload.retenciones, payload.totales): se
        // pasan en copia plana o el guardado falla con DataCloneError.
        const planos = guardables.map((r) => aPlano(r))
        // Punto 13: la miniatura de cada registro se convierte en
        // imagen compacta y viaja con su documento a IndexedDB.
        const porUid = new Map(guardables.map((r) => [r.uid, r]))
        await Promise.all(planos.map((p) => this.adjuntarImagen(p, porUid.get(p.uid))))
        const res = await guardarDocumentos(planos, { revisarDuplicados: false })
        const estado = { ...this.syncEstado }
        if (res.offline) {
          for (const r of guardables) estado[r.uid] = 'pendiente'
          showToast(`API no disponible: ${guardables.length} registro(s) en cola local`, { type: 'warning' })
        } else if (res.duplicados && res.duplicados.length) {
          const mapa = { ...this.duplicados }
          for (const d of res.duplicados) {
            estado[d.uid] = 'error'
            mapa[d.uid] = { mensaje: d.mensaje, verUid: d.verUid || null }
          }
          this.duplicados = mapa
          showToast(res.duplicados[0].mensaje, { type: 'error' })
          if (res.guardados) this.$emit('saved')
        } else {
          for (const r of guardables) estado[r.uid] = 'guardado'
          const err = res.errores ? res.errores.length : 0
          if (err) {
            showToast(`${res.guardados} guardados, ${err} con error`, { type: 'warning' })
          } else if (repetidos.size) {
            showToast(`${res.guardados} registro(s) guardados. ${repetidos.size} repetido(s) no entraron: ya estaban en la base.`, { type: 'warning' })
          } else {
            showToast(`${res.guardados} registro(s) guardados en la base de datos`)
          }
          if (!err) await Promise.all(guardables.map((r) => this.aprenderCuenta(r)))
          this.$emit('saved')
        }
        if (generados.length && res.guardados > 0) this.avisarRetenciones(generados)
        this.syncEstado = estado
      } catch (e) {
        showToast('Error al guardar: ' + (e.message || e), { type: 'error' })
      } finally {
        this.guardando = false
      }
    },

    // ---- Punto 5 del plan: la retención se genera al guardar ----
    // Antes solo Compras diarias calculaba la retención; desde
    // Procesar el documento se guardaba sin comprobante y por eso el
    // cliente "no encontraba el módulo". Aquí se calcula con las
    // mismas reglas (alícuota, % de contribución, concepto ISLR) y se
    // guarda el comprobante en el propio documento.
    async generarRetencionesDe(registros, tipo = 'ambas') {
      // 5c: si el usuario cancela la corrección del monto, el registro
      // no se guarda (el uid se devuelve en `cancelados`).
      const cancelados = []
      const porGenerar = (registros || []).filter((r) => {
        // Ya tiene comprobante del tipo pedido: no se le asigna otro.
        if (tipo !== 'islr' && String(r.comprobanteIVA || '').trim()) return false
        if (tipo === 'islr' && String(r.comprobanteISLR || '').trim()) return false
        const conMonto = Number(r.retIVA) > 0
        const porCalcular = Number(r.baseNacional) > 0 && Number(r.porcentajeContribucion) > 0
        // 5b: factura con concepto de ISLR (aunque no tenga % de contribución).
        const conConcepto = Number(r.baseNacional) > 0 && String(r.conceptoIslr || '').trim()
        return conMonto || porCalcular || conConcepto
      })
      if (!porGenerar.length) return { generados: [], cancelados }
      try {
        const [parametros, conceptos, docs] = await Promise.all([
          cargarParametros(),
          cargarConceptos().catch(() => []),
          listarDocumentos().catch(() => ({ documentos: [] }))
        ])
        const listaConceptos = (parametros.conceptos && parametros.conceptos.length)
          ? parametros.conceptos
          : conceptos
        let secuencia = siguienteSecuenciaRetenciones((docs && docs.documentos) || [])
        const generados = []
        for (const r of porGenerar) {
          const ficha = facturaDeRegistroLibro(r)
          const totales = calcularTotales(ficha, parametros.tasaIGTF)
          const ret = calcularRetenciones(ficha, {
            totales,
            unidadTributaria: parametros.unidadTributaria,
            conceptos: listaConceptos,
            secuencia
          })
          // 5c: el monto retenido lo calcula el sistema. Si el documento
          // trae uno distinto (el caso del cliente: 75,00 de retención
          // sobre un IVA de 68.289,12) no se guarda en silencio: se
          // pregunta cuál manda. Sin monto en el papel, gana el cálculo.
          const venido = Number(r.retIVA) || 0
          let retIva = venido > 0 ? venido : ret.retIva
          // Solo se cuestiona el monto cuando el sistema pudo calcular
          // (sin % de contribución no hay con qué comparar).
          if (tipo !== 'islr' && venido > 0 && ret.retIva > 0 && Math.abs(venido - ret.retIva) > 0.01) {
            const rta = await showChoice(
              `El monto retenido de este documento (${this.formatAmount(venido)}) no coincide con el que calcula el sistema (${this.formatAmount(ret.retIva)}). ¿Cuál guardamos?`,
              {
                title: 'Monto retenido',
                options: [
                  { value: 'sistema', label: 'El del sistema', primary: true },
                  { value: 'documento', label: 'El del documento' },
                  { value: 'cancelar', label: 'Cancelar el guardado' }
                ]
              }
            )
            if (rta === 'cancelar') {
              cancelados.push(r.uid)
              continue
            }
            retIva = rta === 'sistema' ? ret.retIva : venido
          }
          if (!(retIva > 0) && !(ret.retIslr > 0)) continue
          // Al generar solo el ISLR no se toca el comprobante de IVA que
          // el documento ya tenga (no se le asigna otro número).
          const conservarIva = tipo === 'islr' && String(r.comprobanteIVA || '').trim()
          if (!conservarIva) {
            r.retIVA = retIva
            r.comprobanteIVA = ret.comprobanteIVA
            r.fechaIVA = ret.fechaRetencion
          }
          r.payload = {
            ...(r.payload || {}),
            retenciones: { ...ret, retIva },
            totales,
            origenModulo: 'procesar'
          }
          if (ret.retIslr > 0) {
            r.retIslr1 = ret.retIslrPrincipal
            r.islr1 = (ret.detalleIslr && (ret.detalleIslr.codigoSeniat || ret.detalleIslr.codigo)) || ''
            r.comprobanteISLR = ret.comprobanteISLR
          }
          secuencia += 1
          const ivaEmitido = conservarIva ? (Number(r.retIVA) || 0) : retIva
          generados.push({
            comprobante: ivaEmitido > 0 ? (conservarIva ? r.comprobanteIVA : ret.comprobanteIVA) : (ret.comprobanteISLR || ret.comprobanteIVA),
            comprobanteISLR: ret.comprobanteISLR,
            iva: ivaEmitido,
            islr: ret.retIslr
          })
        }
        return { generados, cancelados }
      } catch (e) {
        // Sin parámetros o sin conceptos no se calcula: el documento
        // se guarda igual (sin retención) y se avisa en consola.
        console.warn('No se pudieron generar las retenciones:', e)
        return { generados: [], cancelados: [] }
      }
    },

    // Aviso visible al guardar (punto 5b): dice qué comprobantes se
    // emitieron y ofrece ir al módulo de Retenciones a verlos/imprimirlos.
    async avisarRetenciones(generados) {
      if (!generados || !generados.length) return
      const partes = generados.slice(0, 4).map((g) =>
        `IVA ${g.comprobante} — ${this.formatAmount(g.iva)}${g.islr > 0 ? ` (ISLR ${this.formatAmount(g.islr)})` : ''}`
      )
      const resto = generados.length > 4 ? ` …y ${generados.length - 4} más` : ''
      const opcion = await showChoice(
        `Se generó la retención de ${generados.length} factura(s): ${partes.join(' · ')}${resto}. ` +
        'Ya está en Operaciones → Retenciones: allí ves el comprobante o bajas el TXT/XML del SENIAT.',
        {
          title: 'Retención generada',
          options: [
            { value: 'retenciones', label: 'Ver retenciones', primary: true },
            { value: 'quedarse', label: 'Quedarme aquí' }
          ]
        }
      )
      if (opcion === 'retenciones' && generados[0]) {
        this.$router.push({ name: 'compras-retenciones', query: { comprobante: generados[0].comprobante } })
      }
    },

    // Debounce: en la edición en línea el registro cambia con cada
    // tecla; se espera a que el usuario deje de escribir y solo se
    // consulta el SENIAT con un RIF completo (letra + 9 dígitos).
    autoLookupAll() {
      if (this.autoLookupTimer) clearTimeout(this.autoLookupTimer)
      this.autoLookupTimer = setTimeout(() => {
        this.autoLookupTimer = null
        this.autoLookupEjecutar()
      }, 700)
    },

    autoLookupEjecutar() {
      this.records.forEach(record => {
        const rif = this.normalizeRif(record.rif)
        const busy = !!this.seniatBusy[record.uid]
        if (!/^[VEJPGC]\d{9}$/.test(rif)) return
        if (rif && !busy && !this.autoLookupPending.has(rif)) {
          this.autoLookupSeniat(record.uid)
        }
      })
    },

    async autoLookupSeniat(uid) {
      const record = this.records.find(r => r.uid === uid)
      if (!record) return
      const rif = this.normalizeRif(record.rif)
      if (!rif || this.autoLookupPending.has(rif)) return
      if (this.hasPorcentaje(record)) return

      this.autoLookupPending.add(rif)
      try {
        const cached = await lookupSharedCache(rif)
        if (!cached || !cached.ok || !cached.hit) return
        const current = this.records.find(r => r.uid === uid)
        if (!current || this.normalizeRif(current.rif) !== rif) return
        const nombreRazon = cached.nombreRazon || current.nombreRazon
        const porcentajeContribucion = cached.porcentajeContribucion
        const condicion = cached.condicion || current.condicion
        if (
          nombreRazon === current.nombreRazon &&
          porcentajeContribucion === current.porcentajeContribucion &&
          condicion === current.condicion
        ) return
        this.seniatError = { ...this.seniatError, [uid]: '' }
        this.$emit('update-record', uid, {
          ...current,
          nombreRazon,
          porcentajeContribucion,
          condicion
        })
      } catch {
        // Silencioso
      } finally {
        this.autoLookupPending.delete(rif)
      }
    },

    hasSeniatData(record) {
      return !!(record.nombreRazon || this.hasPorcentaje(record))
    },

    hasPorcentaje(record) {
      return record.porcentajeContribucion !== undefined &&
        record.porcentajeContribucion !== null &&
        record.porcentajeContribucion !== ''
    },

    async verificarSENIAT(uid) {
      const record = this.records.find((r) => r.uid === uid)
      if (!record) return
      const rif = this.normalizeRif(record.rif)
      if (!rif) return

      const ERROR_NAME = /no\s+coincide|el\s+c[dó]digo|la\s+imagen|rechazad|no\s+es\s+correcto/i
      if (record.nombreRazon && ERROR_NAME.test(record.nombreRazon)) {
        const cleaned = { ...record, nombreRazon: '' }
        this.$emit('update-record', uid, cleaned)
      }

      const controller = new AbortController()
      this.seniatControllers = { ...this.seniatControllers, [uid]: controller }
      this.seniatBusy = { ...this.seniatBusy, [uid]: true }
      this.seniatError = { ...this.seniatError, [uid]: '' }
      try {
        const res = await verificarRifEnSeniat(rif, {
          forceRefresh: true,
          signal: controller.signal,
          onCaptchaNeeded: (captcha) => this.requestManualCaptcha(controller.signal, captcha)
        })
        const current = this.records.find((r) => r.uid === uid)
        if (!current || this.normalizeRif(current.rif) !== rif) return
        this.$emit('update-record', uid, {
          ...current,
          nombreRazon: res.nombreRazon || current.nombreRazon,
          porcentajeContribucion: res.porcentajeContribucion,
          condicion: res.condicion || current.condicion
        })
        const nombre = (res.nombreRazon || current.nombreRazon || '').trim()
        const suffix = nombre
          ? ': ' + (nombre.length > 40 ? nombre.slice(0, 40) + '\u2026' : nombre)
          : ''
        showToast('RIF verificado' + suffix)
      } catch (e) {
        const cancelled = e && (e.name === 'AbortError' ||
          (e.message && e.message.startsWith('Verificación cancelada')))
        if (cancelled) {
          this.seniatError = { ...this.seniatError, [uid]: '' }
          playErrorSound()
          showToast('Verificación cancelada', { type: 'warning' })
        } else {
          this.seniatError = {
            ...this.seniatError,
            [uid]: (e && e.message) || 'No se pudo verificar el RIF'
          }
        }
      } finally {
        this.seniatBusy = { ...this.seniatBusy, [uid]: false }
        const c = this.seniatControllers[uid]
        if (c && !c.signal.aborted) c.abort()
        this.seniatControllers = { ...this.seniatControllers, [uid]: null }
        this.closeCaptchaModal()
      }
    },

    requestManualCaptcha(signal, captcha) {
      return new Promise((resolve, reject) => {
        // Si ya había una promesa pendiente (cierre inesperado), la cerramos
        // primero para no dejarla colgada: eso bloqueaba seniatBusy para siempre.
        this.closeCaptchaModal('Reemplazada por una nueva verificación')

        const state = { settled: false }
        const cleanup = () => {
          if (signal) signal.removeEventListener('abort', onAbort)
        }
        const doResolve = (value) => {
          if (state.settled) return
          state.settled = true
          cleanup()
          resolve(value)
        }
        const doReject = (err) => {
          if (state.settled) return
          state.settled = true
          cleanup()
          reject(err)
        }
        const onAbort = () => {
          const err = new Error('Verificación cancelada')
          err.name = 'AbortError'
          this.closeCaptchaModal()
          doReject(err)
        }

        this.captchaImage = captcha.imageBase64
        this.captchaModalVisible = true
        this.captchaPromiseResolve = doResolve
        this.captchaPromiseReject = doReject
        this.captchaPromiseCleanup = cleanup
        this.captchaPromiseState = state

        if (signal) {
          if (signal.aborted) {
            onAbort()
            return
          }
          signal.addEventListener('abort', onAbort, { once: true })
        }
      })
    },

    onCaptchaSubmit(codigo) {
      // Primero se resuelve (marca la promesa como resuelta) y luego se cierra:
      // si se hiciera al revés, closeCaptchaModal la rechazaría antes.
      const resolve = this.captchaPromiseResolve
      if (resolve) resolve(codigo)
      this.closeCaptchaModal()
    },

    onCaptchaCancel() {
      const reject = this.captchaPromiseReject
      if (reject) {
        const err = new Error('Verificación cancelada por el usuario')
        err.name = 'AbortError'
        reject(err)
      }
      this.closeCaptchaModal()
    },

    // Imagen inválida (p. ej. SENIAT devolvió 502): se rechaza sin AbortError
    // para que verificarRifEnSeniat vuelva a pedir un captcha nuevo.
    onCaptchaRetry() {
      const reject = this.captchaPromiseReject
      if (reject) {
        reject(new Error('La imagen del captcha no era válida. Solicitando una nueva...'))
      }
      this.closeCaptchaModal()
    },

    // Cierra el modal y garantiza que la promesa pendiente quede SIEMPRE
    // resuelta o rechazada (si no, verificarSENIAT queda colgado para siempre
    // y solo un Ctrl+F5 lo recupera). No toca la promesa si ya se resolvió.
    closeCaptchaModal(reason) {
      const state = this.captchaPromiseState
      const reject = this.captchaPromiseReject
      const cleanup = this.captchaPromiseCleanup
      const alreadySettled = !!(state && state.settled)
      this.captchaModalVisible = false
      this.captchaImage = ''
      this.captchaPromiseResolve = null
      this.captchaPromiseReject = null
      this.captchaPromiseCleanup = null
      this.captchaPromiseState = null
      if (typeof cleanup === 'function') cleanup()
      if (!alreadySettled && typeof reject === 'function') {
        const err = new Error(reason || 'Verificación cancelada')
        err.name = 'AbortError'
        reject(err)
      }
    },

    cancelarSENIAT(uid) {
      const c = this.seniatControllers[uid]
      if (c) c.abort()
    },

    // === Punto 6: clasificar el documento en una cuenta ===

    // Plan de cuentas (selector), reglas del motor y maestro de
    // artículos (para evaluar la categoría al sugerir).
    async cargarCatalogoCuentas() {
      try {
        const [cuentas, reglas, articulos] = await Promise.all([
          getCuentas().catch(() => []),
          getReglas().catch(() => []),
          getArticulos().catch(() => [])
        ])
        this.cuentasPlan = aPlano(cuentas) || []
        this.reglasCuentas = reglas || []
        this.articulosMaestro = articulos || []
      } catch {
        this.cuentasPlan = []
        this.reglasCuentas = []
        this.articulosMaestro = []
      }
      this.aplicarCuentaInicial()
    },

    // Contexto del documento para el motor: el registro del OCR
    // trae el RIF en `rif` (`proveedorRif` solo si hay maestro
    // asignado); sin este mapeo no se reconoce el proveedor y no
    // se aprende ni se sugiere nada.
    contextoDelDocumento(record) {
      return {
        ...record,
        proveedorRif: record.proveedorRif || record.rif,
        detalles: this.lineasDe(record)
      }
    },

    // Valor inicial: la cuenta que sugiere la regla para este
    // proveedor/artículos, solo si el registro no tiene cuenta y
    // solo una vez por registro (no se rellena lo que el usuario
    // borró a mano).
    aplicarCuentaInicial() {
      if (!this.reglasCuentas.length) return
      for (const r of this.records || []) {
        if (!r || !r.uid || r.codigoCuenta || this.cuentasAuto[r.uid]) continue
        const cod = cuentaInicial(this.reglasCuentas, this.contextoDelDocumento(r), this.articulosMaestro)
        if (cod) {
          this.cuentasAuto[r.uid] = true
          this.emitirCambio(r, { codigoCuenta: cod })
        }
      }
    },

    // Punto 6 (§8.4): la cuenta que el usuario eligió al clasificar
    // enseña la regla, para que la próxima factura del mismo proveedor
    // abra con esa cuenta ya sugerida.
    async aprenderCuenta(record) {
      if (!record || !record.codigoCuenta) return
      try {
        const ctx = contextoDesdeFactura(this.contextoDelDocumento(record), this.articulosMaestro)
        const { reglas, aprendio } = aprenderDeRegistro(this.reglasCuentas, ctx, record.codigoCuenta)
        if (!aprendio) return
        this.reglasCuentas = reglas
        await guardarRegla(aprendio)
      } catch { /* sin IndexedDB la regla vive solo en esta sesión */ }
    },

    // === Edición en línea ===
    // La tarjeta no tiene modo "formulario": cada valor se edita
    // dentro de la propia estructura y el cambio se emite al padre
    // en el momento (el padre reemplaza el registro y recalcula).

    emitirCambio(record, cambios) {
      this.$emit('update-record', record.uid, { ...record, ...cambios })
    },

    asignarTexto(record, campo, valor) {
      this.emitirCambio(record, { [campo]: valor })
    },

    // Número de control: al salir del campo queda siempre con el
    // prefijo 00- (pedido del cliente).
    normalizarControl(record) {
      const valor = normalizeControlNumber(record.nroControl)
      if (valor !== record.nroControl) this.emitirCambio(record, { nroControl: valor })
    },

    // Número sin signo (%, días, alícuotas): vacío -> '' para no
    // confundir "sin dato" con 0. Recalcula los derivados.
    asignarNumero(record, campo, valor) {
      const n = Number(valor)
      const limpio = valor === '' || !Number.isFinite(n) ? '' : n
      const cambios = { [campo]: limpio, ...recalcularDocumento({ ...record, [campo]: limpio }, campo) }
      this.emitirCambio(record, cambios)
    },

    // Monto del libro: en pantalla se escribe en positivo y se guarda
    // con el signo del documento (las notas de crédito restan).
    asignarMonto(record, campo, valor) {
      const monto = Math.round((Math.abs(Number(valor)) || 0) * signoDocumento(record) * 100) / 100
      const cambios = { [campo]: monto, ...recalcularDocumento({ ...record, [campo]: monto }, campo) }
      this.emitirCambio(record, cambios)
    },

    // Valor para los inputs de monto: siempre en positivo (el signo
    // negativo de las notas de crédito es interno: resta en el libro).
    montoVista(record, campo) {
      const n = Number(record[campo])
      return Number.isFinite(n) ? Math.abs(n) : ''
    },

    // Número sin signo para mostrar/editar (%, días, alícuotas).
    numeroVista(record, campo) {
      const v = record[campo]
      return v === '' || v === null || v === undefined ? '' : v
    },

    // === Acordeón del listado ===
    // Último registro (el recién procesado): el que se abre solo.
    ultimoUid() {
      const lista = this.records || []
      return lista.length ? lista[lista.length - 1].uid : null
    },

    // Abre/cierra la factura. Los clics sobre los botones de la
    // cabecera (guardar, eliminar, SENIAT…) no deben alternar.
    alternarFicha(evt, uid) {
      if (evt && evt.target && typeof evt.target.closest === 'function' &&
          evt.target.closest('button, a, input, select, textarea, label')) {
        return
      }
      // Si hay un campo sin guardar dentro de la tarjeta, el blur
      // dispara el change antes de ocultar el body: no se pierde.
      const activo = document.activeElement
      if (activo && typeof activo.blur === 'function' && this.$el && this.$el.contains(activo)) {
        activo.blur()
      }
      this.expandido = this.expandido === uid ? null : uid
    },

    // Número de documento para la fila resumida.
    nroDocumento(record) {
      if (record.tipoDocumento === 'nota_credito' && record.nroNotaCredito) {
        return `NC ${record.nroNotaCredito}`
      }
      if (record.tipoDocumento === 'nota_debito' && record.nroNotaDebito) {
        return `ND ${record.nroNotaDebito}`
      }
      if (record.nroControl) return `Ctrl ${record.nroControl}`
      if (record.nroFactura) return `F ${record.nroFactura}`
      return '—'
    },

    // Clase del contador de avisos de la fila resumida.
    claseAvisos(record) {
      const a = this.avisosDe(record)
      if (!a.length) return ''
      return a.some(x => x.nivel === 'error') ? 'error' : 'alerta'
    },

    // Alto que le queda a la pantalla por debajo de esta vista: es el
    // max-height del bloque, de modo que solo la lista scrollea y no
    // la app entera. Se recalcula al montar, al redimensionar y al
    // cambiar el listado.
    ajustarAltura() {
      const el = this.$el
      if (!el || typeof el.getBoundingClientRect !== 'function') return
      const eRect = el.getBoundingClientRect()
      // Desde AppShell el scroll del contenido vive en .content-area
      // (el documento ya no se mueve): el alto disponible es lo que
      // queda desde el inicio del bloque hasta el fondo visible de
      // ese contenedor; si quedó scrolleado por encima, no se cuenta
      // ese espacio (nunca más alto que su caja visible).
      const cont = typeof el.closest === 'function' ? el.closest('.content-area') : null
      let base
      if (cont) {
        const cRect = cont.getBoundingClientRect()
        // El padding inferior también cuenta en su scrollHeight: sin
        // descontarlo la lista empujaría 12-24px de scroll al contenedor.
        const pb = parseFloat(window.getComputedStyle(cont).paddingBottom) || 0
        base = Math.min(cRect.bottom - eRect.top - pb, cRect.height - pb)
      } else {
        const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight
        base = vh - eRect.top
      }
      const disponible = Math.round(base - 4)
      // Piso: si no queda un alto razonable (pantallas muy bajas),
      // no se constriñe y el scroll lo hace .content-area.
      const valor = disponible >= 260 ? `${disponible}px` : ''
      if (valor !== this.altoDisponible) this.altoDisponible = valor
    },

    // Marca el registro como pendiente de sincronizar en cuanto se
    // toca cualquier campo de la tarjeta (evento capturado).
    onCambioCampo(evt) {
      const uid = evt.currentTarget && evt.currentTarget.getAttribute('data-uid')
      if (uid && this.syncEstado[uid] !== 'pendiente') {
        this.syncEstado = { ...this.syncEstado, [uid]: 'pendiente' }
      }
    },

    // Al salir del campo RIF se compara con el valor anterior: si
    // cambió, el nombre/%/condición provienen del RIF anterior y se
    // limpian para forzar la re-verificación en el SENIAT.
    onRifFocus(record) {
      this.rifPrevio[record.uid] = record.rif || ''
    },

    onRifChange(record, valorRif) {
      const previo = this.rifPrevio[record.uid]
      delete this.rifPrevio[record.uid]
      if (previo === undefined) return
      const a = this.normalizeRif(previo)
      const b = this.normalizeRif(valorRif)
      if (!a || !b || a === b) return
      this.seniatError = { ...this.seniatError, [record.uid]: '' }
      this.emitirCambio(record, { nombreRazon: '', porcentajeContribucion: null, condicion: '' })
    },

    // Días de crédito y concepto ISLR: se muestran si ya tienen
    // valor o si el registro tiene proveedor maestro (de ahí salen).
    // La cuenta no depende de esto: su fila siempre está visible.
    cuentaVisible(record) {
      return !!(record.diasCredito || record.conceptoIslr || record.proveedorRif)
    },

    async handleDelete(uid) {
      const confirmed = await showConfirm('¿Eliminar este registro?', {
        confirmText: 'Eliminar',
        danger: true
      })
      if (confirmed) {
        this.$emit('delete-record', uid)
      }
    },

    formatAmount(val) {
      if (!val || val === 0) return '-'
      return new Intl.NumberFormat('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(Math.abs(val))
    },

    // Avisos fiscales de un registro guardado (validación en vivo).
    avisosDe(record) {
      const avisos = validarDocumento(record)
      // El duplicado va primero: es el único que impide guardar.
      const dup = this.duplicados[record.uid]
      if (dup) {
        avisos.unshift({
          nivel: 'error',
          campo: 'nroFactura',
          mensaje: dup.mensaje,
          verUid: dup.verUid || null
        })
      }
      return avisos
    },

    // Abre el documento ya guardado (Compras diarias → ficha) desde el
    // aviso de factura repetida: sirve para ver qué es lo repetido.
    verDocumentoGuardado(uid) {
      if (!uid) return
      this.$router
        .push({ path: '/compras/compras-diarias', query: { uid } })
        .catch(() => {})
    },

    // Revisa contra la base (local + API) qué registros ya existen.
    // Se ejecuta con debounce al editar y en seco antes de guardar.
    async revisarDuplicados() {
      try {
        const lista = await buscarDuplicados(this.records)
        this.duplicados = Object.fromEntries(
          lista.map((d) => [d.uid, { mensaje: d.mensaje, verUid: d.verUid || null }])
        )
      } catch {
        this.duplicados = {}
      }
      return this.duplicados
    },

    programarRevisionDuplicados() {
      if (this.dupTimer) clearTimeout(this.dupTimer)
      this.dupTimer = setTimeout(() => {
        this.dupTimer = null
        this.revisarDuplicados()
      }, 600)
    },

    totalRetenidoDe(record) {
      return totalRetenido(record)
    },

    totalAPagarDe(record) {
      return totalAPagar(record)
    },

    // Clasificar el documento ajusta los valores por defecto del tipo
    // (exportación: alícuota nacional 0; factura: 16 %) y fija el signo
    // de los montos (nota de crédito: todos negativos; resto: positivos).
    onTipoDocumentoChange(record, tipo) {
      this.emitirCambio(record, cambiosPorTipoDocumento(tipo, record))
    },

    // La compra siempre "01 - Reg" (campo bloqueado); solo las notas
    // de crédito/débito pueden elegir su código.
    tipoTransaccionVista(record) {
      return tipoTransaccionDel(record)
    },

    esNotaTransaccion(record) {
      return esTipoNota(record.tipoDocumento || 'factura')
    },

    docTypeLabel(type) {
      return etiquetaTipoDocumento(type)
    },

    isDoubtful(record, campo) {
      if (!record.handwritten) return false
      const c = record.confidencias && record.confidencias[campo]
      return c === 'media' || c === 'baja'
    }
  }
}
</script>

<style scoped>
/* Flex column: la cabecera y los chips se quedan arriba y solo
   .records-list crece con su propio scroll (max-height fija el
   script: alto que le queda a la pantalla bajo la cabecera). */
.preview {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* Solo la lista cede espacio: la cabecera y los resúmenes no se
   encogen cuando el bloque llega a su max-height. */
.preview > .section-header,
.preview > .source-summary,
.preview > .empty-state {
  flex-shrink: 0;
}

.record-thumb {
  display: block;
  max-width: 140px;
  max-height: 140px;
  object-fit: contain;
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 8px;
  margin: 4px 0 10px;
  background: #fff;
  cursor: zoom-in;
  transition: box-shadow 0.15s ease;
}

.record-thumb:hover {
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
}

.field-row.validacion .field-label { color: var(--warning, #b45309); }
.field-row.validacion.error .field-label { color: var(--error, #b91c1c); }
.field-row.validacion .field-value { color: var(--text-muted, #555); }
/* Enlace de acción dentro del aviso de factura repetida: abre el
   documento que ya está guardado (Compras diarias → ficha). */
.btn-ver-guardado {
  display: inline-block;
  margin-left: 8px;
  padding: 2px 10px;
  border: 1px solid var(--border, #cbd5e1);
  border-radius: 999px;
  background: var(--surface, #fff);
  color: var(--primary, #2563eb);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.btn-ver-guardado:hover {
  background: rgba(37, 99, 235, 0.08);
  border-color: var(--primary, #2563eb);
}
.aviso {
  font-size: 0.8rem;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(234, 88, 12, 0.08);
  color: #9a3412;
}
.aviso.error {
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* En pantallas angostas los botones pasan a la linea siguiente
     en vez de desbordar (antes "Limpiar" salia del viewport). */
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.section-header h2 { font-size: 1.1rem; color: var(--text); }

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.record-count {
  background: var(--primary);
  color: white;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 600;
}

.btn-clear {
  background: rgba(var(--error-rgb), 0.08);
  color: var(--error);
  border: 1px solid rgba(var(--error-rgb), 0.2);
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.btn-clear:hover { background: rgba(var(--error-rgb), 0.12); }

.btn-save {
  background: rgba(var(--primary-rgb), 0.1);
  color: var(--primary);
  border: 1px solid rgba(var(--primary-rgb), 0.25);
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.btn-save:hover:not(:disabled) { background: rgba(var(--primary-rgb), 0.18); }
.btn-save:disabled { opacity: 0.55; cursor: not-allowed; }

.sync-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 0.68rem;
  font-weight: 700;
  white-space: nowrap;
}

.sync-tag.guardado { background: rgba(var(--success-rgb, 34, 197, 94), 0.14); color: #16a34a; }
.sync-tag.pendiente { background: rgba(var(--warning-rgb, 245, 158, 11), 0.16); color: #b45309; }
.sync-tag.error { background: rgba(var(--error-rgb), 0.12); color: var(--error); }

.mini-btn {
  background: rgba(var(--primary-rgb), 0.1);
  color: var(--primary);
  border: 1px solid rgba(var(--primary-rgb), 0.25);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
  margin-left: 6px;
  transition: all 0.2s;
}

.mini-btn:hover { background: rgba(var(--primary-rgb), 0.2); }

.field-row.ret-iva {
  background: rgba(var(--warning-rgb, 245, 158, 11), 0.06);
  border-radius: 4px;
  padding: 6px 4px;
}

.source-summary { margin-bottom: 12px; }
.source-label { font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 6px; }
.source-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.source-chip {
  background: rgba(var(--primary-rgb), 0.08);
  color: var(--primary);
  padding: 4px 10px;
  border-radius: 16px;
  font-size: 0.72rem;
  font-weight: 600;
}

.record-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* Los chips y los botones se reordenan en pantallas angostas
     (los botones bajan a su propia linea) en vez de pisarse. */
  flex-wrap: wrap;
  gap: 6px 8px;
  padding: 10px 14px;
  background: rgba(var(--primary-rgb), 0.04);
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  user-select: none;
}

.record-header:hover { background: rgba(var(--primary-rgb), 0.08); }

.record-header:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}

/* Solo la factura abierta resalta, para ubicarla de un vistazo. */
.record-card.abierto { box-shadow: var(--shadow), inset 3px 0 0 var(--primary); }

.flecha {
  font-size: 0.7rem;
  color: var(--text-secondary);
  width: 12px;
  text-align: center;
}

/* === Fila resumida de las facturas cerradas === */
.record-resumen {
  display: flex;
  align-items: center;
  gap: 10px 16px;
  flex-wrap: wrap;
  padding: 9px 14px;
  font-size: 0.8rem;
  color: var(--text-secondary);
  cursor: pointer;
  border-top: 1px solid var(--divider-weak);
}

.record-resumen:hover { background: rgba(var(--primary-rgb), 0.03); }

.record-resumen:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}

.resumen-campo { white-space: nowrap; }

.resumen-nombre {
  color: var(--text);
  font-weight: 500;
  flex: 1 1 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.resumen-nro {
  background: rgba(var(--primary-rgb), 0.08);
  color: var(--primary);
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.72rem;
}

.resumen-total { color: var(--text); font-weight: 700; }

.resumen-avisos {
  background: rgba(var(--warning-rgb, 234, 88, 12), 0.12);
  color: var(--warning, #b45309);
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.72rem;
}

.resumen-avisos.error {
  background: rgba(var(--error-rgb), 0.12);
  color: var(--error);
}

.resumen-abrir {
  margin-left: auto;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--primary);
  white-space: nowrap;
}

.record-header-left { display: flex; align-items: center; gap: 8px; }

.record-num {
  font-weight: 700;
  color: var(--primary);
  font-size: 0.9rem;
}

.record-source {
  font-size: 0.68rem;
  background: rgba(var(--accent-rgb), 0.1);
  color: var(--accent);
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
}

.engine-tag {
  font-size: 0.68rem;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
}

.engine-tag.gemini,
.engine-tag.nvidia {
  background: rgba(var(--success-rgb), 0.12);
  color: var(--success);
}

.engine-tag.tesseract {
  background: var(--tesseract-bg);
  color: var(--text-secondary);
}

.doc-type-tag {
  font-size: 0.68rem;
  background: rgba(var(--primary-rgb), 0.08);
  color: var(--primary);
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
}

/* Etiqueta de destino: marca que el documento va al Libro de Ventas. */
.tag-venta {
  background: rgba(6, 118, 71, 0.14);
  color: #35c77a;
}

.engine-warning {
  background: rgba(var(--accent-rgb), 0.08);
  color: var(--accent);
  font-size: 0.75rem;
  padding: 6px 14px;
  border-left: 3px solid var(--accent);
  margin: 0;
}

.handwritten-banner {
  background: rgba(var(--accent-rgb), 0.1);
  color: var(--accent);
  font-size: 0.78rem;
  font-weight: 600;
  padding: 8px 14px;
  border-bottom: 1px solid rgba(var(--accent-rgb), 0.2);
  margin: 0;
}

.field-row.doubtful {
  background: rgba(var(--accent-rgb), 0.08);
  border-bottom: 1px solid rgba(var(--accent-rgb), 0.3);
  border-radius: 4px;
  padding: 6px 6px;
}

.field-row.doubtful .field-value {
  color: var(--accent);
  font-weight: 700;
}

.toggle-btn {
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.82rem;
  cursor: pointer;
  color: var(--primary);
  font-weight: 500;
}

/* El texto crudo desplegado es el segundo scrolleable del bloque:
   cede altura antes que la lista y baja con su propio scroll, de
   modo que abrirlo nunca saca las facturas de la pantalla. */
.raw-text-toggle {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.raw-sources {
  margin-top: 8px;
  align-self: stretch;
  flex: 0 1 auto;
  min-height: 72px;
  max-height: 34vh;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.raw-source-block { margin-bottom: 10px; }
.raw-source-name { font-size: 0.78rem; font-weight: 600; color: var(--text); margin-bottom: 4px; }

.raw-text-box {
  margin-top: 8px;
  background: #263238;
  color: #b0bec5;
  padding: 12px;
  border-radius: 8px;
  max-height: 200px;
  overflow: auto;
}

.raw-text-box pre {
  font-size: 0.72rem;
  font-family: 'Courier New', monospace;
  white-space: pre-wrap;
  word-break: break-all;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}

.empty-icon { font-size: 3rem; margin-bottom: 12px; }
.empty-state p { font-size: 1rem; color: var(--text); margin-bottom: 4px; }
.empty-hint { font-size: 0.82rem; color: var(--text-secondary); margin-bottom: 16px; }

.btn {
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-outline {
  background: transparent;
  border: 2px solid var(--primary);
  color: var(--primary);
}

.btn-outline:hover { background: rgba(var(--primary-rgb), 0.05); }

/* La lista es el ÚNICO contenedor con scroll de la pantalla: su
   alto viene del max-height del bloque (.preview) y el resto de la
   vista se queda fijo arriba. min-height: 0 es imprescindible para
   que un hijo flex pueda encogerse y scrollear. */
.records-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 2px 4px 2px 0;
}

.record-card {
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  /* Nunca se encoge: su overflow:hidden bajaría el mínimo
     automático a 0 y la flex de la lista la colapsaría. Si no
     cabe, la lista scrollea (esa es la idea). */
  flex-shrink: 0;
}

.record-actions { display: flex; gap: 4px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }

.seniat-btn {
  background: var(--surface);
  border: 1px solid var(--primary);
  color: var(--primary);
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.seniat-btn:hover:not(:disabled) { background: rgba(var(--primary-rgb), 0.08); }

.seniat-btn.revalidated {
  background: rgba(var(--success-rgb), 0.1);
  border-color: var(--success);
  color: var(--success);
}

.seniat-cancel {
  background: rgba(var(--error-rgb), 0.08);
  border: 1px solid var(--error);
  color: var(--error);
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.seniat-cancel:hover { background: rgba(var(--error-rgb), 0.15); }

.seniat-loading {
  background: rgba(var(--primary-rgb), 0.06);
  color: var(--primary);
  font-size: 0.75rem;
  padding: 6px 14px;
  border-left: 3px solid var(--primary);
  display: flex;
  align-items: center;
  gap: 6px;
}

.seniat-error {
  background: rgba(var(--error-rgb), 0.08);
  color: var(--error);
  font-size: 0.75rem;
  padding: 6px 14px;
  border-left: 3px solid var(--error);
}

.icon-btn {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.icon-btn.delete { background: rgba(var(--error-rgb), 0.08); color: var(--error); }
.icon-btn.delete:hover { background: rgba(var(--error-rgb), 0.15); }

.record-body { padding: 12px 14px; }

.field-row {
  display: flex;
  justify-content: space-between;
  padding: 5px 0;
  border-bottom: 1px solid var(--divider-weak);
  font-size: 0.82rem;
}

.field-label { color: var(--text-secondary); font-weight: 500; }
.field-value { color: var(--text); font-weight: 400; text-align: right; max-width: 60%; }
.field-value.amount { color: var(--primary); font-weight: 700; font-size: 0.9rem; }

/* 5b: botones para generar la retención desde la propia factura */
.field-row.ret-acciones {
  display: flex;
  gap: 6px;
  justify-content: flex-end;
  flex-wrap: wrap;
  border-bottom: none;
}
.field-row.ret-acciones .mini-btn { white-space: nowrap; }

/* 5c: monto retenido que no cuadra con el cálculo del sistema */
.field-row.ret-iva .field-value {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: flex-end;
  max-width: 68%;
}
.field-row.ret-iva .campo-inline[readonly] {
  background: rgba(var(--primary-rgb), 0.06);
  font-weight: 700;
  color: var(--primary);
}
.field-row.ret-iva.discreta .campo-inline {
  color: #b3261e;
  background: rgba(179, 38, 30, 0.08);
}

.field-row.highlight { background: rgba(var(--primary-rgb), 0.03); border-radius: 4px; padding: 8px 4px; }

/* === Secciones del formulario (Encabezado / Detalles / Retenciones / Totales) === */
.edit-seccion {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 18px 0 8px;
  padding-bottom: 5px;
  border-bottom: 2px solid rgba(var(--primary-rgb), 0.35);
}

.edit-seccion:first-of-type { margin-top: 6px; }

.edit-seccion h4 {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--primary);
}

.seccion-hint {
  font-size: 0.72rem;
  color: var(--text-secondary);
}

/* === Tabla de artículos (sección Detalles) === */
.tabla-detalles { overflow-x: auto; }

.tabla-detalles table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}

.tabla-detalles th {
  text-align: left;
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  color: var(--text-secondary);
  padding: 6px 6px;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

.tabla-detalles td {
  padding: 4px 6px;
  border-bottom: 1px solid var(--divider-weak);
  vertical-align: middle;
}

.tabla-detalles th.num,
.tabla-detalles td.num { text-align: right; }

.tabla-detalles .col-nro { width: 28px; text-align: center; color: var(--text-secondary); }
.tabla-detalles .col-desc { min-width: 160px; }
.tabla-detalles .col-acc { width: 36px; text-align: center; }

.tabla-detalles .celda {
  width: 100%;
  padding: 5px 6px;
  border: 1px solid transparent;
  border-radius: 5px;
  font-size: 0.8rem;
  background: transparent;
  color: var(--text);
  transition: border-color 0.15s, background 0.15s;
}

.tabla-detalles .celda:hover { border-color: var(--border); background: var(--background); }
.tabla-detalles .celda:focus { outline: none; border-color: var(--primary); background: var(--background); }
.tabla-detalles .celda.num { text-align: right; min-width: 64px; }

/* Sin flechas de incremento: comen ancho y las celdas se recortan. */
.tabla-detalles input.celda[type="number"]::-webkit-outer-spin-button,
.tabla-detalles input.celda[type="number"]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.tabla-detalles input.celda[type="number"] { appearance: textfield; -moz-appearance: textfield; }

.detalles-acciones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.detalles-vacio {
  margin: 8px 0 0;
  font-size: 0.78rem;
  color: var(--text-secondary);
  font-style: italic;
}

/* === Secciones: Encabezado en 2 columnas; Retenciones | Totales en par === */
.encab-layout {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 14px;
  align-items: start;
}

.encab-campos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 18px;
}

.encab-campos .field-row.full { grid-column: 1 / -1; }

/* Retenciones y Totales, lado a lado en dos columnas parejas. */
.dos-columnas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
  align-items: start;
}

.col-seccion { min-width: 0; }

.ret-campos,
.tot-campos {
  display: grid;
  grid-template-columns: 1fr;
}

.ret-campos .field-row:last-child,
.tot-campos .field-row:last-child { border-bottom: none; }

/* Punto 6: fila "Clasificar en cuenta" con selector del plan */
.cuenta-wrap {
  flex: 1;
  max-width: 62%;
  min-width: 200px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.cuenta-hint { color: var(--text-secondary); font-size: 0.68rem; line-height: 1.35; }

/* === Edición en línea: el valor se edita dentro de la propia fila
       (sin formulario aparte: borde solo al pasar el cursor/foco). === */
.campo-inline {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid transparent;
  border-radius: 5px;
  font-family: inherit;
  font-size: 0.82rem;
  color: var(--text);
  background: transparent;
  text-align: right;
  transition: border-color 0.15s, background 0.15s;
}

.campo-inline.num { font-variant-numeric: tabular-nums; }
.campo-inline.amount { color: var(--primary); font-weight: 700; }

/* Filas completas (nombre, dirección, proveedor): texto a la izquierda. */
.field-row.full .campo-inline { text-align: left; }

.campo-inline:hover { border-color: var(--border); background: var(--background); }
.campo-inline:focus { outline: none; border-color: var(--primary); background: var(--background); }
.campo-inline::placeholder { color: var(--text-secondary); opacity: 0.55; }

select.campo-inline { cursor: pointer; }

.btn-add {
  width: 100%;
  margin-top: 12px;
  padding: 14px;
  background: var(--surface);
  border: 2px dashed var(--border);
  border-radius: var(--radius);
  color: var(--primary);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  /* Idem que las tarjetas: dentro de la flex de la lista se
     encogería en vez de dejar pasar el scroll. */
  flex-shrink: 0;
}

.btn-add:hover { border-color: var(--primary); background: rgba(var(--primary-rgb), 0.02); }

@media (max-width: 480px) {
  .encab-layout { grid-template-columns: 1fr; }
  .encab-layout .record-thumb { margin: 0 auto 8px; }
  .encab-campos { grid-template-columns: 1fr; }
  .dos-columnas { grid-template-columns: 1fr; }
}
</style>

