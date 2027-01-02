<template>
  <div class="nom-view">
    <!-- ===================== LISTADO DE NÓMINAS ===================== -->
    <template v-if="!editandoNomina">
      <ReportHeader
        title="Nómina"
        icon="&#128187;"
        badge="Gestión de nómina y retenciones ISLR trabajadores"
        accent="#0d9488"
        subtitle="Procesa nómina mensual, calcula asignaciones, deducciones y retención ISLR de empleados."
      >
        <template #actions>
          <button class="btn" :disabled="cargando" @click="cargar">Ver (F5)</button>
          <button class="btn btn-primary" @click="nuevaNomina">+ Nueva Nómina</button>
        </template>
      </ReportHeader>

      <div class="card">
        <div class="filtros">
          <div class="filtro">
            <label>Período</label>
            <input v-model="filtros.periodo" class="input" type="month" />
          </div>
          <div class="filtro">
            <label>Estado</label>
            <select v-model="filtros.estado" class="input">
              <option value="">Todos</option>
              <option v-for="s in estadosNomina" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </div>
          <div class="filtro filtro-buscar">
            <label>Buscar</label>
            <input v-model="filtros.busqueda" class="input" type="search" placeholder="Período, observaciones…" />
          </div>
        </div>

        <div class="toolbar">
          <span class="count">{{ filtradas.length }} de {{ nominas.length }} nóminas</span>
          <span v-if="origen === 'local'" class="sync-tag pendiente">Modo local</span>
        </div>

        <div v-if="filtradas.length" class="table-scroll">
          <table class="nom-table">
            <thead>
              <tr>
                <th>Período</th>
                <th>Fecha Proceso</th>
                <th>Estado</th>
                <th>Empleados</th>
                <th class="num">Total Asignaciones</th>
                <th class="num">Total Deducciones</th>
                <th class="num">Total ISLR</th>
                <th class="num">Neto a Pagar</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="n in filtradas"
                :key="n.uid"
                :class="{ selected: seleccionada && seleccionada.uid === n.uid }"
                @click="seleccionada = n"
              >
                <td class="mono">{{ n.periodo }}</td>
                <td>{{ fechaMostrar(n.fechaProceso) }}</td>
                <td><span class="pill estado-pill">{{ estadoLabel(n.estado) }}</span></td>
                <td>{{ n.empleadosProcesados }}</td>
                <td class="num">{{ dinero(n.totalAsignaciones) }}</td>
                <td class="num">{{ dinero(n.totalDeducciones) }}</td>
                <td class="num">{{ dinero(n.totalIslr) }}</td>
                <td class="num fuerte">{{ dinero(n.totalNeto) }}</td>
                <td class="row-actions">
                  <button class="btn btn-small" @click.stop="abrirNomina(n)">Ver</button>
                  <button v-if="n.estado === 'borrador'" class="btn btn-small" @click.stop="calcularNomina(n)">Calcular</button>
                  <button v-if="canDelete && n.estado !== 'pagada'" class="btn btn-small btn-danger" @click.stop="eliminarNomina(n)">Eliminar</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="empty-state">
          <p v-if="cargando">Cargando nóminas…</p>
          <p v-else-if="nominas.length">No hay nóminas que coincidan con los filtros.</p>
          <p v-else>
            No hay nóminas registradas. Pulsa «+ Nueva Nómina» para crear una.
          </p>
        </div>
      </div>
    </template>

    <!-- ===================== FICHA DE NÓMINA ===================== -->
    <template v-else>
      <div class="cd-head">
        <div>
          <h2>{{ esNueva ? 'Nueva Nómina' : `Nómina ${nomina.periodo}` }}</h2>
          <p class="sub">
            {{ esNueva ? 'Ficha nueva' : `${nomina.empleadosProcesados} empleados · Estado: ${estadoLabel(nomina.estado)}` }}
          </p>
        </div>
        <div class="head-actions">
          <button class="btn btn-volver" :disabled="guardando" @click="volverSeguro">
            &#8592; Volver a Nómina
          </button>
        </div>
      </div>

      <div class="card ficha">
        <!-- Barra de ACCIONES de la ficha. La creación de nóminas
             vive en «+ Nueva Nómina» del listado y las secciones de
             la ficha solo en .tabs (antes estaban duplicadas aquí). -->
        <div class="ficha-toolbar">
          <button class="btn btn-primary" :disabled="guardando" @click="guardarNomina">
            {{ guardando ? 'Guardando…' : 'Guardar(F2)' }}
          </button>
          <button class="btn" :disabled="guardando || esNueva || nomina.estado !== 'borrador'" @click="calcularNominaActual">Calcular (F9)</button>
          <button v-if="nomina.estado === 'calculada'" class="btn btn-primary" :disabled="guardando" @click="pagarNomina">Marcar Pagada</button>
          <button class="btn btn-danger" :disabled="guardando || esNueva" @click="eliminarNominaActual">Eliminar(F11)</button>
          <button class="btn" :disabled="guardando" @click="cancelarNomina">Cancelar(F12)</button>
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
            <!-- ---------- Empleados ---------- -->
            <div v-if="tab === 'empleados'" class="tab-body">
              <div class="det-toolbar">
                <button class="btn" type="button" @click="abrirEmpleadoModal">+ Empleado</button>
                <input v-model="busquedaEmpleados" class="input filtro-emp" type="search" placeholder="Filtrar empleados…" />
              </div>
              <div class="table-scroll">
                <table class="emp-table">
                  <thead>
                    <tr>
                      <th>Cédula</th>
                      <th>Nombre Completo</th>
                      <th>Cargo</th>
                      <th>Depto</th>
                      <th>Fecha Ingreso</th>
                      <th class="num">Salario Base</th>
                      <th class="num">Salario Integral</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="e in empleadosFiltrados" :key="e.uid">
                      <td class="mono">{{ e.cedula }}</td>
                      <td>{{ e.nombre }} {{ e.apellido }}</td>
                      <td>{{ e.cargo }}</td>
                      <td>{{ e.departamento || '—' }}</td>
                      <td>{{ fechaMostrar(e.fechaIngreso) }}</td>
                      <td class="num">{{ dinero(e.salarioBase) }}</td>
                      <td class="num">{{ dinero(e.salarioIntegral || e.salarioBase * 1.3) }}</td>
                      <td><span class="pill" :class="{ ok: e.activo, warn: !e.activo }">{{ e.activo ? 'Activo' : 'Inactivo' }}</span></td>
                      <td class="row-actions">
                        <button class="btn btn-small" @click.stop="editarEmpleado(e)">Editar</button>
                        <button v-if="canDelete" class="btn btn-small btn-danger" @click.stop="eliminarEmpleado(e)">×</button>
                      </td>
                    </tr>
                    <tr v-if="!empleadosFiltrados.length">
                      <td colspan="9" class="sin-lineas">No hay empleados. Pulsa «+ Empleado» para crear uno.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- ---------- Conceptos de Nómina ---------- -->
            <div v-else-if="tab === 'conceptos'" class="tab-body">
              <div class="det-toolbar">
                <button class="btn" type="button" @click="abrirConceptoModal">+ Concepto</button>
                <select v-model="filtroTipoConcepto" class="input filtro-conc" @change="filtrarConceptos">
                  <option value="">Todos</option>
                  <option value="asignacion">Asignaciones</option>
                  <option value="deduccion">Deducciones</option>
                </select>
              </div>
              <div class="table-scroll">
                <table class="conc-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Tipo</th>
                      <th>Cálculo</th>
                      <th>Base</th>
                      <th>Monto / %</th>
                      <th>ISLR</th>
                      <th>Activo</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="c in conceptosFiltrados" :key="c.codigo">
                      <td class="mono">{{ c.codigo }}</td>
                      <td>{{ c.nombre }}</td>
                      <td><span class="pill" :class="c.tipo === 'asignacion' ? 'pill-asig' : 'pill-ded'">{{ c.tipo }}</span></td>
                      <td>{{ calculoLabel(c.calculo) }}</td>
                      <td>{{ baseLabel(c.baseCalculo) }}</td>
                      <td class="num">
                        <span v-if="c.calculo === 'fijo'">{{ dinero(c.montoFijo) }}</span>
                        <span v-else-if="c.calculo === 'porcentual'">{{ c.porcentaje }}%</span>
                        <span v-else>Fórmula</span>
                      </td>
                      <td><span class="pill" :class="{ ok: c.afectaIslr }">{{ c.afectaIslr ? 'Sí' : 'No' }}</span></td>
                      <td><span class="pill" :class="{ ok: c.activo }">{{ c.activo ? 'Sí' : 'No' }}</span></td>
                      <td class="row-actions">
                        <button class="btn btn-small" @click.stop="editarConcepto(c)">Editar</button>
                        <button v-if="canDelete" class="btn btn-small btn-danger" @click.stop="eliminarConcepto(c)">×</button>
                      </td>
                    </tr>
                    <tr v-if="!conceptosFiltrados.length">
                      <td colspan="9" class="sin-lineas">No hay conceptos. Pulsa «+ Concepto» para crear uno.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- ---------- Detalle de Cálculo (por empleado) ---------- -->
            <div v-else-if="tab === 'detalle'" class="tab-body">
              <div class="det-toolbar">
                <label>Empleado:</label>
                <select v-model="empleadoDetalleUid" class="input" style="max-width:300px">
                  <option value="">Seleccione empleado…</option>
                  <option v-for="e in empleadosActivos" :key="e.uid" :value="e.uid">{{ e.nombre }} {{ e.apellido }} ({{ e.cedula }})</option>
                </select>
                <button class="btn" :disabled="!empleadoDetalleUid" @click="calcularEmpleadoDetalle">Calcular</button>
              </div>

              <div v-if="detalleEmpleado" class="detalle-emp">
                <h4>{{ detalleEmpleado.nombre }} {{ detalleEmpleado.apellido }} — C.I. {{ detalleEmpleado.cedula }} — {{ detalleEmpleado.cargo }}</h4>
                <div class="grid-resumen">
                  <div class="resumen-box asig"><span>Total Asignaciones</span><strong>{{ dinero(detalleEmpleado.totalAsignaciones) }}</strong></div>
                  <div class="resumen-box ded"><span>Total Deducciones</span><strong>{{ dinero(detalleEmpleado.totalDeducciones) }}</strong></div>
                  <div class="resumen-box islr"><span>Retención ISLR</span><strong>{{ dinero(detalleEmpleado.retencionIslr) }}</strong></div>
                  <div class="resumen-box neto"><span>Neto a Pagar</span><strong>{{ dinero(detalleEmpleado.neto) }}</strong></div>
                </div>

                <h5>Asignaciones</h5>
                <table class="mini-table">
                  <thead><tr><th>Concepto</th><th>Base</th><th class="num">Monto</th><th>ISLR</th></tr></thead>
                  <tbody>
                    <tr v-for="l in detalleEmpleado.lineas.filter(x => x.tipo === 'asignacion')" :key="l.conceptoCodigo">
                      <td>{{ l.conceptoNombre }}</td>
                      <td>{{ l.baseCalculo ? dinero(l.baseCalculo) : '—' }}</td>
                      <td class="num">{{ dinero(l.monto) }}</td>
                      <td><span class="pill" :class="{ ok: l.afectaIslr }">{{ l.afectaIslr ? 'Sí' : 'No' }}</span></td>
                    </tr>
                    <tr class="total"><td><strong>Subtotal</strong></td><td></td><td class="num"><strong>{{ dinero(detalleEmpleado.totalAsignaciones) }}</strong></td><td></td></tr>
                  </tbody>
                </table>

                <h5>Deducciones</h5>
                <table class="mini-table">
                  <thead><tr><th>Concepto</th><th>Base</th><th class="num">Monto</th><th>ISLR</th></tr></thead>
                  <tbody>
                    <tr v-for="l in detalleEmpleado.lineas.filter(x => x.tipo === 'deduccion')" :key="l.conceptoCodigo">
                      <td>{{ l.conceptoNombre }}</td>
                      <td>{{ l.baseCalculo ? dinero(l.baseCalculo) : '—' }}</td>
                      <td class="num">{{ dinero(l.monto) }}</td>
                      <td><span class="pill" :class="{ ok: l.afectaIslr }">{{ l.afectaIslr ? 'Sí' : 'No' }}</span></td>
                    </tr>
                    <tr class="total"><td><strong>Subtotal</strong></td><td></td><td class="num"><strong>{{ dinero(detalleEmpleado.totalDeducciones) }}</strong></td><td></td></tr>
                  </tbody>
                </table>
              </div>
              <p v-else class="muted">Seleccione un empleado y pulse «Calcular» para ver su desglose.</p>
            </div>

            <!-- ---------- Resumen de Nómina ---------- -->
            <div v-else class="tab-body">
              <div class="grid">
                <div class="field"><label>Período</label><input v-model="nomina.periodo" class="input" type="month" :disabled="!esNueva" /></div>
                <div class="field"><label>Fecha Proceso</label><input v-model="nomina.fechaProceso" class="input" type="date" /></div>
                <div class="field"><label>Fecha Pago</label><input v-model="nomina.fechaPago" class="input" type="date" /></div>
                <div class="field"><label>Estado</label>
                  <select v-model="nomina.estado" class="input" :disabled="esNueva">
                    <option v-for="s in estadosNomina" :key="s.value" :value="s.value">{{ s.label }}</option>
                  </select>
                </div>
                <div class="field field-wide"><label>Observaciones</label><input v-model="nomina.observaciones" class="input" /></div>
              </div>

              <div class="resumen-nomina" v-if="!esNueva">
                <h4>Totales Generales</h4>
                <div class="grid-resumen">
                  <div class="resumen-box asig"><span>Total Asignaciones</span><strong>{{ dinero(nomina.totalAsignaciones) }}</strong></div>
                  <div class="resumen-box ded"><span>Total Deducciones</span><strong>{{ dinero(nomina.totalDeducciones) }}</strong></div>
                  <div class="resumen-box islr"><span>Total ISLR Trabajadores</span><strong>{{ dinero(nomina.totalIslr) }}</strong></div>
                  <div class="resumen-box neto"><span>Neto a Pagar</span><strong>{{ dinero(nomina.totalNeto) }}</strong></div>
                </div>
                <div class="muted" style="margin-top:8px">
                  Empleados procesados: {{ nomina.empleadosProcesados }} · Estado: {{ estadoLabel(nomina.estado) }}
                </div>
              </div>
            </div>
          </div>

          <!-- Panel lateral -->
          <aside class="panel-nomina">
            <h3>Parámetros de Cálculo</h3>
            <div class="grid">
              <div class="field"><label>Unidad Tributaria (UT)</label><input v-model.number="unidadTributaria" class="input" type="number" step="0.01" min="0" /></div>
              <div class="field"><label>% IVSS Empleador</label><input v-model.number="parametrosIvssEmpleador" class="input" type="number" step="0.01" min="0" max="100" /></div>
              <div class="field"><label>% FAOV Empleador</label><input v-model.number="parametrosFaovEmpleador" class="input" type="number" step="0.01" min="0" max="100" /></div>
              <div class="field"><label>% INCES Empleador</label><input v-model.number="parametrosIncesEmpleador" class="input" type="number" step="0.01" min="0" max="100" /></div>
            </div>
            <hr style="margin:12px 0;border-color:var(--border)">
            <div class="totales-nomina">
              <div><span>Empleados Activos</span><strong>{{ empleadosActivos.length }}</strong></div>
              <div class="total"><span>Salario Base Promedio</span><strong>{{ dinero(salarioPromedio) }}</strong></div>
            </div>
          </aside>
        </div>
      </div>
    </template>

    <!-- ===== Modales ===== -->
    <!-- Empleado Modal -->
    <div v-if="modalEmpleado" class="modal-backdrop">
      <div class="modal modal-wide">
        <h3>{{ editandoEmpleado ? 'Editar Empleado' : 'Nuevo Empleado' }}</h3>
        <div class="grid">
          <div class="field"><label>Cédula *</label><input v-model="empForm.cedula" class="input" placeholder="V-12345678-9" /></div>
          <div class="field"><label>Nombre *</label><input v-model="empForm.nombre" class="input" /></div>
          <div class="field"><label>Apellido *</label><input v-model="empForm.apellido" class="input" /></div>
          <div class="field"><label>Fecha Nacimiento</label><input v-model="empForm.fechaNacimiento" class="input" type="date" /></div>
          <div class="field"><label>Sexo</label><select v-model="empForm.sexo" class="input"><option value="M">Masculino</option><option value="F">Femenino</option></select></div>
          <div class="field"><label>Estado Civil</label><select v-model="empForm.estadoCivil" class="input"><option value="S">Soltero</option><option value="C">Casado</option><option value="D">Divorciado</option><option value="V">Viudo</option></select></div>
          <div class="field field-wide"><label>Dirección</label><input v-model="empForm.direccion" class="input" /></div>
          <div class="field"><label>Teléfono</label><input v-model="empForm.telefono" class="input" /></div>
          <div class="field"><label>Email</label><input v-model="empForm.email" class="input" type="email" /></div>
          <div class="field"><label>Cargo *</label><input v-model="empForm.cargo" class="input" /></div>
          <div class="field"><label>Departamento</label><input v-model="empForm.departamento" class="input" /></div>
          <div class="field"><label>Fecha Ingreso *</label><input v-model="empForm.fechaIngreso" class="input" type="month" /></div>
          <div class="field"><label>Tipo Contrato</label><select v-model="empForm.tipoContrato" class="input"><option value="indefinido">Indefinido</option><option value="temporal">Temporal</option><option value="aprendizaje">Aprendizaje</option></select></div>
          <div class="field"><label>Salario Base *</label><input v-model.number="empForm.salarioBase" class="input" type="number" min="0" step="0.01" /></div>
          <div class="field"><label>Salario Integral</label><input v-model.number="empForm.salarioIntegral" class="input" type="number" min="0" step="0.01" /></div>
          <div class="field"><label>Días Trabajados</label><input v-model.number="empForm.diasTrabajados" class="input" type="number" min="1" max="30" step="1" /></div>
          <div class="field"><label>Banco</label><input v-model="empForm.banco" class="input" /></div>
          <div class="field"><label>Tipo Cuenta</label><select v-model="empForm.tipoCuenta" class="input"><option value="corriente">Corriente</option><option value="ahorro">Ahorro</option></select></div>
          <div class="field field-wide"><label>Número Cuenta</label><input v-model="empForm.numeroCuenta" class="input" /></div>
          <div class="field"><label>Retención ISLR</label><label class="check-line"><input v-model="empForm.retencionIslr" type="checkbox" /> Sujeto a retención ISLR</label></div>
          <div class="field"><label>Sustraendo ISLR (UT)</label><input v-model.number="empForm.sustraendoIslr" class="input" type="number" min="0" step="1" /></div>
          <div class="field field-wide"><label>Observaciones</label><input v-model="empForm.observaciones" class="input" /></div>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="modalEmpleado = false">Cancelar</button>
          <button class="btn btn-primary" @click="guardarEmpleado">{{ editandoEmpleado ? 'Actualizar' : 'Crear' }}</button>
        </div>
      </div>
    </div>

    <!-- Concepto Modal -->
    <div v-if="modalConcepto" class="modal-backdrop">
      <div class="modal modal-wide">
        <h3>{{ editandoConcepto ? 'Editar Concepto' : 'Nuevo Concepto de Nómina' }}</h3>
        <div class="grid">
          <div class="field"><label>Código *</label><input v-model="concForm.codigo" class="input mono" :disabled="editandoConcepto" /></div>
          <div class="field field-wide"><label>Nombre *</label><input v-model="concForm.nombre" class="input" /></div>
          <div class="field"><label>Tipo *</label><select v-model="concForm.tipo" class="input"><option value="asignacion">Asignación</option><option value="deduccion">Deducción</option></select></div>
          <div class="field"><label>Cálculo *</label><select v-model="concForm.calculo" class="input" @change="filtrarConceptos"><option value="fijo">Monto Fijo</option><option value="porcentual">Porcentual</option><option value="formula">Fórmula</option></select></div>
          <div class="field" v-show="concForm.calculo === 'fijo'"><label>Monto Fijo</label><input v-model.number="concForm.montoFijo" class="input" type="number" min="0" step="0.01" /></div>
          <div class="field" v-show="concForm.calculo === 'porcentual'"><label>Porcentaje %</label><input v-model.number="concForm.porcentaje" class="input" type="number" min="0.01" max="100" step="0.01" /></div>
          <div class="field" v-show="concForm.calculo === 'porcentual'"><label>Base de Cálculo</label><select v-model="concForm.baseCalculo" class="input"><option value="salario_base">Salario Base</option><option value="salario_integral">Salario Integral</option><option value="ingreso_gravable">Ingreso Gravable ISLR</option><option value="ninguna">Ninguna (manual)</option></select></div>
          <div class="field" v-show="concForm.calculo === 'formula'"><label>Fórmula</label><select v-model="concForm.formula" class="input"><option value="islr_trabajador">ISLR Trabajador (tabla progresiva)</option></select></div>
          <div class="field"><label>Afecta ISLR</label><label class="check-line"><input v-model="concForm.afectaIslr" type="checkbox" /> Suma a base gravable ISLR</label></div>
          <div class="field"><label>Activo</label><label class="check-line"><input v-model="concForm.activo" type="checkbox" /></label></div>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="modalConcepto = false">Cancelar</button>
          <button class="btn btn-primary" @click="guardarConcepto">{{ editandoConcepto ? 'Actualizar' : 'Crear' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import { showAlert, showConfirm, showToast } from '../utils/dialog.js'
import { canModulo } from '../utils/auth.js'
import { getEmpleados, saveEmpleados, borrarEmpleado, getEmpleadoPorCedula } from '../stores/maestrosDb.js'
import { getConceptosNomina, saveConceptosNomina, getConceptoNomina, borrarConceptoNomina } from '../stores/maestrosDb.js'
import { getNominas, saveNominas, borrarNomina, getNominaLineas, saveNominaLineas, borrarNominaLineas } from '../stores/maestrosDb.js'
import {
  empleadoVacio,
  conceptoNominaVacio,
  nominaVacia,
  ESTADOS_NOMINA,
  CONCEPTOS_NOMINA_SEED,
  calcularNominaCompleta,
  calcularNominaEmpleado,
  validarEmpleado,
  validarConceptoNomina
} from '../services/nomina.js'
import { generarUid } from '../stores/comprasDb.js'

function hoyIso() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}`
}

export default {
  name: 'NominaView',
  components: { ReportHeader },
  data() {
    return {
      nominas: [],
      empleados: [],
      conceptos: [],
      cargando: false,
      guardando: false,
      origen: 'local',
      seleccionada: null,
      filtros: { periodo: '', estado: '', busqueda: '' },
      editandoNomina: false,
      esNueva: false,
      nomina: nominaVacia(),
      // Declaradas en data para que sean reactivas: lineasNomina
      // antes se asignaba sin declararse y no se detectaban cambios.
      lineasNomina: [],
      // JSON de la ficha al abrirla: sirve para detectar cambios
      // sin guardar antes de salir (ver cambiosSinGuardar).
      nominaOriginal: '',
      tab: 'empleados',
      // Empleados
      modalEmpleado: false,
      editandoEmpleado: false,
      empForm: empleadoVacio(),
      busquedaEmpleados: '',
      // Conceptos
      modalConcepto: false,
      editandoConcepto: false,
      concForm: conceptoNominaVacio(),
      filtroTipoConcepto: '',
      // Detalle empleado
      empleadoDetalleUid: '',
      // Parámetros
      unidadTributaria: 0,
      parametrosIvssEmpleador: 12,
      parametrosFaovEmpleador: 2,
      parametrosIncesEmpleador: 2
    }
  },
  computed: {
    canDelete() { return canModulo('nomina', 'eliminar') },
    // ¿Quedaron cambios en la ficha sin guardar? Se compara el
    // estado actual con el JSON tomado al abrirla (nueva/abrir).
    // Es perezoso: solo se calcula cuando volverSeguro() lo consulta.
    cambiosSinGuardar() {
      return (
        this.editandoNomina &&
        JSON.stringify([this.nomina, this.lineasNomina]) !== this.nominaOriginal
      )
    },
    pestañas() {
      return [
        { id: 'empleados', label: 'Empleados' },
        { id: 'conceptos', label: 'Conceptos' },
        { id: 'detalle', label: 'Detalle Cálculo' },
        { id: 'resumen', label: 'Resumen' }
      ]
    },
    estadosNomina() { return ESTADOS_NOMINA },
    filtradas() {
      const f = this.filtros
      const q = String(f.busqueda || '').trim().toLowerCase()
      return (this.nominas || [])
        .filter((n) => {
          if (f.periodo && n.periodo !== f.periodo) return false
          if (f.estado && n.estado !== f.estado) return false
          if (!q) return true
          return [n.periodo, n.observaciones].some((v) => String(v || '').toLowerCase().includes(q))
        })
        .sort((a, b) => String(b.periodo || '').localeCompare(String(a.periodo || '')))
    },
    empleadosFiltrados() {
      const q = String(this.busquedaEmpleados || '').trim().toLowerCase()
      return (this.empleados || [])
        .filter((e) => !q || [e.cedula, e.nombre, e.apellido, e.cargo].some((v) => String(v || '').toLowerCase().includes(q)))
        .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`))
    },
    empleadosActivos() {
      return (this.empleados || []).filter(e => e.activo !== false)
    },
    conceptosFiltrados() {
      const t = this.filtroTipoConcepto
      return (this.conceptos || [])
        .filter((c) => !t || c.tipo === t)
        .sort((a, b) => a.codigo.localeCompare(b.codigo))
    },
    salarioPromedio() {
      const acts = this.empleadosActivos
      if (!acts.length) return 0
      return acts.reduce((s, e) => s + Number(e.salarioBase || 0), 0) / acts.length
    },
    detalleEmpleado() {
      if (!this.empleadoDetalleUid) return null
      const emp = this.empleados.find(e => e.uid === this.empleadoDetalleUid)
      if (!emp) return null
      const calc = calcularNominaEmpleado(emp, this.conceptos, {
        unidadTributaria: this.unidadTributaria
      })
      return {
        ...emp,
        ...calc
      }
    }
  },
  mounted() {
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
    estadoLabel(estado) {
      const e = ESTADOS_NOMINA.find(x => x.value === estado)
      return e ? e.label : estado
    },
    calculoLabel(c) {
      const map = { fijo: 'Fijo', porcentual: '%', formula: 'Fórmula' }
      return map[c] || c
    },
    baseLabel(b) {
      const map = { salario_base: 'Salario Base', salario_integral: 'Salario Integral', ingreso_gravable: 'Ingreso Gravable', ninguna: 'Manual' }
      return map[b] || b
    },
    async cargar() {
      this.cargando = true
      try {
        const [nominas, empleados, conceptos] = await Promise.all([
          getNominas().catch(() => []),
          getEmpleados().catch(() => []),
          getConceptosNomina().catch(() => [])
        ])
        this.nominas = nominas || []
        this.empleados = empleados || []
        this.conceptos = conceptos.length ? conceptos : CONCEPTOS_NOMINA_SEED.map(c => ({ ...c }))
        if (!conceptos.length) await saveConceptosNomina(this.conceptos)
      } finally {
        this.cargando = false
      }
    },
    // --- Nómina ---
    nuevaNomina() {
      this.nomina = {
        ...nominaVacia(),
        uid: generarUid('nom'),
        periodo: hoyIso(),
        fechaProceso: new Date().toISOString().slice(0, 10),
        estado: 'borrador'
      }
      // Líneas de la nómina anterior no aplican a la nueva.
      this.lineasNomina = []
      this.esNueva = true
      this.editandoNomina = true
      this.tab = 'empleados'
      this.empleadoDetalleUid = ''
      this.nominaOriginal = JSON.stringify([this.nomina, this.lineasNomina])
    },
    async abrirNomina(n) {
      this.nomina = { ...n }
      this.lineasNomina = await getNominaLineas(n.uid)
      this.esNueva = false
      this.editandoNomina = true
      this.tab = 'empleados'
      this.nominaOriginal = JSON.stringify([this.nomina, this.lineasNomina])
    },
    volver() {
      this.editandoNomina = false
      this.esNueva = false
      this.seleccionada = null
    },
    // Salida de la ficha SIN guardar: si hay cambios pendientes,
    // pregunta antes de descartarlos. Guardar y Eliminar llaman a
    // volver() directo (son salidas intencionales, no hay nada
    // que avisar).
    async volverSeguro() {
      if (this.cambiosSinGuardar) {
        const ok = await showConfirm(
          'Tienes cambios sin guardar en la nómina. ¿Salir sin guardar?',
          {
            title: 'Cambios sin guardar',
            confirmText: 'Salir',
            cancelText: 'Seguir editando',
            danger: true
          }
        )
        if (!ok) return
      }
      this.volver()
    },
    cancelarNomina() { return this.volverSeguro() },
    async guardarNomina() {
      if (!this.nomina.periodo) { await showAlert('Indique el período (YYYY-MM).', { type: 'warning', title: 'Nómina' }); return }
      if (!this.nomina.fechaProceso) { await showAlert('Indique la fecha de proceso.', { type: 'warning', title: 'Nómina' }); return }
      // Validar duplicado período
      const existe = this.nominas.find(n => n.periodo === this.nomina.periodo && n.uid !== this.nomina.uid)
      if (existe) { await showAlert('Ya existe una nómina para ese período.', { type: 'warning', title: 'Nómina' }); return }

      this.guardando = true
      try {
        await saveNominas([this.nomina])
        // Si está calculada, guardar líneas también
        if (this.nomina.estado === 'calculada' && this.lineasNomina) {
          await saveNominaLineas(this.lineasNomina)
        }
        showToast(this.esNueva ? 'Nómina creada' : 'Nómina actualizada')
        this.volver()
        await this.cargar()
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo guardar la nómina', { type: 'error', title: 'Nómina' })
      } finally {
        this.guardando = false
      }
    },
    async calcularNomina(n) {
      this.nomina = { ...n }
      await this.calcularNominaActual()
    },
    async calcularNominaActual() {
      if (this.empleadosActivos.length === 0) {
        showToast('No hay empleados activos para calcular nómina.', { type: 'warning' })
        return
      }
      if (this.conceptos.filter(c => c.activo).length === 0) {
        showToast('No hay conceptos activos configurados.', { type: 'warning' })
        return
      }
      this.guardando = true
      try {
        const { nomina, lineas } = calcularNominaCompleta(
          this.nomina.periodo,
          this.empleadosActivos,
          this.conceptos.filter(c => c.activo),
          { unidadTributaria: this.unidadTributaria }
        )
        this.nomina = { ...this.nomina, ...nomina }
        this.lineasNomina = lineas
        await saveNominas([this.nomina])
        await saveNominaLineas(lineas)
        showToast('Nómina calculada correctamente', { type: 'success' })
      } catch (e) {
        await showAlert((e && e.message) || 'Error al calcular nómina', { type: 'error', title: 'Nómina' })
      } finally {
        this.guardando = false
      }
    },
    async pagarNomina() {
      const ok = await showConfirm(
        `¿Marcar nómina ${this.nomina.periodo} como PAGADA? Se generarán los asientos contables.`,
        { title: 'Confirmar pago', confirmText: 'Marcar Pagada', danger: false }
      )
      if (!ok) return
      this.nomina.estado = 'pagada'
      this.nomina.fechaPago = new Date().toISOString().slice(0, 10)
      await this.guardarNomina()
      showToast('Nómina marcada como pagada')
    },
    async eliminarNomina(n) {
      const ok = await showConfirm(`¿Eliminar nómina ${n.periodo}?`, { title: 'Eliminar nómina', confirmText: 'Eliminar', danger: true })
      if (!ok) return
      await borrarNomina(n.uid)
      await borrarNominaLineas(n.uid)
      showToast('Nómina eliminada')
      await this.cargar()
    },
    async eliminarNominaActual() {
      await this.eliminarNomina(this.nomina)
      this.volver()
    },
    // --- Empleados ---
    abrirEmpleadoModal() {
      this.empForm = { ...empleadoVacio(), uid: generarUid('emp'), fechaIngreso: hoyIso(), diasTrabajados: 30, activo: true }
      this.editandoEmpleado = false
      this.modalEmpleado = true
    },
    editarEmpleado(e) {
      this.empForm = { ...e }
      this.editandoEmpleado = true
      this.modalEmpleado = true
    },
    async guardarEmpleado() {
      const err = validarEmpleado(this.empForm)
      if (err) { await showAlert(err, { type: 'warning', title: 'Empleado' }); return }
      const existe = await getEmpleadoPorCedula(this.empForm.cedula)
      if (existe && existe.uid !== this.empForm.uid) {
        await showAlert('Ya existe un empleado con esa cédula.', { type: 'warning', title: 'Empleado' }); return
      }
      await saveEmpleados([{ ...this.empForm, uid: this.empForm.uid || generarUid('emp') }])
      showToast(this.editandoEmpleado ? 'Empleado actualizado' : 'Empleado creado')
      this.modalEmpleado = false
      await this.cargar()
    },
    async eliminarEmpleado(e) {
      const ok = await showConfirm(`¿Eliminar empleado ${e.nombre} ${e.apellido}?`, { title: 'Eliminar empleado', confirmText: 'Eliminar', danger: true })
      if (!ok) return
      await borrarEmpleado(e.uid)
      showToast('Empleado eliminado')
      await this.cargar()
    },
    // --- Conceptos ---
    abrirConceptoModal() {
      this.concForm = { ...conceptoNominaVacio(), activo: true, tipo: 'asignacion', calculo: 'fijo', baseCalculo: 'salario_base' }
      this.editandoConcepto = false
      this.modalConcepto = true
    },
    editarConcepto(c) {
      this.concForm = { ...c }
      this.editandoConcepto = true
      this.modalConcepto = true
    },
    async guardarConcepto() {
      const err = validarConceptoNomina(this.concForm)
      if (err) { await showAlert(err, { type: 'warning', title: 'Concepto' }); return }
      const existe = await getConceptoNomina(this.concForm.codigo)
      if (existe && !this.editandoConcepto) {
        await showAlert('Ya existe un concepto con ese código.', { type: 'warning', title: 'Concepto' }); return
      }
      await saveConceptosNomina([this.concForm])
      showToast(this.editandoConcepto ? 'Concepto actualizado' : 'Concepto creado')
      this.modalConcepto = false
      await this.cargar()
    },
    async eliminarConcepto(c) {
      const ok = await showConfirm(`¿Eliminar concepto ${c.codigo} - ${c.nombre}?`, { title: 'Eliminar concepto', confirmText: 'Eliminar', danger: true })
      if (!ok) return
      await borrarConceptoNomina(c.codigo)
      showToast('Concepto eliminado')
      await this.cargar()
    },
    // --- Detalle empleado ---
    async calcularEmpleadoDetalle() {
      if (!this.empleadoDetalleUid) { showToast('Seleccione un empleado', { type: 'warning' }); return }
      // El computed detalleEmpleado se recalcula solo
      showToast('Cálculo actualizado')
    }
  }
}
</script>

<style scoped>
.nom-view { display: flex; flex-direction: column; gap: 16px; }
.btn-volver { border-color: var(--primary); color: var(--primary); font-weight: 600; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.filtros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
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
.filtro-emp, .filtro-conc { max-width: 250px; }
.toolbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin: 12px 0 8px; }
.count { color: var(--text-secondary); font-size: 0.8rem; margin-right: auto; }
.sync-tag { font-size: 0.75rem; border-radius: 999px; padding: 3px 9px; }
.sync-tag.pendiente { background: rgba(255, 165, 0, 0.15); color: #b26a00; }
.table-scroll { overflow-x: auto; }
.nom-table, .emp-table, .conc-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.nom-table th, .nom-table td, .emp-table th, .emp-table td, .conc-table th, .conc-table td {
  text-align: left; padding: 8px 9px; border-bottom: 1px solid var(--divider-weak); white-space: nowrap;
}
.nom-table th, .emp-table th, .conc-table th { color: var(--text-secondary); font-size: 0.74rem; }
.nom-table tbody tr, .emp-table tbody tr { cursor: pointer; }
.nom-table tbody tr:hover, .emp-table tbody tr:hover { background: var(--hover, rgba(0,0,0,0.03)); }
.nom-table tbody tr.selected { outline: 1px solid var(--primary); }
.num { text-align: right; }
.fuerte { font-weight: 600; }
.pill { background: rgba(0,0,0,0.06); border-radius: 999px; padding: 2px 8px; font-size: 0.72rem; }
.pill.ok { background: rgba(40,167,69,0.15); color: #207a35; }
.pill.warn { background: rgba(220,38,38,0.15); color: var(--error); }
.pill-asig { background: rgba(15,118,110,0.15); color: #0f766e; }
.pill-ded { background: rgba(219,39,119,0.15); color: #db2777; }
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
.ficha-toolbar { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 14px; border-bottom: 1px solid var(--divider-weak); }
.tab { border: 0; background: transparent; color: var(--text-secondary); padding: 9px 12px; font-size: 0.82rem; cursor: pointer; font-family: inherit; border-bottom: 2px solid transparent; }
.tab.active { color: var(--primary); font-weight: 600; border-bottom-color: var(--primary); }
.ficha-cuerpo { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 18px; padding-top: 14px; }
.tab-body { min-width: 0; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field-wide { grid-column: 1 / -1; }
.field label { font-size: 0.76rem; font-weight: 600; color: var(--text-secondary); }
.con-row { display: flex; gap: 7px; align-items: center; }
.con-row .input { flex: 1; }
.check-line { display: flex; align-items: center; gap: 7px; font-size: 0.82rem; }
.muted { color: var(--text-secondary); font-size: 0.78rem; }
.aviso { color: #b26a00; background: rgba(255,165,0,0.12); padding: 9px 11px; border-radius: 8px; font-size: 0.8rem; }
.det-toolbar { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap; }
.sin-lineas { text-align: center; color: var(--text-secondary); padding: 18px; }

/* Detalle empleado */
.detalle-emp h4 { margin: 0 0 12px; font-size: 0.9rem; color: var(--text); }
.grid-resumen { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
.resumen-box { background: var(--surface-alt); border: 1px solid var(--border); border-radius: 8px; padding: 10px; text-align: center; }
.resumen-box span { display: block; font-size: 0.7rem; color: var(--text-secondary); margin-bottom: 4px; }
.resumen-box strong { font-size: 1rem; color: var(--text); }
.resumen-box.asig { border-left: 3px solid var(--primary); }
.resumen-box.ded { border-left: 3px solid var(--error); }
.resumen-box.islr { border-left: 3px solid #db2777; }
.resumen-box.neto { border-left: 3px solid #0f766e; }
.detalle-emp h5 { margin: 16px 0 8px; font-size: 0.8rem; color: var(--text-secondary); }
.mini-table { width: 100%; border-collapse: collapse; font-size: 0.78rem; margin-bottom: 12px; }
.mini-table th, .mini-table td { border: 1px solid var(--border); padding: 5px 8px; text-align: left; }
.mini-table th { background: var(--surface-alt); font-size: 0.7rem; }
.mini-table .num { text-align: right; }
.mini-table tr.total { font-weight: 700; background: var(--surface-alt); }

/* Resumen nómina */
.resumen-nomina h4 { margin: 0 0 12px; font-size: 0.9rem; }

/* Panel lateral */
.panel-nomina { background: var(--surface-alt, rgba(0,0,0,0.02)); border: 1px solid var(--border); border-radius: 10px; padding: 12px; align-self: start; }
.panel-nomina h3 { margin: 0 0 12px; font-size: 0.95rem; }
.totales-nomina { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.totales-nomina > div { display: flex; justify-content: space-between; font-size: 0.8rem; }
.totales-nomina .total { border-top: 1px solid var(--border); padding-top: 8px; font-weight: 600; }

/* Modales */
.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.45); display: flex; align-items: center; justify-content: center; z-index: 50; overflow-y: auto; }
.modal { background: var(--surface); border-radius: var(--radius); padding: 18px; width: min(760px, 94vw); max-height: 90vh; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.modal-wide { width: min(860px, 96vw); }
.modal h3 { margin: 0; font-size: 1rem; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border); }

@media (max-width: 1200px) { .ficha-cuerpo { grid-template-columns: 1fr; } }
@media (max-width: 900px) { .filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 620px) { .filtros, .grid { grid-template-columns: 1fr; } .grid-resumen { grid-template-columns: repeat(2, 1fr); } }
</style>