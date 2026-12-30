<template>
  <div class="pc-view">
    <ReportHeader
      title="Plan de Cuentas"
      icon="&#128218;"
      badge="Catálogo · universal"
      accent="#0f766e"
      subtitle="Estructura jerárquica de cuentas (máx. 5 niveles): alta, reapadronado con cascada, exportación CSV/XLSX e importación del .xls."
    >
      <template #actions>
        <button class="btn" @click="pickFile">Importar .xls</button>
        <button v-if="puedeExportar" class="btn" :disabled="!cuentas.length" @click="exportar('csv')">Exportar CSV</button>
        <button v-if="puedeExportar" class="btn" :disabled="!cuentas.length" @click="exportar('xlsx')">Exportar XLSX</button>
        <button class="btn btn-primary" @click="nuevaCuenta(null)">+ Nueva cuenta</button>
        <input ref="fileInput" type="file" accept=".xls,.xlsx" class="hidden-file" @change="onFileChange" />
      </template>
    </ReportHeader>

    <div v-if="error" class="error-box">&#9888; {{ error }}</div>
    <div v-if="notice" class="notice-box">{{ notice }}</div>
    <div v-if="estadoSync" class="sync-line" :class="estadoSync.kind">{{ estadoSync.text }}</div>

    <!-- ===== Barra de filtros ===== -->
    <div v-if="cuentas.length" class="card">
      <div class="toolbar">
        <input
          v-model="busqueda"
          class="search-input"
          type="search"
          placeholder="Buscar código o nombre…"
        />
        <select v-model="filtroNivel" class="select-input">
          <option value="">Todos los niveles</option>
          <option v-for="n in 5" :key="n" :value="String(n)">Nivel {{ n }}</option>
        </select>
        <select v-model="filtroGrupo" class="select-input">
          <option value="">Todos los grupos</option>
          <option v-for="g in grupos" :key="g.codigo" :value="g.codigo">{{ g.codigo }} {{ g.nombre }}</option>
        </select>
        <label class="check-line">
          <input v-model="soloMovimiento" type="checkbox" />
          Solo movimientos
        </label>
        <label class="check-line">
          <input v-model="soloInactivas" type="checkbox" />
          Solo inactivas
        </label>
        <span class="count">{{ filas.length }} de {{ cuentas.length }}</span>
        <span class="tree-btns">
          <button
            type="button"
            class="btn btn-ghost"
            :disabled="hayFiltro"
            :title="hayFiltro ? 'Disponible al limpiar los filtros' : ''"
            @click="expandirTodo"
          >
            Expandir todo
          </button>
          <button type="button" class="btn btn-ghost" :disabled="hayFiltro" @click="colapsarTodo">
            Colapsar todo
          </button>
        </span>
      </div>

      <div class="stats">
        <div class="stat"><b>{{ stats.total }}</b><span>cuentas</span></div>
        <div class="stat"><b>{{ stats.grupos }}</b><span>grupos</span></div>
        <div class="stat"><b>{{ stats.hojas }}</b><span>movimientos</span></div>
        <div class="stat"><b>{{ stats.inactivas }}</b><span>inactivas</span></div>
      </div>
    </div>

    <!-- ===== Tabla plana con sangría (§6.2) ===== -->
    <div v-if="cuentas.length" class="card">
      <div v-if="filas.length" class="table-scroll">
        <table class="pc-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Cuenta</th>
              <th class="col-nivel">Nivel</th>
              <th>Naturaleza</th>
              <th>Mov.</th>
              <th class="col-orden">Orden</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="c in filas"
              :key="c.codigo"
              :class="{
                'is-parent': !c.esMovimiento,
                'is-off': c.activa === false,
                'is-contexto': !c.coincide,
                dragging: arrastrando === c.codigo
              }"
              :draggable="c.esMovimiento"
              @dragstart="arrastrar($event, c)"
              @dragover.prevent
              @drop="soltar($event, c)"
            >
              <td class="mono">
                <template v-for="(p, i) in partesResaltado(c.codigo)" :key="'c' + i">
                  <mark v-if="p.hit">{{ p.t }}</mark><template v-else>{{ p.t }}</template>
                </template>
              </td>
              <td class="col-cuenta">
                <span class="celda-cuenta" :style="{ '--n': c.nivel }">
                  <!-- Rama: con filtro todo lo visible ya está "abierto". -->
                  <span v-if="!c.esMovimiento && hayFiltro" class="tree-toggle is-static" aria-hidden="true">▾</span>
                  <button
                    v-else-if="!c.esMovimiento"
                    type="button"
                    class="tree-toggle"
                    :aria-expanded="expandidos.has(c.codigo)"
                    :aria-label="(expandidos.has(c.codigo) ? 'Colapsar ' : 'Expandir ') + c.codigo"
                    @click="alternarRama(c)"
                  >
                    {{ expandidos.has(c.codigo) ? '▾' : '▸' }}
                  </button>
                  <span v-else class="tree-leaf" aria-hidden="true"></span>
                  <span class="cuenta-texto">
                    <span class="cuenta-nombre">
                      <template v-for="(p, i) in partesResaltado(c.nombre)" :key="'n' + i">
                        <mark v-if="p.hit">{{ p.t }}</mark><template v-else>{{ p.t }}</template>
                      </template>
                    </span>
                    <span
                      v-if="!c.esMovimiento"
                      class="tag tag-sub"
                      :title="(conteoHijos.get(c.codigo) || 0) + ' subcuenta(s)'"
                    >
                      {{ conteoHijos.get(c.codigo) || 0 }} sub
                    </span>
                  </span>
                </span>
              </td>
              <td class="col-nivel">{{ c.nivel }}</td>
              <td><span class="tag" :class="'nat-' + (c.naturaleza || 'A').toLowerCase()">{{ c.naturaleza || '—' }}</span></td>
              <td>{{ c.esMovimiento ? 'Sí' : '—' }}</td>
              <td class="num col-orden">{{ c.orden }}</td>
              <td>
                <span class="tag" :class="c.activa === false ? 'tag-off' : 'tag-on'">
                  {{ c.activa === false ? 'Inactiva' : 'Activa' }}
                </span>
              </td>
              <td class="row-actions">
                <button class="btn" @click="nuevaCuenta(c)">+ Sub</button>
                <button v-if="c.esMovimiento" class="btn" @click="editarCuenta(c)">Editar</button>
                <button
                  class="btn btn-ghost"
                  title="Más acciones"
                  @click.stop="menuAbierto = menuAbierto === c.codigo ? null : c.codigo"
                >
                  &#8942;
                </button>
                <div v-if="menuAbierto === c.codigo" class="row-menu" @click.stop>
                  <span v-if="!c.esMovimiento" class="menu-nota">
                    Cabecera: solo se le agregan subcuentas
                  </span>
                  <button v-if="c.esMovimiento" @click="abrirMover(c)">Mover a…</button>
                  <button @click="nuevaCuenta(c)">Nueva subcuenta</button>
                  <button v-if="c.esMovimiento" @click="duplicar(c)">Duplicar</button>
                  <button v-if="puedeExportar" @click="exportar('csv', c)">Exportar rama</button>
                  <button v-if="c.esMovimiento" @click="alternarEstado(c)">
                    {{ c.activa === false ? 'Activar' : 'Desactivar' }}
                  </button>
                  <button v-if="c.esMovimiento" class="danger" @click="eliminarCuenta(c)">Eliminar</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <p>Ninguna cuenta coincide con los filtros.</p>
        <button class="btn" @click="limpiarFiltros">Limpiar filtros</button>
      </div>
    </div>

    <div v-else-if="!cargando" class="card empty-state">
      <p>No hay plan de cuentas en este dispositivo.</p>
      <p class="muted">Importa el archivo «Plan de Cuentas contables.xls» o siembra el catálogo corregido.</p>
      <div class="btn-row">
        <button class="btn btn-primary" @click="sembrarSemilla">Cargar catálogo corregido</button>
        <button class="btn" @click="pickFile">Importar .xls</button>
      </div>
    </div>

    <!-- ===== Modal: ficha de cuenta (§6.3) ===== -->
    <div v-if="form" class="modal-backdrop" @click.self="cerrarForm">
      <div class="modal modal-wide">
        <h3>{{ esNuevo ? 'Nueva cuenta' : `Editar ${form.codigo}` }}</h3>

        <div class="grid">
          <div class="field">
            <label>Código *</label>
            <input v-model="form.codigo" class="input mono" placeholder="1.1.1.01.001" :disabled="!esNuevo && !editandoCodigo" />
            <small class="hint">
              <template v-if="esNuevo">Sugerido: {{ sugerido }} (puedes cambiarlo)</template>
              <template v-else-if="!editandoCodigo">
                La identidad es el código.
                <button class="link" type="button" @click="editandoCodigo = true">Cambiar código…</button>
              </template>
              <template v-else>Cambiar el código reapadrona la rama y repara referencias.</template>
            </small>
          </div>

          <div class="field">
            <label>Nombre *</label>
            <input v-model="form.nombre" class="input" placeholder="Nombre de la cuenta" />
          </div>

          <div class="field">
            <label>Naturaleza</label>
            <select v-model="form.naturaleza" class="input">
              <option v-for="n in NATURALEZAS" :key="n.valor" :value="n.valor">{{ n.label }}</option>
            </select>
            <small class="hint">Se deriva del código; puedes ajustarla si el contador lo requiere.</small>
          </div>

          <div class="field">
            <label>Estado</label>
            <select v-model="form.activa" class="input">
              <option :value="true">Activa</option>
              <option :value="false">Inactiva (auditoría)</option>
            </select>
          </div>

          <div class="field">
            <label>Grupo</label>
            <input class="input" :value="grupoDe(form.codigo)" disabled />
            <small class="hint">Se deriva de la primera cifra del código.</small>
          </div>

          <div class="field">
            <label>Tipo de movimiento</label>
            <input class="input" :value="esCabecera(form.codigo) ? 'Cabecera (tiene subcuentas)' : 'Movimiento (hoja)'" disabled />
          </div>
        </div>

        <h4 class="sub">Configuración de artículos (hereda al crear artículos)</h4>
        <div class="grid">
          <div class="field">
            <label>Tipo</label>
            <select v-model="config.tipo" class="input">
              <option value="Servicio">Servicio</option>
              <option value="Producto">Producto</option>
            </select>
          </div>
          <div class="field">
            <label>IVA</label>
            <select v-model="config.iva" class="input">
              <option v-for="i in IVAS" :key="i" :value="i">{{ i }}</option>
            </select>
          </div>
          <div class="field">
            <label>Grupo de artículos</label>
            <input v-model="config.grupoArticulos" class="input" placeholder="Opcional" />
          </div>
          <div class="field field-check">
            <label class="check-line">
              <input v-model="config.paraVenta" type="checkbox" />
              Artículo para venta
            </label>
          </div>
        </div>

        <h4 class="sub">Saldos (§9 — informativos)</h4>
        <div class="grid grid-4">
          <div class="field"><label>Saldo inicial</label><input v-model.number="form.saldoInicial" type="number" step="0.01" class="input num" /></div>
          <div class="field"><label>Debe</label><input v-model.number="form.debe" type="number" step="0.01" class="input num" /></div>
          <div class="field"><label>Haber</label><input v-model.number="form.haber" type="number" step="0.01" class="input num" /></div>
          <div class="field"><label>Saldo final</label><input v-model.number="form.saldoFinal" type="number" step="0.01" class="input num" /></div>
        </div>

        <div class="modal-actions">
          <button class="btn" @click="cerrarForm">Cancelar</button>
          <button class="btn btn-primary" :disabled="guardando" @click="guardar">
            {{ guardando ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ===== Modal: mover a… (§6.2) ===== -->
    <div v-if="mover" class="modal-backdrop" @click.self="mover = null">
      <div class="modal">
        <h3>Mover «{{ mover.codigo }}»</h3>
        <p class="muted">
          La cuenta y toda su rama se reapadronarán bajo el nuevo padre; los códigos de los
          descendientes se recalculan en cascada y las referencias existentes se reparan.
        </p>
        <div class="field">
          <label>Nuevo padre</label>
          <select v-model="mover.nuevoPadre" class="input">
            <option v-for="p in padresValidos" :key="p.codigo" :value="p.codigo">
              {{ p.codigo }} — {{ p.nombre }}
            </option>
          </select>
          <small class="hint">No se puede mover bajo sí misma ni bajo una de sus subcuentas.</small>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="mover = null">Cancelar</button>
          <button class="btn btn-primary" :disabled="!mover.nuevoPadre" @click="confirmarMover">Mover</button>
        </div>
      </div>
    </div>

    <!-- ===== Modal: eliminar con usos (§6.4) ===== -->
    <div v-if="borrando" class="modal-backdrop" @click.self="borrando = null">
      <div class="modal modal-wide">
        <h3>Eliminar {{ borrando.codigos.length > 1 ? `${borrando.codigos.length} cuentas` : borrando.codigos[0] }}</h3>

        <div v-if="borrando.usos.length" class="usos">
          <p class="muted">Estas cuentas están referenciadas por otros registros:</p>
          <ul>
            <li v-for="(u, i) in borrando.usos" :key="i">
              <b>{{ TABLA_LABEL[u.tabla] || u.tabla }}</b> · {{ u.campo }} →
              {{ u.codigo }} ({{ u.cantidad }} registro(s):
              {{ u.ejemplos.join(', ') }})
            </li>
          </ul>
          <div class="field">
            <label>Reasignar referencias a…</label>
            <select v-model="borrando.reasignarA" class="input">
              <option value="">— Elegir cuenta destino —</option>
              <option v-for="c in cuentasReasignacion" :key="c.codigo" :value="c.codigo">
                {{ c.codigo }} — {{ c.nombre }}
              </option>
            </select>
          </div>
          <div class="modal-actions">
            <button class="btn" @click="borrando = null">Cancelar</button>
            <button class="btn" :disabled="!borrando.reasignarA" @click="confirmarBorrar('reasignar')">
              Reasignar y eliminar
            </button>
            <button class="btn btn-danger" @click="confirmarBorrar('limpiar')">Limpiar referencias y eliminar</button>
          </div>
        </div>

        <template v-else>
          <p class="muted">No hay registros que referencien estas cuentas.</p>
          <div class="modal-actions">
            <button class="btn" @click="borrando = null">Cancelar</button>
            <button class="btn btn-danger" @click="confirmarBorrar('directo')">Eliminar</button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script>
import ReportHeader from './ReportHeader.vue'
import {
  NATURALEZAS,
  calcularCodigoHijo,
  crearCuenta,
  editarCuenta,
  eliminarCuenta as eliminarCuentaSvc,
  exportarCsv,
  exportarXlsx,
  filasVisiblesArbol,
  gruposDelPlan,
  hayFiltroActivo,
  moverCuenta,
  refrescarJerarquia,
  reordenarCuentas,
  repararReferencias,
  validarCuenta
} from '../services/planCuentas.js'
import { corregirPlan, parsePlanDeCuentasBuf } from '../services/importAccounts.js'
import { PLAN_CUENTAS_SEMILLA, PLAN_CUENTAS_HASH } from '../data/planCuentasSemilla.js'
import { OPCIONES_IVA } from '../services/articulos.js'
import {
  agregarPendiente,
  borrarCuentas,
  getCuentas,
  getProveedores,
  saveCuentas,
  saveProveedores,
  setParametro
} from '../stores/maestrosDb.js'
import { getArticulos, saveArticulos } from '../stores/articulosDb.js'
import { getActivosFijos, saveActivosFijos } from '../stores/activosFijosDb.js'
import { getDocumentosNoFiscales, saveDocumentosNoFiscales } from '../stores/documentosNoFiscalesDb.js'
import { postJson, getJson } from '../utils/api.js'
import { showAlert, showConfirm, showToast } from '../utils/dialog.js'
import { filtrarPorEmpresa } from '../services/aislamientoServidor.js'
import { empresaActiva } from '../utils/empresa.js'
import { canModulo } from '../utils/auth.js'

// Etiquetas legibles de las tablas que referencian una cuenta (§4).
const TABLA_LABEL = {
  articulos: 'Artículos',
  proveedores: 'Proveedores',
  activosFijos: 'Activos fijos',
  documentosNoFiscales: 'Documentos no fiscales'
}

function num(v) {
  const n = Number(v)
  return isFinite(n) ? n : 0
}

export default {
  name: 'PlanCuentasView',
  components: { ReportHeader },
  data() {
    return {
      // Etiquetas de las tablas que referencian una cuenta (se copian
      // aquí para poder usarlas en el template).
      TABLA_LABEL: { ...TABLA_LABEL },
      cuentas: [],
      cargando: true,
      guardando: false,
      error: '',
      notice: '',
      estadoSync: null,
      // Filtros
      busqueda: '',
      filtroNivel: '',
      filtroGrupo: '',
      soloMovimiento: false,
      soloInactivas: false,
      // Árbol colapsable: códigos de las cabeceras abiertas
      // (vacío = solo las raíces del plan).
      expandidos: new Set(),
      // Ficha
      form: null,
      config: { tipo: 'Servicio', iva: 'No aplica', paraVenta: false, grupoArticulos: '' },
      esNuevo: true,
      editandoCodigo: false,
      codigoOriginal: '',
      // Menú contextual y modales
      menuAbierto: null,
      mover: null,
      borrando: null,
      arrastrando: null
    }
  },
  computed: {
    puedeExportar() {
      return canModulo('contabilidad', 'exportar')
    },
    NATURALEZAS() {
      return NATURALEZAS
    },
    IVAS() {
      return OPCIONES_IVA
    },
    grupos() {
      return gruposDelPlan(this.cuentas)
    },
    filtrosVista() {
      return {
        busqueda: this.busqueda,
        nivel: this.filtroNivel,
        grupo: this.filtroGrupo,
        soloMovimiento: this.soloMovimiento,
        soloInactivas: this.soloInactivas
      }
    },
    hayFiltro() {
      return hayFiltroActivo(this.filtrosVista)
    },
    filas() {
      // Árbol colapsable: a mano según `expandidos`; con filtros,
      // ruta automática hasta las coincidencias (services/planCuentas.js).
      return filasVisiblesArbol(this.cuentas, {
        expandidos: this.expandidos,
        filtros: this.filtrosVista
      })
    },
    // Cuántas subcuentas directas tiene cada cabecera (badge "N sub").
    conteoHijos() {
      const m = new Map()
      for (const c of this.cuentas) {
        if (!c.codigoPadre) continue
        m.set(c.codigoPadre, (m.get(c.codigoPadre) || 0) + 1)
      }
      return m
    },
    stats() {
      return {
        total: this.cuentas.length,
        grupos: this.cuentas.filter((c) => c.nivel === 1).length,
        hojas: this.cuentas.filter((c) => c.esMovimiento).length,
        inactivas: this.cuentas.filter((c) => c.activa === false).length
      }
    },
    sugerido() {
      if (!this.form) return ''
      const padre = this.form.codigoPadre || ''
      return calcularCodigoHijo(padre, this.cuentas)
    },
    // Candidatos a padre: toda la cuenta excepto la que se mueve y sus descendientes.
    padresValidos() {
      if (!this.mover) return []
      const excluidos = new Set([this.mover.codigo])
      for (const c of this.cuentas) {
        if (c.codigo === this.mover.codigo || c.codigo.startsWith(this.mover.codigo + '.')) {
          excluidos.add(c.codigo)
        }
      }
      return this.cuentas.filter((c) => !excluidos.has(c.codigo))
    },
    cuentasReasignacion() {
      if (!this.borrando) return []
      const excluidos = new Set(this.borrando.codigos)
      return this.cuentas.filter((c) => !excluidos.has(c.codigo))
    }
  },
  async mounted() {
    await this.cargar()
  },
  methods: {
    async cargar() {
      this.cargando = true
      try {
        let cuentas = (await getCuentas().catch(() => [])) || []
        // Base local vacía (navegador nuevo u otra empresa): bajar el
        // plan de la API de ESTA empresa, guardarlo y mostrarlo. Es la
        // misma configuración que la matriz escribe en cada empresa.
        if (!cuentas.length) cuentas = await this.descargarDelServidor()
        // La API guarda en snake_case (codigo_padre, es_movimiento);
        // el servicio y el árbol trabajan con la forma normalizada
        // (codigoPadre, esMovimiento, nivel, grupo… derivados del código).
        this.cuentas = refrescarJerarquia(cuentas)
      } finally {
        this.cargando = false
      }
    },

    // Trae el plan de cuentas de la empresa activa desde la API y lo
    // deja en local (IndexedDB). Sin conexión devuelve [] y se ofrece
    // sembrar el catálogo.
    async descargarDelServidor() {
      try {
        const empresaId = (empresaActiva() || {}).id || null
        const res = await getJson('/accounts')
        const crudos = (res && res.cuentas) || []
        const { filas } = filtrarPorEmpresa(crudos, empresaId)
        if (!filas.length) return []
        await saveCuentas(filas)
        return filas
      } catch {
        return []
      }
    },

    grupoDe(codigo) {
      const raiz = String(codigo || '').split('.')[0]
      const c = this.cuentas.find((x) => x.codigo === raiz)
      return c ? `${c.codigo} ${c.nombre}` : raiz
    },

    esCabecera(codigo) {
      return this.cuentas.some((c) => c.codigoPadre === codigo)
    },

    limpiarFiltros() {
      this.busqueda = ''
      this.filtroNivel = ''
      this.filtroGrupo = ''
      this.soloMovimiento = false
      this.soloInactivas = false
    },

    // ---------------- Árbol colapsable ----------------

    // Partes de un texto para resaltar la búsqueda (sin v-html:
    // se renderiza como nodos, sin interpretar HTML del dato).
    partesResaltado(texto) {
      const t = String(texto ?? '')
      const q = this.busqueda.trim().toLowerCase()
      if (!q) return [{ t, hit: false }]
      const partes = []
      const lower = t.toLowerCase()
      let i = 0
      for (;;) {
        const j = lower.indexOf(q, i)
        if (j < 0) {
          if (i < t.length) partes.push({ t: t.slice(i), hit: false })
          break
        }
        if (j > i) partes.push({ t: t.slice(i, j), hit: false })
        partes.push({ t: t.slice(j, j + q.length), hit: true })
        i = j + q.length
      }
      return partes
    },

    alternarRama(c) {
      if (this.hayFiltro || c.esMovimiento) return
      if (this.expandidos.has(c.codigo)) this.expandidos.delete(c.codigo)
      else this.expandidos.add(c.codigo)
    },
    expandirTodo() {
      if (this.hayFiltro) return
      for (const c of this.cuentas) {
        if (!c.esMovimiento) this.expandidos.add(c.codigo)
      }
    },
    colapsarTodo() {
      this.expandidos.clear()
    },

    // ---------------- Persistencia ----------------

    async persistir(nuevasCuentas, { cambios = [], sinSync = false } = {}) {
      await saveCuentas(nuevasCuentas)
      // Un reapadronar cambia la clave (keyPath = codigo): hay que borrar
      // las claves viejas o quedarían duplicados fantasma en IndexedDB.
      if (cambios.length) {
        await borrarCuentas(cambios.map((x) => x.desde))
      }
      this.cuentas = nuevasCuentas
      if (!sinSync) await this.sincronizar(nuevasCuentas, cambios)
    },

    // `cambios` = [{ desde, hasta }] de un reapadronar: viajan en
    // el payload para que el servidor renombre la rama y repare
    // las referencias en la misma transacción (§4).
    async sincronizar(cuentas, cambios = []) {
      try {
        const res = await postJson('/accounts/sync', { cuentas, cambios })
        this.estadoSync = {
          kind: 'ok',
          text: `Sincronizado con PostgreSQL (${res.inserted || 0} nuevas, ${res.updated || 0} actualizadas).`
        }
      } catch {
        this.estadoSync = {
          kind: 'warn',
          text: 'Servidor no disponible: cambios guardados en el dispositivo; se reintentará.'
        }
        await agregarPendiente('accounts', { cuentas, cambios }, { motivo: 'sync_cuentas' })
      }
    },

    // ---------------- Ficha (crear / editar) ----------------

    nuevaCuenta(padre) {
      this.menuAbierto = null
      this.esNuevo = true
      this.editandoCodigo = true
      this.codigoOriginal = ''
      const codigoPadre = padre ? padre.codigo : ''
      const codigo = calcularCodigoHijo(codigoPadre, this.cuentas)
      this.form = {
        codigo,
        codigoPadre,
        nombre: '',
        naturaleza: 'A',
        activa: true,
        saldoInicial: 0,
        debe: 0,
        haber: 0,
        saldoFinal: 0
      }
      this.config = { tipo: 'Servicio', iva: 'No aplica', paraVenta: false, grupoArticulos: '' }
    },

    editarCuenta(c) {
      this.menuAbierto = null
      this.esNuevo = false
      this.editandoCodigo = false
      this.codigoOriginal = c.codigo
      this.form = {
        codigo: c.codigo,
        codigoPadre: c.codigoPadre || '',
        nombre: c.nombre,
        naturaleza: c.naturaleza || 'A',
        activa: c.activa !== false,
        saldoInicial: num(c.saldoInicial),
        debe: num(c.debe),
        haber: num(c.haber),
        saldoFinal: num(c.saldoFinal)
      }
      this.config = {
        tipo: (c.config && c.config.tipo) || 'Servicio',
        iva: (c.config && c.config.iva) || 'No aplica',
        paraVenta: !!(c.config && c.config.paraVenta),
        grupoArticulos: (c.config && c.config.grupoArticulos) || ''
      }
    },

    cerrarForm() {
      this.form = null
    },

    async guardar() {
      const candidata = {
        ...this.form,
        config: { ...this.config }
      }
      const mensaje = validarCuenta(candidata, {
        existentes: this.cuentas,
        esNuevo: this.esNuevo,
        codigoOriginal: this.codigoOriginal
      })
      if (mensaje) {
        await showAlert(mensaje, { type: 'warning', title: 'Revisa la cuenta' })
        return
      }

      this.guardando = true
      try {
        const r = this.esNuevo
          ? crearCuenta(this.cuentas, candidata)
          : editarCuenta(this.cuentas, this.codigoOriginal, candidata)
        if (!r.ok) {
          await showAlert(r.error, { type: 'warning', title: 'No se pudo guardar' })
          return
        }
        await this.persistir(r.cuentas, { cambios: r.cambios || [] })
        if (r.cambios && r.cambios.length) {
          await this.repararReferencias(r.cambios)
          showToast(`${r.cambios.length} código(s) recalculado(s); referencias reparadas.`)
        } else {
          showToast(this.esNuevo ? `Cuenta creada: ${r.cuenta.codigo}` : 'Cuenta actualizada.')
        }
        this.form = null
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo guardar la cuenta', {
          type: 'error',
          title: 'Plan de Cuentas'
        })
      } finally {
        this.guardando = false
      }
    },

    // ---------------- Menú contextual ----------------

    async abrirMover(c) {
      this.menuAbierto = null
      this.mover = { codigo: c.codigo, nuevoPadre: '' }
    },

    async confirmarMover() {
      const r = moverCuenta(this.cuentas, {
        codigo: this.mover.codigo,
        nuevoPadre: this.mover.nuevoPadre
      })
      if (!r.ok) {
        await showAlert(r.error, { type: 'warning', title: 'No se puede mover' })
        return
      }
      await this.persistir(r.cuentas, { cambios: r.cambios || [] })
      if (r.cambios && r.cambios.length) await this.repararReferencias(r.cambios)
      showToast(`Movida a ${r.cuenta.codigo} — ${r.cuenta.nombre}`)
      this.mover = null
    },

    duplicar(c) {
      this.menuAbierto = null
      this.esNuevo = true
      this.editandoCodigo = true
      this.codigoOriginal = ''
      const codigo = calcularCodigoHijo(c.codigoPadre || '', this.cuentas)
      this.form = {
        codigo,
        codigoPadre: c.codigoPadre || '',
        nombre: `${c.nombre} (copia)`,
        naturaleza: c.naturaleza || 'A',
        activa: true,
        saldoInicial: 0,
        debe: 0,
        haber: 0,
        saldoFinal: 0
      }
      this.config = {
        tipo: (c.config && c.config.tipo) || 'Servicio',
        iva: (c.config && c.config.iva) || 'No aplica',
        paraVenta: !!(c.config && c.config.paraVenta),
        grupoArticulos: (c.config && c.config.grupoArticulos) || ''
      }
    },

    async alternarEstado(c) {
      this.menuAbierto = null
      const r = editarCuenta(this.cuentas, c.codigo, { activa: c.activa === false })
      if (!r.ok) {
        await showAlert(r.error, { type: 'error', title: 'Plan de Cuentas' })
        return
      }
      await this.persistir(r.cuentas)
      showToast(`${c.codigo} ${r.cuenta.activa ? 'activada' : 'desactivada'} (auditoría).`)
    },

    // ---------------- Arrastrar y soltar (reordenar hermanos) ----------------

    arrastrar(ev, c) {
      this.arrastrando = c.codigo
      ev.dataTransfer.effectAllowed = 'move'
      ev.dataTransfer.setData('text/plain', c.codigo)
    },

    async soltar(ev, destino) {
      const origen = this.arrastrando || ev.dataTransfer.getData('text/plain')
      this.arrastrando = null
      if (!origen || origen === destino.codigo) return

      const cuenta = this.cuentas.find((c) => c.codigo === origen)
      if (!cuenta) return
      if ((cuenta.codigoPadre || '') !== (destino.codigoPadre || '')) {
        showToast('Solo se reordenan cuentas hermanas; usa «Mover a…» para cambiar de padre.', {
          type: 'warning'
        })
        return
      }
      // Posición del destino dentro de sus hermanos ordenados por `orden`.
      const hermanos = this.cuentas
        .filter((c) => (c.codigoPadre || '') === (destino.codigoPadre || ''))
        .sort((a, b) => a.orden - b.orden)
      const posicion = hermanos.findIndex((c) => c.codigo === destino.codigo)
      const r = reordenarCuentas(this.cuentas, origen, posicion)
      if (!r.ok) {
        await showAlert(r.error, { type: 'error', title: 'No se pudo reordenar' })
        return
      }
      await this.persistir(r.cuentas)
      showToast(`${origen} reposicionada en ${posicion + 1}.`)
    },

    // ---------------- Eliminar con guardas (§4 / §6.4) ----------------

    async eliminarCuenta(c) {
      this.menuAbierto = null
      const referencias = await this.cargarReferencias()

      // Las cabeceras no llegan aquí (el menú no ofrece Eliminar) y
      // el servicio además las rechaza (motivo `cabecera_protegida`).
      const codigos = [c.codigo]
      const r = eliminarCuentaSvc(this.cuentas, codigos, { referencias })
      if (!r.ok && r.motivo === 'referenciada') {
        this.borrando = { codigos, usos: r.usos, referencias, reasignarA: '' }
        return
      }
      if (!r.ok) {
        await showAlert(r.error, { type: 'warning', title: 'No se puede eliminar' })
        return
      }
      await this.aplicarBorrado(r, 'directo')
    },

    async confirmarBorrar(modo) {
      const { codigos, referencias, reasignarA } = this.borrando
      const opciones = { referencias }
      if (modo === 'reasignar') opciones.reasignarA = reasignarA
      if (modo === 'limpiar') opciones.limpiar = true

      const r = eliminarCuentaSvc(this.cuentas, codigos, opciones)
      if (!r.ok) {
        await showAlert(r.error, { type: 'warning', title: 'No se puede eliminar' })
        return
      }
      await this.aplicarBorrado(r, modo, referencias)
    },

    async aplicarBorrado(r, modo, referenciasOriginal = null) {
      // Mismas opciones que se aplicaron localmente: viajan al
      // servidor para que reescriba (o limpie) las referencias en
      // la misma transacción (§4: "reasignarlo… o eliminarlo").
      const payload = { codigos: r.eliminadas }
      if (modo === 'reasignar' && this.borrando) payload.reasignarA = this.borrando.reasignarA
      if (modo === 'limpiar') payload.limpiar = true

      try {
        await borrarCuentas(r.eliminadas)
        await saveCuentas(r.cuentas)
        this.cuentas = r.cuentas

        // Si se reasignaron o limpiaron referencias, se guardan también.
        if (referenciasOriginal && modo !== 'directo' && r.referencias) {
          await this.guardarReferencias(r.referencias, referenciasOriginal)
        }

        this.borrando = null
        const n = r.eliminadas.length
        showToast(n > 1 ? `${n} cuentas eliminadas.` : `Cuenta ${r.eliminadas[0]} eliminada.`)

        try {
          await postJson('/accounts/delete', payload)
          this.estadoSync = { kind: 'ok', text: 'Eliminación sincronizada con PostgreSQL.' }
        } catch {
          this.estadoSync = { kind: 'warn', text: 'Eliminación guardada localmente; pendiente de sincronizar.' }
          await agregarPendiente('accounts_delete', payload, { motivo: 'delete_cuentas' })
        }
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo eliminar', {
          type: 'error',
          title: 'Plan de Cuentas'
        })
      }
    },

    // ---------------- Referencias vivas (artículos, proveedores, …) ----------------

    async cargarReferencias() {
      const [articulos, proveedores, activos, documentos] = await Promise.all([
        getArticulos().catch(() => []),
        getProveedores().catch(() => []),
        getActivosFijos().catch(() => []),
        getDocumentosNoFiscales().catch(() => [])
      ])
      return { articulos, proveedores, activosFijos: activos, documentosNoFiscales: documentos }
    },

    async guardarReferencias(despues, antes) {
      // Solo se reescriben las tablas cuyo contenido cambió (evita
      // tocar IndexedDB y encolar sync de tablas intactas).
      const guardar = []
      const mismo = (a, b) => JSON.stringify(a) === JSON.stringify(b)

      if (!mismo(despues.articulos, antes.articulos)) {
        guardar.push(
          saveArticulos(despues.articulos)
            .then(() => agregarPendiente('articulos', { articulos: despues.articulos }, { motivo: 'reparar_ref_articulos' }))
        )
      }
      if (!mismo(despues.proveedores, antes.proveedores)) {
        guardar.push(
          saveProveedores(despues.proveedores)
            .then(() => agregarPendiente('proveedores', { proveedores: despues.proveedores }, { motivo: 'reparar_ref_proveedores' }))
        )
      }
      if (!mismo(despues.activosFijos, antes.activosFijos)) {
        guardar.push(
          saveActivosFijos(despues.activosFijos)
            .then(() => agregarPendiente('activosFijos', { activos: despues.activosFijos }, { motivo: 'reparar_ref_activos' }))
        )
      }
      if (!mismo(despues.documentosNoFiscales, antes.documentosNoFiscales)) {
        guardar.push(
          saveDocumentosNoFiscales(despues.documentosNoFiscales)
            .then(() => agregarPendiente('documentos_no_fiscales', { documentos: despues.documentosNoFiscales }, { motivo: 'reparar_ref_documentos' }))
        )
      }
      await Promise.all(guardar)
    },

    // Reescribe las referencias que apuntaban a códigos viejos tras un
    // reapadronar (§4: "reparación de referencias en una transacción").
    async repararReferencias(cambios) {
      if (!cambios || !cambios.length) return
      const referencias = await this.cargarReferencias()
      const r = repararReferencias(cambios, referencias)
      if (!r.reparaciones) return
      await this.guardarReferencias(r.referencias, referencias)
      showToast(`${r.reparaciones} referencia(s) reparada(s).`)
    },

    // ---------------- Importar / exportar ----------------

    pickFile() {
      this.$refs.fileInput.click()
    },

    async onFileChange(e) {
      const file = e.target.files && e.target.files[0]
      e.target.value = ''
      if (!file) return
      this.error = ''
      this.notice = ''
      this.cargando = true
      try {
        const buf = await file.arrayBuffer()
        const { cuentas: crudas } = parsePlanDeCuentasBuf(buf)
        if (!crudas.length) throw new Error('No se encontraron cuentas contables en el archivo')

        const { cuentas, cambios } = corregirPlan(crudas)
        const ok = await showConfirm(
          `Se importarán ${cuentas.length} cuentas (Tier 1: ${cambios.tier1.length} correcciones de texto, ` +
            `Tier 2: ${cambios.tier2.movidas.length} reubicaciones aprobadas). ` +
            'Esto REEMPLAZA el plan actual del dispositivo. ¿Continuar?',
          { title: 'Importar plan de cuentas', confirmText: 'Importar' }
        )
        if (!ok) return

        // Reemplazo completo: se borran las que ya no vienen en el archivo.
        const nuevos = new Set(cuentas.map((c) => c.codigo))
        const obsoletos = this.cuentas.map((c) => c.codigo).filter((cod) => !nuevos.has(cod))
        if (obsoletos.length) await borrarCuentas(obsoletos)

        await saveCuentas(cuentas)
        this.cuentas = cuentas
        await setParametro('cuentasMeta', {
          fuente: file.name,
          fecha: new Date().toISOString(),
          total: cuentas.length
        })
        this.notice = `Importado: ${cuentas.length} cuentas (${file.name}).`
        showToast(`Plan importado: ${cuentas.length} cuentas.`)
        await this.sincronizar(cuentas)
      } catch (err) {
        this.error = (err && err.message) || 'Error al importar el plan de cuentas'
      } finally {
        this.cargando = false
      }
    },

    async sembrarSemilla() {
      const ok = await showConfirm(
        `Se cargarán las ${PLAN_CUENTAS_SEMILLA.length} cuentas del catálogo corregido ` +
          `(hash ${PLAN_CUENTAS_HASH.slice(0, 12)}…), con Tier 1 y Tier 2 aplicados. ¿Continuar?`,
        { title: 'Cargar catálogo corregido', confirmText: 'Cargar' }
      )
      if (!ok) return
      this.cargando = true
      try {
        const semilla = PLAN_CUENTAS_SEMILLA.map((c) => ({ ...c }))
        const obsoletos = this.cuentas.map((c) => c.codigo)
        if (obsoletos.length) await borrarCuentas(obsoletos)
        await saveCuentas(semilla)
        this.cuentas = semilla
        await setParametro('cuentasMeta', {
          fuente: 'catálogo corregido (embebido)',
          fecha: new Date().toISOString(),
          total: semilla.length
        })
        this.notice = `Catálogo corregido cargado: ${semilla.length} cuentas.`
        showToast('Catálogo corregido cargado.')
        await this.sincronizar(semilla)
      } finally {
        this.cargando = false
      }
    },

    exportar(formato, cuenta = null) {
      this.menuAbierto = null
      const opciones = cuenta ? { soloRama: cuenta.codigo } : {}
      const sufijo = cuenta ? `-${cuenta.codigo}` : ''
      try {
        if (formato === 'csv') {
          const csv = exportarCsv(this.cuentas, opciones)
          this.descargar(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `plan-cuentas${sufijo}.csv`)
        } else {
          const buf = exportarXlsx(this.cuentas, opciones)
          this.descargar(
            new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
            `plan-cuentas${sufijo}.xlsx`
          )
        }
        showToast(`Exportado${sufijo ? ` (${cuenta.codigo})` : ''}.`)
      } catch (e) {
        this.error = (e && e.message) || 'No se pudo exportar'
      }
    },

    descargar(blob, nombre) {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = nombre
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}
</script>

<style scoped>
.pc-view { display: flex; flex-direction: column; gap: 12px; }

.hidden-file { display: none; }

.error-box {
  background: #fee2e2; border: 1px solid #fecaca; color: #991b1b;
  border-radius: var(--radius); padding: 10px 12px; font-size: 0.86rem;
}
.notice-box {
  background: #dcfce7; border: 1px solid #bbf7d0; color: #166534;
  border-radius: var(--radius); padding: 10px 12px; font-size: 0.86rem;
}
.sync-line {
  border-radius: var(--radius); padding: 8px 12px; font-size: 0.82rem;
}
.sync-line.ok { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }
.sync-line.warn { background: #fef9c3; color: #854d0e; border: 1px solid #fde68a; }

.toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.search-input {
  flex: 1; min-width: 180px; padding: 8px 10px;
  border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--surface); color: var(--text); font-size: 0.86rem;
}
.select-input {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--surface); color: var(--text); font-size: 0.86rem;
}
.check-line { display: flex; align-items: center; gap: 6px; font-size: 0.84rem; color: var(--text-secondary); }
.count { margin-left: auto; font-size: 0.8rem; color: var(--text-secondary); }
.tree-btns { display: inline-flex; gap: 4px; }
.tree-btns .btn { padding: 5px 10px; font-size: 0.76rem; }

.stats { display: flex; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
.stat {
  flex: 1; min-width: 110px; background: var(--bg); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 8px 12px; display: flex; flex-direction: column;
}
.stat b { font-size: 1.15rem; color: #0f766e; }
.stat span { font-size: 0.74rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }

.table-scroll { overflow-x: auto; }
.pc-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; --sangria: 16px; }
.pc-table th {
  text-align: left; font-size: 0.72rem; text-transform: uppercase;
  letter-spacing: 0.04em; color: var(--text-secondary);
  padding: 8px 10px; border-bottom: 2px solid var(--border);
}
.pc-table td { padding: 7px 10px; border-bottom: 1px solid var(--border); vertical-align: middle; }
.pc-table tr.is-parent td { font-weight: 600; background: rgba(15, 118, 110, 0.04); }
/* La columna Cuenta necesita sitio para la sangría del árbol sin
   partir los nombres cortos en dos líneas. */
.pc-table .col-cuenta { min-width: 240px; }
.pc-table tr.is-off td { opacity: 0.55; font-style: italic; }
.pc-table tr.dragging { opacity: 0.4; }
/* Fila de contexto: es la ruta hasta una coincidencia, no pasó
   el filtro; queda atenuada para distinguirla. */
.pc-table tr.is-contexto td { color: var(--text-secondary); font-weight: 400; }

/* Árbol colapsable: chevron, sangría acotada y badge de subcuentas. */
.tree-toggle {
  min-width: 26px;
  min-height: 26px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-secondary);
  font-size: 0.78rem;
  border-radius: 6px;
  vertical-align: middle;
}
.tree-toggle:hover { background: rgba(15, 118, 110, 0.12); color: #0f766e; }
.tree-toggle.is-static { cursor: default; }
.tree-toggle.is-static:hover { background: transparent; color: var(--text-secondary); }
.tree-leaf { display: inline-block; min-width: 26px; vertical-align: middle; }
/* La sangría vive en el contenedor flex de la celda para que el
   chevron, el nombre y el badge viajen juntos al envolver. */
.celda-cuenta {
  display: flex;
  align-items: flex-start;
  gap: 2px;
  /* Sangría por nivel con tope: en pantallas angostas se reduce
     vía --sangria (ver media query) para no asfixiar el nombre. */
  padding-left: min(calc((var(--n, 1) - 1) * var(--sangria)), 72px);
}
.cuenta-texto { min-width: 0; }
.cuenta-nombre { vertical-align: middle; }
.tag-sub { margin-left: 6px; background: rgba(15, 118, 110, 0.12); color: #0f766e; }
/* Resaltado de la búsqueda (nodos <mark> renderizados por
   partesResaltado, nunca v-html). */
.pc-table mark {
  background: rgba(245, 158, 11, 0.35);
  color: inherit;
  border-radius: 3px;
  padding: 0 1px;
}
.menu-nota {
  display: block;
  padding: 6px 12px;
  font-size: 0.72rem;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--border);
}
.num { text-align: right; font-variant-numeric: tabular-nums; }

.row-actions { position: relative; white-space: nowrap; text-align: right; }
/* Estándar de botones de la app (mismo estilo que Artículos y el
   resto de vistas): sin esto, «+ Sub», «Editar» y «Guardar» se
   veían como botones crudos del navegador. */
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
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.btn-danger { color: var(--error); border-color: rgba(var(--error-rgb), 0.4); }
.row-actions .btn { padding: 3px 8px; font-size: 0.76rem; }
.btn-ghost { background: transparent; border: none; font-size: 1rem; cursor: pointer; color: var(--text-secondary); }
.row-menu {
  position: absolute; right: 0; top: calc(100% - 2px); z-index: 20;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--radius); box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14);
  display: flex; flex-direction: column; min-width: 190px; overflow: hidden;
}
.row-menu button {
  text-align: left; padding: 8px 12px; font-size: 0.82rem;
  background: transparent; border: none; cursor: pointer; color: var(--text);
}
.row-menu button:hover { background: rgba(15, 118, 110, 0.08); }
.row-menu button.danger { color: #b91c1c; }

.tag {
  display: inline-block; padding: 2px 8px; border-radius: 999px;
  font-size: 0.72rem; font-weight: 600;
}
.tag-on { background: #dcfce7; color: #166534; }
.tag-off { background: #f1f5f9; color: #64748b; }
.nat-a { background: #dbeafe; color: #1e40af; }
.nat-p { background: #fef3c7; color: #92400e; }
.nat-r { background: #dcfce7; color: #166534; }
.nat-e { background: #fee2e2; color: #991b1b; }
.nat-c { background: #ede9fe; color: #5b21b6; }

.empty-state { text-align: center; padding: 26px 14px; color: var(--text-secondary); }
.empty-state .muted { font-size: 0.85rem; margin-bottom: 6px; }
.btn-row { display: flex; gap: 10px; justify-content: center; margin-top: 10px; flex-wrap: wrap; }

.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45);
  display: flex; align-items: center; justify-content: center; z-index: 50;
}
.modal {
  background: var(--surface); border-radius: var(--radius); padding: 18px;
  width: min(560px, 92vw); max-height: 90vh; overflow-y: auto;
  display: flex; flex-direction: column; gap: 12px;
}
.modal-wide { width: min(760px, 94vw); }
.modal h3 { margin: 0; font-size: 1.02rem; }
.sub {
  margin: 6px 0 0; font-size: 0.76rem; text-transform: uppercase;
  letter-spacing: 0.05em; color: #0f766e; border-bottom: 1px solid var(--border); padding-bottom: 4px;
}
.modal-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }

.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.field { display: flex; flex-direction: column; gap: 5px; }
.field label { font-size: 0.78rem; color: var(--text-secondary); }
.field .input, .field select.input {
  padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--surface); color: var(--text); font-size: 0.87rem; width: 100%;
}
.field .input:disabled { background: var(--bg); color: var(--text-secondary); }
.field-check { justify-content: center; }
.hint { color: var(--text-secondary); font-size: 0.73rem; }
.link {
  background: none; border: none; color: var(--primary); cursor: pointer;
  font-size: 0.73rem; text-decoration: underline; padding: 0;
}
.num { text-align: right; }

.usos ul { margin: 6px 0; padding-left: 20px; font-size: 0.84rem; display: flex; flex-direction: column; gap: 5px; }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.84rem; }

@media (max-width: 720px) {
  .grid, .grid-4 { grid-template-columns: 1fr; }
  .stats { gap: 6px; }
  .stat { min-width: calc(50% - 6px); }
  .count { margin-left: 0; width: 100%; }
  /* Árbol en móvil: sangría más fina, columnas derivadas ocultas
     (Nivel/Orden ya se leen en el código) y targets táctiles. */
  .pc-table { --sangria: 10px; }
  .pc-table .col-nivel, .pc-table .col-orden { display: none; }
  .tree-toggle { min-width: 32px; min-height: 32px; }
  .tree-leaf { min-width: 32px; }
}
</style>
