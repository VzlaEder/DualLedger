<template>
  <div class="maestros">
    <div class="section-header">
      <div>
        <h2>Maestros</h2>
        <p class="section-sub">CatÃ¡logos base del mÃ³dulo de compras (offline en IndexedDB + sincronizados a PostgreSQL)</p>
      </div>
    </div>

    <!-- ===== Plan de Cuentas Contables ===== -->
    <section class="card">
      <div class="card-head">
        <div class="card-title">
          <h3>Plan de Cuentas Contables</h3>
          <p class="muted">Importa el archivo Â«Plan de Cuentas contables.xlsÂ» y siembra las cuentas jerÃ¡rquicas.</p>
        </div>
        <button class="btn btn-primary" :disabled="loading" @click="pickFile">
          {{ loading ? 'Procesandoâ€¦' : (cuentas.length ? 'Reimportar .xls / .xlsx' : 'Importar .xls / .xlsx') }}
        </button>
        <input ref="fileInput" type="file" accept=".xls,.xlsx" class="hidden-file" @change="onFileChange" />
      </div>

      <div v-if="error" class="error-box">&#9888; {{ error }}</div>
      <div v-if="notice" class="notice-box">{{ notice }}</div>
      <div v-if="estadoSync" class="sync-line" :class="estadoSync.kind">{{ estadoSync.text }}</div>

      <div v-if="stats" class="status-grid">
        <div class="stat"><b>{{ stats.total }}</b><span>cuentas</span></div>
        <div class="stat"><b>{{ stats.grupos }}</b><span>grupos</span></div>
        <div class="stat"><b>{{ stats.hojas }}</b><span>movimientos</span></div>
        <div class="stat"><b>{{ stats.porNivel[5] || 0 }}</b><span>nivel 5</span></div>
      </div>

      <div v-if="cuentas.length" class="toolbar">
        <input v-model="filtro" class="search-input" type="search" placeholder="Buscar por cÃ³digo o nombreâ€¦" />
        <select v-model="grupoFiltro" class="select-input">
          <option value="">Todos los grupos</option>
          <option v-for="g in grupos" :key="g.codigo" :value="g.codigo">{{ g.codigo }} {{ g.nombre }}</option>
        </select>
        <button class="btn" :disabled="geminiCuentasLoading || !cuentas.length" @click="auditarCuentas">
          {{ geminiCuentasLoading ? 'Auditando con Geminiâ€¦' : 'Auditar nombres (Gemini)' }}
        </button>
      </div>

      <div v-if="sugerencias.length" class="sugerencias">
        <h4>Correcciones sugeridas por Gemini</h4>
        <p class="muted">Revisa fila por fila y marca las que quieras aplicar. Nada se aplica sin tu confirmaciÃ³n.</p>
        <div class="table-scroll">
          <table class="cuentas-table">
            <thead>
              <tr><th>CÃ³digo</th><th>Original</th><th>Sugerido</th><th>Motivo</th><th>Aplicar</th></tr>
            </thead>
            <tbody>
              <tr v-for="s in sugerencias" :key="s.codigo">
                <td class="mono">{{ s.codigo }}</td>
                <td class="tachado">{{ s.nombreOriginal }}</td>
                <td><b>{{ s.nombre }}</b><span v-if="s.certeza === 'baja'" class="tag-baja"> certeza baja</span></td>
                <td class="muted">{{ s.motivo }}</td>
                <td><input type="checkbox" v-model="aceptar[s.codigo]" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="sug-actions">
          <button class="btn" @click="sugerencias = []">Descartar todo</button>
          <button class="btn btn-primary" :disabled="!seleccionadas.length" @click="aplicarSugerencias">
            Aplicar {{ seleccionadas.length }} correcciones
          </button>
        </div>
      </div>

      <div v-if="cuentasFiltradas.length" class="table-scroll">
        <table class="cuentas-table">
          <thead>
            <tr><th>CÃ³digo</th><th>Cuenta</th><th>Nivel</th><th>Mov.</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in cuentasFiltradas" :key="c.codigo" :class="{ 'is-parent': !c.esMovimiento }">
              <td class="mono">{{ c.codigo }}</td>
              <td :style="{ paddingLeft: ((c.nivel - 1) * 16) + 'px' }">{{ c.nombre }}</td>
              <td>{{ c.nivel }}</td>
              <td>{{ c.esMovimiento ? 'SÃ­' : 'â€”' }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="cuentasFiltradas.length < cuentas.length" class="table-note">
          Mostrando {{ cuentasFiltradas.length }} de {{ cuentas.length }} cuentas
        </p>
      </div>

      <div v-else-if="!loading && !error" class="empty-state">
        <p>No hay plan de cuentas importado todavÃ­a.</p>
        <p class="muted">Usa el botÃ³n para cargar el archivo .xls del plan de cuentas.</p>
      </div>
    </section>

    <!-- ===== Conceptos de RetenciÃ³n ISLR ===== -->
    <section class="card">
      <div class="card-head">
        <div class="card-title">
          <h3>Conceptos de RetenciÃ³n ISLR</h3>
          <p class="muted">
            Maestro editable para proveedores. RetenciÃ³n = (base Ã— % / 100) âˆ’ (sustraendo Ã— UT).
            Los valores son de partida; confirma la tabla oficial SENIAT vigente.
          </p>
        </div>
        <div class="btn-row">
          <button class="btn" :disabled="geminiConceptosLoading" @click="auditarConceptos">
            {{ geminiConceptosLoading ? 'Auditandoâ€¦' : 'Auditar (Gemini)' }}
          </button>
          <button class="btn" @click="restaurarConceptos">Restaurar valores</button>
          <button class="btn btn-primary" @click="guardarConceptos">Guardar y sincronizar</button>
        </div>
      </div>

      <div v-if="hallazgos.length" class="hallazgos">
        <h4>AuditorÃ­a de consistencia (Gemini)</h4>
        <p v-for="(h, i) in hallazgos" :key="i" class="hallazgo" :class="h.nivel">
          {{ h.nivel === 'alerta' ? '&#9888;' : '&#9432;' }} {{ h.mensaje }}
        </p>
        <button class="btn" @click="hallazgos = []">Descartar</button>
      </div>

      <div v-if="conceptos.length" class="table-scroll">
        <table class="conceptos-table">
          <thead>
            <tr><th>CÃ³digo</th><th>Concepto</th><th class="num">%</th><th class="num">Sustraendo (UT)</th><th class="num">Base mÃ­nima (UT)</th><th>Activo</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in conceptos" :key="c.codigo">
              <td><input v-model="c.codigo" class="field-input mono" /></td>
              <td><input v-model="c.nombre" class="field-input" /></td>
              <td class="num"><input v-model.number="c.porcentaje" type="number" min="0" max="100" step="0.01" class="field-input num-input" /></td>
              <td class="num"><input v-model.number="c.sustraendoUt" type="number" min="0" step="0.01" class="field-input num-input" /></td>
              <td class="num"><input v-model.number="c.baseMinimaUt" type="number" min="0" step="0.01" class="field-input num-input" /></td>
              <td><input v-model="c.activo" type="checkbox" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <p>Sin conceptos cargados. Usa Â«Restaurar valoresÂ» para sembrar la lista por defecto.</p>
      </div>
    </section>

    <!-- ===== ParÃ¡metros del mÃ³dulo ===== -->
    <section class="card">
      <div class="card-head">
        <div class="card-title">
          <h3>ParÃ¡metros del mÃ³dulo</h3>
          <p class="muted">Empresa emisora, unidad tributaria y tasas. Se usan en comprobantes, retenciones y exportaciones.</p>
        </div>
        <button class="btn btn-primary" @click="guardarCfgParametros">Guardar y sincronizar</button>
      </div>

      <div class="param-grid">
        <div class="field">
          <label>RazÃ³n social</label>
          <input v-model="parametros.empresa.razonSocial" class="field-input" />
        </div>
        <div class="field">
          <label>RIF</label>
          <input v-model="parametros.empresa.rif" class="field-input mono" placeholder="JXXXXXXXXX" />
        </div>
        <div class="field">
          <label>DirecciÃ³n</label>
          <input v-model="parametros.empresa.direccion" class="field-input" />
        </div>
        <div class="field">
          <label>TelÃ©fono</label>
          <input v-model="parametros.empresa.telefono" class="field-input" />
        </div>
        <div class="field">
          <label>Actividad econÃ³mica</label>
          <input v-model="parametros.empresa.actividadEconomica" class="field-input" />
        </div>
        <div class="field">
          <label>Unidad tributaria (Bs.)</label>
          <input v-model.number="parametros.unidadTributaria" type="number" min="0" step="0.01" class="field-input num-input" />
        </div>
        <div class="field">
          <label>Tasa IVA (%)</label>
          <input v-model.number="parametros.tasaIVA" type="number" min="0" step="0.01" class="field-input num-input" />
        </div>
        <div class="field">
          <label>Tasa IGTF (%)</label>
          <input v-model.number="parametros.tasaIGTF" type="number" min="0" step="0.01" class="field-input num-input" />
        </div>
      </div>
    </section>

    <!-- ===== Proveedores ===== -->
    <section class="card">
      <div class="card-head">
        <div class="card-title">
          <h3>Proveedores</h3>
          <p class="muted">RIF validado (MÃ³dulo 11) y verificable en lÃ­nea contra el SENIAT; % de retenciÃ³n IVA, concepto ISLR y cuenta contable asignada.</p>
        </div>
        <button class="btn btn-primary" @click="nuevoProveedor">+ Nuevo proveedor</button>
      </div>

      <div v-if="proveedores.length" class="toolbar">
        <input v-model="proveedorFiltro" class="search-input" type="search" placeholder="Buscar proveedor (RIF o nombre)â€¦" />
      </div>

      <div v-if="editando" class="prov-form">
        <h4>{{ esNuevo ? 'Nuevo proveedor' : 'Editar proveedor' }}</h4>
        <div class="param-grid">
          <div class="field">
            <label>RIF</label>
            <div class="rif-row">
              <input v-model="editando.rif" class="field-input mono" placeholder="J500821484" :disabled="!esNuevo" />
              <button class="btn" :disabled="verificandoRif" @click="verificarRifProveedor">
                {{ verificandoRif ? 'Verificandoâ€¦' : 'Verificar SENIAT' }}
              </button>
            </div>
          </div>
          <div class="field">
            <label>RazÃ³n social / nombre</label>
            <input v-model="editando.nombre" class="field-input" />
          </div>
          <div class="field field-wide">
            <label>DirecciÃ³n</label>
            <input v-model="editando.direccion" class="field-input" />
          </div>
          <div class="field">
            <label>TelÃ©fono</label>
            <input v-model="editando.telefono" class="field-input" />
          </div>
          <div class="field">
            <label>RetenciÃ³n IVA (%)</label>
            <select v-model.number="editando.porcentajeRetIva" class="select-input block">
              <option :value="75">75%</option>
              <option :value="100">100%</option>
            </select>
          </div>
          <div class="field">
            <label>Concepto ISLR</label>
            <select v-model="editando.conceptoIslr" class="select-input block">
              <option value="">â€” Sin retenciÃ³n â€”</option>
              <option v-for="c in conceptosActivos" :key="c.codigo" :value="c.codigo">{{ c.nombre }}</option>
            </select>
          </div>
          <div class="field field-wide">
            <label>Cuenta contable asignada</label>
            <AccountSelector
              v-model="editando.codigoCuenta"
              :cuentas="cuentas"
              placeholder="Seleccionar cuenta contableâ€¦"
            />
          </div>
          <div class="field">
            <label>CondiciÃ³n</label>
            <input v-model="editando.condicion" class="field-input" />
          </div>
        </div>
        <label class="check-line">
          <input v-model="editando.creditoFiscalNoDeducible" type="checkbox" />
          CrÃ©dito fiscal no deducible (el IVA de este proveedor no es deducible para la empresa)
        </label>
        <div class="sug-actions">
          <button class="btn" @click="cancelarEdicion">Cancelar</button>
          <button class="btn btn-primary" :disabled="guardandoProveedor" @click="guardarProveedor">
            {{ guardandoProveedor ? 'Guardandoâ€¦' : 'Guardar proveedor' }}
          </button>
        </div>
      </div>

      <div v-if="proveedoresFiltrados.length" class="table-scroll">
        <table class="cuentas-table">
          <thead>
            <tr><th>RIF</th><th>Proveedor</th><th>Ret. IVA</th><th>Concepto ISLR</th><th>Cuenta</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="p in proveedoresFiltrados" :key="p.rif">
              <td class="mono">{{ formatearRif(p.rif) }}</td>
              <td>{{ p.nombre }} <span v-if="p.condicion" class="cond-muted">({{ p.condicion }})</span></td>
              <td>{{ p.porcentajeRetIva }}%</td>
              <td>{{ conceptoNombre(p.conceptoIslr) }}</td>
              <td class="mono">{{ p.codigoCuenta || 'â€”' }}</td>
              <td class="row-actions">
                <button class="btn" @click="editarProveedor(p)">Editar</button>
                <button class="btn btn-danger" @click="eliminarProveedor(p)">Eliminar</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else-if="!editando && !proveedores.length" class="empty-state">
        <p>No hay proveedores todavÃ­a. Pulsa Â«+ Nuevo proveedorÂ» para registrar uno con validaciÃ³n de RIF y cuenta contable.</p>
      </div>
    </section>
  </div>
</template>

<script>
import { parsePlanDeCuentasBuf } from '../services/importAccounts'
import {
  saveCuentas,
  getCuentas,
  countCuentas,
  getParametro,
  setParametro,
  saveConceptos,
  getConceptos,
  saveProveedores,
  getProveedores,
  borrarProveedor,
  agregarPendiente
} from '../stores/maestrosDb'
import { sincronizarAhora } from '../services/sync.js'
import { postJson } from '../utils/api'
import { hasApiKey } from '../utils/apiKey'
import { validarRif, formatearRif } from '../services/rif'
import { verificarRifEnSeniat } from '../utils/seniat'
import { CONCEPTOS_ISLR_SEED } from '../services/conceptosIslr'
import { sanearCuentasConGemini, auditarConceptosConGemini } from '../services/sanearCatalogo'
import * as parametrosSvc from '../services/parametros'
import AccountSelector from './AccountSelector.vue'

// La cola de reintentos es global: ver src/services/sync.js
// (vacÃ­a todos los tipos, maestros incluidos).

function ordenarCuentas(list) {
  return [...list].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
}

export default {
  name: 'MaestrosTab',
  // El template usa <AccountSelector>; sin este registro el
  // componente nunca se renderizaba (lo usaba como etiqueta
  // desconocida).
  components: { AccountSelector },
  data() {
    return {
      loading: false,
      error: '',
      notice: '',
      estadoSync: null,
      cuentas: [],
      filtro: '',
      grupoFiltro: '',
      sugerencias: [],
      aceptar: {},
      geminiCuentasLoading: false,
      conceptos: [],
      hallazgos: [],
      geminiConceptosLoading: false,
      parametros: parametrosSvc.mergeConDefecto(null),
      proveedores: [],
      proveedorFiltro: '',
      editando: null,
      esNuevo: false,
      verificandoRif: false,
      guardandoProveedor: false
    }
  },
  computed: {
    stats() {
      if (!this.cuentas.length) return null
      const porNivel = {}
      for (const c of this.cuentas) porNivel[c.nivel] = (porNivel[c.nivel] || 0) + 1
      return {
        total: this.cuentas.length,
        grupos: this.cuentas.filter(c => c.nivel === 1).length,
        hojas: this.cuentas.filter(c => c.esMovimiento).length,
        porNivel
      }
    },
    grupos() {
      return this.cuentas.filter(c => c.nivel === 1).map(c => ({ codigo: c.grupo || c.codigo, nombre: c.nombre }))
    },
    cuentasFiltradas() {
      const f = this.filtro.trim().toLowerCase()
      return this.cuentas.filter(c => {
        if (this.grupoFiltro && c.grupo !== this.grupoFiltro) return false
        if (!f) return true
        return String(c.codigo).toLowerCase().includes(f) || String(c.nombre).toLowerCase().includes(f)
      })
    },
    seleccionadas() {
      return this.sugerencias.filter(s => this.aceptar[s.codigo])
    },
    conceptosActivos() {
      return this.conceptos.filter(c => c.activo !== false)
    },
    proveedoresFiltrados() {
      const f = this.proveedorFiltro.trim().toLowerCase()
      if (!f) return this.proveedores
      return this.proveedores.filter(p =>
        String(p.rif).toLowerCase().includes(f) || String(p.nombre).toLowerCase().includes(f)
      )
    }
  },
  async mounted() {
    await this.cargarLocales()
    await this.cargarConceptos()
    await this.cargarConfigParametros()
    await this.cargarProveedores()
    await this.reintentarPendientes()
  },
  methods: {
    pickFile() {
      this.$refs.fileInput.click()
    },
    async onFileChange(e) {
      const file = e.target.files && e.target.files[0]
      e.target.value = ''
      if (!file) return
      this.error = ''
      this.notice = ''
      this.estadoSync = null
      this.loading = true
      try {
        const buf = await file.arrayBuffer()
        const { cuentas } = parsePlanDeCuentasBuf(buf)
        if (!cuentas.length) throw new Error('No se encontraron cuentas contables en el archivo')
        await saveCuentas(cuentas)
        this.cuentas = ordenarCuentas(await getCuentas())
        await setParametro('cuentasMeta', {
          fuente: file.name,
          fecha: new Date().toISOString(),
          total: cuentas.length
        })
        this.notice = `Importado correctamente: ${cuentas.length} cuentas guardadas en el dispositivo.`
        await this.sincronizar(cuentas)
      } catch (err) {
        this.error = (err && err.message) || 'Error al importar el plan de cuentas'
      } finally {
        this.loading = false
      }
    },
    async sincronizar(cuentas) {
      try {
        const res = await postJson('/accounts/sync', { cuentas })
        this.estadoSync = {
          kind: 'ok',
          text: `Sincronizado con PostgreSQL (${res.inserted || 0} nuevas, ${res.updated || 0} actualizadas).`
        }
      } catch {
        this.estadoSync = {
          kind: 'warn',
          text: `Servidor no disponible: el catÃ¡logo quedÃ³ solo local y se reintentarÃ¡ mÃ¡s tarde.`
        }
        await agregarPendiente('accounts', { cuentas }, { motivo: 'sync_cuentas' })
      }
    },
    async reintentarPendientes() {
      // Delegado en el servicio global: reintenta TODOS los tipos
      // de la cola (antes solo reintentaba los maestros).
      await sincronizarAhora()
    },
    async cargarLocales() {
      const total = await countCuentas()
      if (!total) return
      this.cuentas = ordenarCuentas(await getCuentas())
      const meta = await getParametro('cuentasMeta')
      if (meta) {
        const cuando = new Date(meta.fecha).toLocaleString()
        this.notice = `Ãšltima importaciÃ³n: ${meta.fuente} â€” ${meta.total} cuentas (${cuando}).`
      }
    },
    // ==== Gemini: saneamiento del catÃ¡logo (siempre con revisiÃ³n humana) ====
    async auditarCuentas() {
      this.error = ''
      this.sugerencias = []
      if (!hasApiKey('gemini')) {
        this.error = 'Configura una API Key de Gemini en las herramientas primero (la auditoría usa Gemini).'
        return
      }
      this.geminiCuentasLoading = true
      try {
        const sugeridas = await sanearCuentasConGemini(this.cuentas)
        this.sugerencias = sugeridas
        this.aceptar = {}
        for (const s of sugeridas) this.aceptar[s.codigo] = s.certeza !== 'baja'
        this.notice = sugeridas.length
          ? `Gemini sugiere ${sugeridas.length} correcciones de nombres. Revisa antes de aplicar.`
          : 'Gemini no encontrÃ³ nombres de cuentas que corregir. CatÃ¡logo consistente.'
      } catch (err) {
        this.error = (err && err.message) || 'Fallo al consultar Gemini'
      } finally {
        this.geminiCuentasLoading = false
      }
    },
    async aplicarSugerencias() {
      const elegidas = this.seleccionadas
      if (!elegidas.length) return
      const porCodigo = new Map(elegidas.map(s => [s.codigo, s.nombre]))
      for (const c of this.cuentas) {
        if (porCodigo.has(c.codigo)) c.nombre = porCodigo.get(c.codigo)
      }
      await saveCuentas(this.cuentas)
      this.notice = `Se aplicaron ${elegidas.length} correcciones de nombres al catÃ¡logo.`
      this.sugerencias = []
      this.aceptar = {}
      await this.sincronizar(this.cuentas)
    },
    // ==== Conceptos ISLR ====
    async cargarConceptos() {
      const locales = await getConceptos()
      this.conceptos = locales && locales.length
        ? locales.map(c => ({ ...c }))
        : CONCEPTOS_ISLR_SEED.map(c => ({ ...c }))
    },
    async guardarConceptos() {
      try {
        await saveConceptos(this.conceptos)
        this.notice = 'Conceptos ISLR guardados en el dispositivo.'
        try {
          const res = await postJson('/conceptos_islr/sync', { conceptos: this.conceptos })
          this.estadoSync = {
            kind: 'ok',
            text: `Conceptos sincronizados (${res.inserted || 0} nuevas, ${res.updated || 0} actualizados).`
          }
        } catch {
          this.estadoSync = { kind: 'warn', text: 'Conceptos guardados localmente; la sincronizaciÃ³n se reintentarÃ¡ mÃ¡s tarde.' }
          await agregarPendiente('conceptos_islr', { conceptos: this.conceptos }, { motivo: 'sync_conceptos_islr' })
        }
      } catch (err) {
        this.error = (err && err.message) || 'Error al guardar conceptos'
      }
    },
    async restaurarConceptos() {
      if (!window.confirm('Â¿Restaurar la lista por defecto de conceptos ISLR? Se reemplazarÃ¡n los valores actuales.')) return
      this.conceptos = CONCEPTOS_ISLR_SEED.map(c => ({ ...c }))
      this.hallazgos = []
      await this.guardarConceptos()
    },
    async auditarConceptos() {
      this.hallazgos = []
      if (!hasApiKey('gemini')) {
        this.error = 'Configura una API Key de Gemini en las herramientas primero (la auditoría usa Gemini).'
        return
      }
      this.geminiConceptosLoading = true
      try {
        this.hallazgos = await auditarConceptosConGemini(this.conceptos)
        if (!this.hallazgos.length) {
          this.notice = 'La auditorÃ­a de Gemini no encontrÃ³ inconsistencias en los conceptos.'
        }
      } catch (err) {
        this.error = (err && err.message) || 'Fallo al auditar con Gemini'
      } finally {
        this.geminiConceptosLoading = false
      }
    },
    // ==== Proveedores ====
    async cargarProveedores() {
      const provs = await getProveedores()
      if (provs && provs.length) this.proveedores = provs
    },
    proveedorVacio() {
      return {
        rif: '',
        nombre: '',
        direccion: '',
        telefono: '',
        porcentajeRetIva: 75,
        conceptoIslr: '',
        codigoCuenta: '',
        creditoFiscalNoDeducible: false,
        condicion: ''
      }
    },
    nuevoProveedor() {
      this.error = ''
      this.esNuevo = true
      this.editando = this.proveedorVacio()
    },
    editarProveedor(p) {
      this.error = ''
      this.esNuevo = false
      this.editando = { ...p }
    },
    cancelarEdicion() {
      this.editando = null
      this.esNuevo = false
    },
    async verificarRifProveedor() {
      const { valido, rif, error } = validarRif(this.editando.rif)
      if (!valido) {
        this.error = error
        return
      }
      this.error = ''
      this.verificandoRif = true
      try {
        const data = await verificarRifEnSeniat(rif)
        this.editando.nombre = data.nombreRazon || this.editando.nombre
        this.editando.condicion = data.condicion || this.editando.condicion
        this.notice = `RIF verificado en el SENIAT: ${data.nombreRazon || formatearRif(rif)} (${data.condicion || 'sin condiciÃ³n'}).`
      } catch (err) {
        this.error = (err && err.message) || 'No se pudo verificar el RIF'
      } finally {
        this.verificandoRif = false
      }
    },
    async guardarProveedor() {
      const { valido, rif, error } = validarRif(this.editando.rif)
      if (!valido) {
        this.error = error
        return
      }
      const nombre = String(this.editando.nombre || '').trim()
      if (!nombre) {
        this.error = 'Escribe el nombre o razÃ³n social del proveedor.'
        return
      }
      const record = {
        rif,
        nombre,
        direccion: String(this.editando.direccion || '').trim(),
        telefono: String(this.editando.telefono || '').trim(),
        porcentajeRetIva: Number(this.editando.porcentajeRetIva) || 75,
        conceptoIslr: this.editando.conceptoIslr || null,
        codigoCuenta: this.editando.codigoCuenta || null,
        creditoFiscalNoDeducible: this.editando.creditoFiscalNoDeducible === true,
        condicion: String(this.editando.condicion || '').trim()
      }
      if (this.esNuevo && this.proveedores.some(p => p.rif === rif)) {
        this.error = `Ya existe un proveedor con RIF ${formatearRif(rif)}.`
        return
      }
      this.guardandoProveedor = true
      this.error = ''
      try {
        const idx = this.proveedores.findIndex(p => p.rif === rif)
        if (idx >= 0) this.proveedores[idx] = record
        else this.proveedores.push(record)
        await saveProveedores(this.proveedores)
        this.notice = `Proveedor guardado: ${record.nombre} (${formatearRif(record.rif)}).`
        await this.sincronizarProveedores()
        this.editando = null
        this.esNuevo = false
      } catch (err) {
        this.error = (err && err.message) || 'Error al guardar el proveedor'
      } finally {
        this.guardandoProveedor = false
      }
    },
    async sincronizarProveedores() {
      try {
        const res = await postJson('/proveedores/sync', { proveedores: this.proveedores })
        this.estadoSync = {
          kind: 'ok',
          text: `Proveedores sincronizados (${res.inserted || 0} nuevos, ${res.updated || 0} actualizados).`
        }
      } catch {
        this.estadoSync = {
          kind: 'warn',
          text: 'Proveedores guardados localmente; la sincronizaciÃ³n se reintentarÃ¡ mÃ¡s tarde.'
        }
        await agregarPendiente('proveedores', { proveedores: this.proveedores }, { motivo: 'sync_proveedores' })
      }
    },
    async eliminarProveedor(p) {
      if (!window.confirm(`Â¿Eliminar al proveedor ${p.nombre} (${formatearRif(p.rif)})?`)) return
      this.proveedores = this.proveedores.filter(x => x.rif !== p.rif)
      await saveProveedores(this.proveedores)
      await borrarProveedor(p.rif)
      this.notice = `Proveedor ${p.nombre} eliminado.`
      if (this.editando && this.editando.rif === p.rif) this.cancelarEdicion()
      try {
        const res = await postJson('/proveedores/delete', { rif: [p.rif] })
        this.estadoSync = { kind: 'ok', text: `EliminaciÃ³n sincronizada (${res.eliminados} eliminados).` }
      } catch {
        this.estadoSync = { kind: 'warn', text: 'EliminaciÃ³n pendiente de sincronizar con el servidor.' }
        await agregarPendiente('proveedores_delete', { rif: [p.rif] }, { motivo: 'delete_proveedor' })
      }
    },
    conceptoNombre(codigo) {
      if (!codigo) return 'â€”'
      const c = this.conceptos.find(x => x.codigo === codigo)
      return c ? c.nombre : codigo
    },
    // ==== ParÃ¡metros ====
    async cargarConfigParametros() {
      this.parametros = await parametrosSvc.cargarParametros()
    },
    async guardarCfgParametros() {
      try {
        await parametrosSvc.guardarParametros(this.parametros)
        this.notice = 'ParÃ¡metros guardados en el dispositivo.'
        try {
          const res = await postJson('/parametros/sync', { parametros: parametrosSvc.parametrosAArray(this.parametros) })
          this.estadoSync = {
            kind: 'ok',
            text: `ParÃ¡metros sincronizados (${res.inserted || 0} nuevos, ${res.updated || 0} actualizados).`
          }
        } catch {
          this.estadoSync = { kind: 'warn', text: 'ParÃ¡metros guardados localmente; la sincronizaciÃ³n se reintentarÃ¡ mÃ¡s tarde.' }
          await agregarPendiente('parametros', { parametros: parametrosSvc.parametrosAArray(this.parametros) }, { motivo: 'sync_parametros' })
        }
      } catch (err) {
        this.error = (err && err.message) || 'Error al guardar parÃ¡metros'
      }
    }
  }
}
</script>

<style scoped>
.maestros { max-width: 960px; margin: 0 auto; }

.section-header { margin-bottom: 12px; }
.section-header h2 { font-size: 1.1rem; color: var(--text); }
.section-sub { font-size: 0.8rem; color: var(--text-secondary); margin-top: 2px; }

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
  margin-bottom: 14px;
}

.muted-card { opacity: 0.85; }

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.card-title h3 { font-size: 1rem; color: var(--text); margin-bottom: 2px; }
.muted { font-size: 0.8rem; color: var(--text-secondary); }

.btn-row { display: flex; gap: 8px; flex-wrap: wrap; }

.hidden-file { display: none; }

.btn {
  border: none;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  background: rgba(var(--primary-rgb), 0.08);
  color: var(--primary);
  transition: opacity 0.15s ease;
}

.btn-primary { background: var(--primary); color: #fff; }
.btn-primary:hover { opacity: 0.9; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }

.error-box {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--error-rgb), 0.1);
  color: var(--error);
  font-size: 0.85rem;
}

.notice-box {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(var(--primary-rgb), 0.08);
  color: var(--text);
  font-size: 0.85rem;
}

.sync-line {
  margin-top: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 0.82rem;
}

.sync-line.ok { background: rgba(var(--success-rgb), 0.12); color: var(--success); }
.sync-line.warn { background: rgba(var(--accent-rgb), 0.14); color: var(--accent); }

.status-grid {
  display: flex;
  gap: 12px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.stat {
  flex: 1 1 110px;
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px;
  text-align: center;
}

.stat b { display: block; font-size: 1.35rem; color: var(--text); }
.stat span { font-size: 0.72rem; color: var(--text-secondary); }

.toolbar {
  display: flex;
  gap: 10px;
  margin-top: 14px;
  flex-wrap: wrap;
}

.search-input {
  flex: 1 1 220px;
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 9px 12px;
  font-size: 0.85rem;
}

.select-input {
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 9px 12px;
  font-size: 0.85rem;
}

.table-scroll { overflow-x: auto; margin-top: 14px; }

.cuentas-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.cuentas-table th {
  text-align: left;
  color: var(--text-secondary);
  font-weight: 600;
  border-bottom: 1px solid var(--border);
  padding: 8px 10px;
}

.cuentas-table td {
  padding: 7px 10px;
  border-bottom: 1px solid var(--divider-weak);
  color: var(--text);
  vertical-align: top;
}

.cuentas-table tr.is-parent td { font-weight: 600; }
.cuentas-table tr:hover td { background: rgba(var(--primary-rgb), 0.04); }

.mono { font-family: 'Consolas', 'Menlo', monospace; white-space: nowrap; }
.table-note { font-size: 0.75rem; color: var(--text-secondary); margin-top: 8px; text-align: center; }

.empty-state {
  text-align: center;
  padding: 32px 16px;
  margin-top: 14px;
  border: 1px dashed var(--border);
  border-radius: 10px;
  color: var(--text);
}

.sugerencias {
  margin-top: 14px;
  border: 1px solid rgba(var(--accent-rgb), 0.35);
  border-radius: 10px;
  padding: 12px;
  background: rgba(var(--accent-rgb), 0.06);
}

.sugerencias h4 { font-size: 0.9rem; color: var(--text); margin-bottom: 2px; }

.tachado { text-decoration: line-through; color: var(--text-secondary); }
.tag-baja {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 10px;
  background: rgba(var(--accent-rgb), 0.18);
  color: var(--accent);
}

.sug-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }

.hallazgos {
  margin-top: 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  background: var(--background);
}

.hallazgos h4 { font-size: 0.9rem; color: var(--text); margin-bottom: 6px; }

.hallazgo { font-size: 0.82rem; padding: 6px 8px; border-radius: 8px; margin-bottom: 6px; }
.hallazgo.info { background: rgba(var(--primary-rgb), 0.08); color: var(--text); }
.hallazgo.alerta { background: rgba(var(--error-rgb), 0.1); color: var(--error); }
.hallazgos .btn { margin-top: 6px; }

.conceptos-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.conceptos-table th {
  text-align: left;
  color: var(--text-secondary);
  font-weight: 600;
  border-bottom: 1px solid var(--border);
  padding: 8px 10px;
}

.conceptos-table th.num, .conceptos-table td.num { text-align: center; }

.conceptos-table td {
  padding: 6px 10px;
  border-bottom: 1px solid var(--divider-weak);
  color: var(--text);
}

.field-input {
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 7px 9px;
  font-size: 0.82rem;
  width: 100%;
  min-width: 90px;
}

.num-input { width: 90px; text-align: right; }

.param-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: 12px;
  margin-top: 14px;
}

.field label {
  display: block;
  font-size: 0.72rem;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.field-wide { grid-column: 1 / -1; }

.select-input.block { width: 100%; }

.rif-row { display: flex; gap: 8px; }
.rif-row .field-input { flex: 1; }
.rif-row .btn { white-space: nowrap; }

.prov-form {
  margin-top: 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  background: var(--background);
}

.prov-form h4 { font-size: 0.9rem; color: var(--text); margin-bottom: 4px; }

.check-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 0.82rem;
  color: var(--text);
  cursor: pointer;
}

.cond-muted { color: var(--text-secondary); font-size: 0.78rem; }

.row-actions { display: flex; gap: 6px; justify-content: flex-end; }

.btn-danger { background: rgba(var(--error-rgb), 0.1); color: var(--error); }
.btn-danger:hover { background: rgba(var(--error-rgb), 0.18); }
</style>
