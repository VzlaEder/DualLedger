<template>
  <div class="art-view">
    <ReportHeader
      title="Artículos"
      icon="&#128230;"
      badge="Catálogo · artículos"
      accent="#4f46e5"
    >
      <template #actions>
        <button class="btn" :disabled="cargando" @click="cargar">Recargar</button>
        <button class="btn" :disabled="cargando || importando" @click="importarCuentas">
          {{ importando ? 'Importando…' : 'Importar cuentas' }}
        </button>
        <button class="btn btn-primary" @click="nuevo">+ Nuevo</button>
      </template>
    </ReportHeader>

    <!-- ===== Listado (captura "Artículos") ===== -->
    <div v-if="!editando" class="card">
      <div class="filtros">
        <div class="filtro">
          <label>Artículo</label>
          <input v-model="filtros.articulo" class="input" type="search" placeholder="Todos" />
        </div>
        <div class="filtro">
          <label>Grupo Artículos</label>
          <select v-model="filtros.grupoArticulos" class="input">
            <option value="">Todos</option>
            <option v-for="o in opciones.grupoArticulos" :key="o" :value="o">{{ o }}</option>
          </select>
        </div>
        <div class="filtro">
          <label>Presen/Modelo</label>
          <select v-model="filtros.presentacionModelo" class="input">
            <option value="">Todos</option>
            <option v-for="o in opciones.presentacionModelo" :key="o" :value="o">{{ o }}</option>
          </select>
        </div>
        <div class="filtro">
          <label>Alm. inicial</label>
          <select v-model="filtros.almacenInicial" class="input">
            <option value="">Todos</option>
            <option v-for="o in opciones.almacenInicial" :key="o" :value="o">{{ o }}</option>
          </select>
        </div>
        <div class="filtro">
          <label>Medida</label>
          <select v-model="filtros.medida" class="input">
            <option value="">Todos</option>
            <option v-for="o in opciones.medida" :key="o" :value="o">{{ o }}</option>
          </select>
        </div>
        <div class="filtro filtro-buscar">
          <label>Buscar</label>
          <input v-model="filtros.busqueda" class="input" type="search" placeholder="Código, nombre, marca…" />
        </div>
      </div>

      <div class="toolbar">
        <span class="count">{{ filtrados.length }} de {{ articulos.length }}</span>
      </div>

      <div v-if="filtros.prefijo" class="rama-barra">
        <button type="button" class="rama-seg" @click="filtros.prefijo = ''">Plan completo</button>
        <template v-for="(seg, i) in segmentosRama" :key="seg.codigo">
          <span class="rama-sep">›</span>
          <button
            type="button"
            class="rama-seg"
            :class="{ actual: i === segmentosRama.length - 1 }"
            @click="filtros.prefijo = seg.codigo"
          >
            {{ seg.codigo }}<span v-if="seg.nombre" class="rama-nombre"> {{ seg.nombre }}</span>
          </button>
        </template>
        <button type="button" class="rama-ver-todo" @click="filtros.prefijo = ''">Ver todo</button>
      </div>

      <div v-if="filtrados.length" class="table-scroll">
        <table class="art-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nombre</th>
              <th>Tipo</th>
              <th>Marca</th>
              <th class="num">Precio</th>
              <th class="num">Existencia</th>
              <th>C.C Compra</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in filasPagina" :key="a.uid">
              <td class="mono">
                <button class="codigo-btn" :title="'Ver la rama de ' + a.codigo" @click="filtrarPorCodigo(a.codigo)">{{ a.codigo }}</button>
              </td>
              <td class="fuerte">{{ a.nombre }}</td>
              <td>{{ a.tipo }}</td>
              <td>{{ a.marca || '—' }}</td>
              <td class="num">{{ dinero(a.precioVenta) }}</td>
              <td class="num">{{ dinero(a.existencia) }}</td>
              <td class="mono">{{ a.centroCostoCompra || '—' }}</td>
              <td class="row-actions">
                <button class="btn" @click="editar(a)">Editar</button>
                <button v-if="canDelete" class="btn btn-danger" @click="eliminar(a)">Eliminar</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="empty-state">
        <p v-if="cargando">Cargando artículos…</p>
        <p v-else-if="articulos.length">No hay artículos que coincidan con los filtros.</p>
        <p v-else>
          No hay artículos registrados. Pulsa «+ Nuevo» para abrir la ficha o
          «Importar cuentas» para traer las cuentas de servicio del plan de cuentas
          (Contabilidad → Plan de Cuentas).
        </p>
      </div>

      <!-- Paginación: la tabla pinta solo la página actual (sin scroll eterno) -->
      <div v-if="filtrados.length" class="paginacion">
        <span class="pag-info">
          Mostrando {{ rangoFilas.desde }}–{{ rangoFilas.hasta }} de {{ rangoFilas.total }}
        </span>

        <div class="pag-botones" role="navigation" aria-label="Páginas">
          <button
            type="button"
            class="pag-btn"
            :disabled="paginaActual <= 1"
            aria-label="Página anterior"
            @click="pagina = paginaActual - 1"
          >
            ‹
          </button>
          <template v-for="(n, i) in paginasVisibles" :key="`pag-${i}`">
            <span v-if="n === '…'" class="pag-puntos" aria-hidden="true">…</span>
            <button
              v-else
              type="button"
              class="pag-btn"
              :class="{ activo: n === paginaActual }"
              :aria-current="n === paginaActual ? 'page' : null"
              @click="pagina = n"
            >
              {{ n }}
            </button>
          </template>
          <button
            type="button"
            class="pag-btn"
            :disabled="paginaActual >= totalPaginas"
            aria-label="Página siguiente"
            @click="pagina = paginaActual + 1"
          >
            ›
          </button>
        </div>

        <label class="pag-por">
          Por página
          <select v-model.number="porPagina" class="input pag-select">
            <option v-for="n in opcionesPagina" :key="n" :value="n">{{ n }}</option>
          </select>
        </label>
      </div>
    </div>

    <!-- ===== Ficha: Agregar o modificar cuenta (manual 1.1.1) ===== -->
    <div v-else class="card ficha">
      <div class="ficha-head">
        <div>
          <h3>{{ esNuevo ? 'Nuevo artículo' : 'Modificar artículo' }}</h3>
          <p class="muted">
            {{ esNuevo ? 'Ficha nueva' : `Código ${editando.codigo}` }} ·
            los campos con * son obligatorios
          </p>
        </div>
        <div class="ficha-actions">
          <button class="btn" :disabled="guardando" @click="nuevo">Incluir</button>
          <button class="btn btn-primary" :disabled="guardando" @click="guardar">
            {{ guardando ? 'Guardando…' : 'Guardar' }}
          </button>
          <button class="btn" :disabled="guardando" @click="buscar">Buscar</button>
          <button v-if="!esNuevo && canDelete" class="btn btn-danger" :disabled="guardando" @click="eliminar(editando)">
            Eliminar
          </button>
          <button class="btn" :disabled="guardando" @click="cancelar">Cancelar</button>
          <button class="btn" :disabled="guardando" @click="salir">Salir</button>
        </div>
      </div>

      <div class="tabs">
        <button
          v-for="t in pestañas"
          :key="t.id"
          type="button"
          class="tab"
          :class="{ active: tab === t.id }"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- Pestaña Producto -->
      <div v-if="tab === 'producto'" class="tab-body">
        <p v-if="herencia" class="hint herencia">
          ⚙ Configuración {{ herencia.heredado ? 'heredada de' : 'definida en' }}
          <span class="mono">{{ herencia.origen }}</span>
          <template v-if="herencia.nombre"> {{ herencia.nombre }}</template>
          <template v-if="etiquetasConfig.length"> · aplicada a {{ etiquetasConfig.join(', ') }}</template>
        </p>
        <div class="grid">
          <div class="field">
            <label>Código *</label>
            <input v-model="editando.codigo" class="input mono" placeholder="Ej. 1.1.1.01.004" />
          </div>

          <div class="field">
            <label>Artículo *</label>
            <input v-model="editando.nombre" class="input" placeholder="Nombre del artículo" />
          </div>

          <div class="field field-wide">
            <label>Descripción</label>
            <input v-model="editando.descripcion" class="input" placeholder="Descripción amplia" />
          </div>

          <div class="field">
            <label>Tipo</label>
            <select v-model="editando.tipo" class="input">
              <option v-for="t in tipos" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>

          <div class="field">
            <label>IVA</label>
            <select v-model="editando.iva" class="input">
              <option v-for="o in opcionesIva" :key="o" :value="o">{{ o }}</option>
            </select>
          </div>

          <div class="field field-wide">
            <label class="check-line">
              <input v-model="editando.paraVenta" type="checkbox" />
              Para la Venta
            </label>
          </div>

          <div class="field">
            <label>Grupo Artículos</label>
            <input v-model="editando.grupoArticulos" class="input" list="lista-grupos" />
            <datalist id="lista-grupos">
              <option v-for="o in opciones.grupoArticulos" :key="o" :value="o"></option>
            </datalist>
          </div>

          <div class="field">
            <label>Presen/Modelo</label>
            <input v-model="editando.presentacionModelo" class="input" list="lista-presentaciones" />
            <datalist id="lista-presentaciones">
              <option v-for="o in opciones.presentacionModelo" :key="o" :value="o"></option>
            </datalist>
          </div>

          <div class="field">
            <label>Alm. inicial</label>
            <input v-model="editando.almacenInicial" class="input" list="lista-almacenes" />
            <datalist id="lista-almacenes">
              <option v-for="o in opciones.almacenInicial" :key="o" :value="o"></option>
            </datalist>
          </div>

          <div class="field">
            <label>Medida</label>
            <div class="con-row">
              <input v-model="editando.medida" class="input" list="lista-medidas" />
              <button class="btn" type="button" @click="mostrarConversion = !mostrarConversion">Conversión</button>
            </div>
            <datalist id="lista-medidas">
              <option v-for="o in opciones.medida" :key="o" :value="o"></option>
            </datalist>
          </div>

          <div v-if="mostrarConversion" class="field field-wide conversion">
            <label>Factor de conversión</label>
            <input v-model.number="editando.factorConversion" class="input" type="number" min="0" step="0.0001" />
          </div>

          <div class="field">
            <label>Marca</label>
            <input v-model="editando.marca" class="input" />
          </div>

          <div class="field">
            <label>Precio Venta</label>
            <input v-model.number="editando.precioVenta" class="input" type="number" min="0" step="0.01" />
          </div>

          <div class="field">
            <label>Stock Máximo</label>
            <input v-model.number="editando.stockMaximo" class="input" type="number" min="0" step="0.01" />
          </div>

          <div class="field">
            <label>Stock Mínimo</label>
            <input v-model.number="editando.stockMinimo" class="input" type="number" min="0" step="0.01" />
          </div>

          <div class="field">
            <label>Existencia</label>
            <input v-model.number="editando.existencia" class="input" type="number" min="0" step="0.01" />
          </div>

          <div class="field field-wide">
            <label>C.C Venta</label>
            <AccountSelector v-model="editando.centroCostoVenta" :cuentas="cuentas" placeholder="Seleccione…" />
          </div>

          <div class="field field-wide">
            <label>C.C Compra</label>
            <div class="con-row">
              <AccountSelector v-model="editando.centroCostoCompra" :cuentas="cuentas" placeholder="Seleccione…" />
              <button class="btn" type="button" @click="abrirCuentas">Importar</button>
            </div>
            <small class="hint">Cuenta contable que se imputará al registrar la factura de compra.</small>
          </div>
        </div>
      </div>

      <!-- Resto de pestañas del manual: se muestran, sin campos inventados -->
      <div v-else class="tab-body tab-pendiente">
        <p>
          La pestaña «{{ pestañaActualLabel }}» aparece en la ficha del manual
          (1.1.1 Agregar o modificar cuenta). Su contenido se definirá con el contador;
          los datos de «Producto» ya se guardan.
        </p>
      </div>
    </div>

    <!-- Modal del botón Importar (C.C Compra) -->
    <div v-if="modalCuentas" class="modal-backdrop">
      <div class="modal">
        <h3>Seleccionar cuenta contable</h3>
        <input v-model="busquedaCuentas" class="input" type="search" placeholder="Buscar cuenta…" />
        <div class="modal-list">
          <button
            v-for="c in cuentasFiltradas"
            :key="c.codigo"
            type="button"
            class="modal-item"
            @click="elegirCuenta(c)"
          >
            <span class="mono">{{ c.codigo }}</span>
            <span>{{ c.nombre }}</span>
          </button>
          <p v-if="!cuentasFiltradas.length" class="muted">No hay cuentas que coincidan.</p>
        </div>
        <button class="btn" @click="modalCuentas = false">Cerrar</button>
      </div>
    </div>
  </div>
</template>

<script>
import AccountSelector from './AccountSelector.vue'
import ReportHeader from './ReportHeader.vue'
import { postJson, getJson } from '../utils/api.js'
import { showAlert, showConfirm, showToast } from '../utils/dialog.js'
import { canModulo } from '../utils/auth.js'
import { cargarListaDesdeApi, filtrarPorEmpresa } from '../services/aislamientoServidor.js'
import { agregarPendiente, getCuentas, saveCuentas } from '../stores/maestrosDb.js'
import { empresaActiva } from '../utils/empresa.js'
import { borrarArticulo, getArticulos, saveArticulos } from '../stores/articulosDb.js'
import { generarUid } from '../stores/comprasDb.js'
import {
  PESTANAS_ARTICULO,
  TIPOS_ARTICULO,
  aplicarConfigAlArticulo,
  articuloVacio,
  articulosDesdeCuentas,
  configDesdePlan,
  filtrarArticulos,
  normalizarArticulo,
  valoresUnicos,
  validarArticulo
} from '../services/articulos.js'
import { cargarAlicuotas, opcionesIvaTexto } from '../services/alicuotasIva.js'
import {
  OPCIONES_PAGINA,
  filasDePagina,
  paginaSegura,
  rangoMostrado,
  rangoPaginas,
  totalPaginas as calcularTotalPaginas
} from '../services/paginacion.js'

function hoyIso() {
  return new Date().toISOString().slice(0, 10)
}

export default {
  name: 'ArticulosView',
  components: { AccountSelector, ReportHeader },
  data() {
    return {
      articulos: [],
      cuentas: [],
      alicuotasMaestro: [],
      cargando: false,
      guardando: false,
      importando: false,
      filtros: { articulo: '', grupoArticulos: '', presentacionModelo: '', almacenInicial: '', medida: '', busqueda: '', prefijo: '' },
      // Paginación del listado: solo se pinta la página actual.
      pagina: 1,
      porPagina: 25,
      editando: null,
      esNuevo: false,
      herencia: null,
      tab: 'producto',
      mostrarConversion: false,
      modalCuentas: false,
      busquedaCuentas: ''
    }
  },
  computed: {
    canDelete() {
      return canModulo('compras', 'eliminar')
    },
    pestañas() {
      return PESTANAS_ARTICULO
    },
    tipos() {
      return TIPOS_ARTICULO
    },
    opcionesIva() {
      // Vigencia fechativa (H-1): solo las alícuotas activas y
      // vigentes hoy; el catálogo completo vive en `OPCIONES_IVA`
      // (que sí acepta guardar un '31%' histórico).
      return opcionesIvaTexto(this.alicuotasMaestro, hoyIso())
    },
    pestañaActualLabel() {
      const p = PESTANAS_ARTICULO.find((x) => x.id === this.tab)
      return p ? p.label : ''
    },
    filtrados() {
      return filtrarArticulos(this.articulos, this.filtros)
    },
    // --- Paginación del listado (servicio puro: services/paginacion.js) ---
    totalPaginas() {
      return calcularTotalPaginas(this.filtrados.length, this.porPagina)
    },
    // Recorta la página pedida al rango válido (tras borrar o filtrar
    // puede dejar de existir y no debe romper la tabla).
    paginaActual() {
      return paginaSegura(this.pagina, this.totalPaginas)
    },
    filasPagina() {
      return filasDePagina(this.filtrados, this.paginaActual, this.porPagina)
    },
    paginasVisibles() {
      return rangoPaginas(this.paginaActual, this.totalPaginas)
    },
    rangoFilas() {
      return rangoMostrado(this.filtrados.length, this.paginaActual, this.porPagina)
    },
    opcionesPagina() {
      return OPCIONES_PAGINA
    },
    // Migas de pan de la rama abierta: 1.1.1 -> [1, 1.1, 1.1.1] con su nombre.
    segmentosRama() {
      const partes = String(this.filtros.prefijo || '').split('.').filter(Boolean)
      const segmentos = []
      let acumulado = ''
      for (const parte of partes) {
        acumulado = acumulado ? `${acumulado}.${parte}` : parte
        const cuenta = this.articulos.find((a) => a.codigo === acumulado)
        segmentos.push({ codigo: acumulado, nombre: cuenta ? cuenta.nombre : '' })
      }
      return segmentos
    },
    opciones() {
      return {
        grupoArticulos: valoresUnicos(this.articulos, 'grupoArticulos'),
        presentacionModelo: valoresUnicos(this.articulos, 'presentacionModelo'),
        almacenInicial: valoresUnicos(this.articulos, 'almacenInicial'),
        medida: valoresUnicos(this.articulos, 'medida')
      }
    },
    // Nombres legibles de los campos que la config de la cuenta
    // acaba de rellenar en la ficha.
    etiquetasConfig() {
      const etiquetas = {
        tipo: 'Tipo',
        iva: 'IVA',
        paraVenta: 'Para la Venta',
        grupoArticulos: 'Grupo Artículos',
        centroCostoCompra: 'C.C Compra',
        centroCostoVenta: 'C.C Venta'
      }
      if (!this.herencia) return []
      return (this.herencia.tocados || []).map((k) => etiquetas[k] || k)
    },
    cuentasFiltradas() {
      const f = String(this.busquedaCuentas || '').trim().toLowerCase()
      return this.cuentas
        .filter((c) => !f || (c.codigo || '').toLowerCase().includes(f) || (c.nombre || '').toLowerCase().includes(f))
        .slice(0, 200)
    }
  },
  watch: {
    // Cualquier cambio de filtro reordena la tabla: se vuelve a la
    // primera página para no dejar al usuario en una página que ya
    // no contiene lo que busca.
    filtros: {
      deep: true,
      handler() {
        this.pagina = 1
      }
    },
    porPagina() {
      this.pagina = 1
    },
    // Elegir C.C Compra / C.C Venta hace que la ficha herede la
    // configuración de esa cuenta (DEC-2). Solo se rellenan
    // campos en fichas NUEVAS: al editar no se pisan los datos
    // que ya tenía el artículo.
    'editando.centroCostoCompra'(codigo) {
      this.herendarConfig(codigo)
    },
    'editando.centroCostoVenta'(codigo) {
      this.herendarConfig(codigo)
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
    async cargar() {
      this.cargando = true
      try {
        const [locales, cuentasLocales, alicuotas] = await Promise.all([
          getArticulos().catch(() => []),
          getCuentas().catch(() => []),
          cargarAlicuotas().catch(() => [])
        ])
        // Plan de cuentas: si no está en local (navegador nuevo) se baja
        // de la API de la empresa y se guarda; sin él no se pueden crear
        // artículos ni importar cuentas.
        this.cuentas = (cuentasLocales && cuentasLocales.length)
          ? cuentasLocales
          : await this.descargarCuentasDelServidor()
        this.alicuotasMaestro = alicuotas || []
        if (locales && locales.length) {
          this.articulos = locales
        } else {
          // Base vacía: relleno desde la API con aislamiento por
          // empresa (nunca hereda registros de otra empresa).
          this.articulos = await cargarListaDesdeApi({
            path: '/articulos',
            clave: 'articulos',
            guardar: saveArticulos,
            aviso: () =>
              showToast('No se pudo guardar la copia local de artículos.', { type: 'warning' })
          })
        }
      } finally {
        this.cargando = false
      }
    },
    // Baja el plan de cuentas de la empresa activa desde la API y lo
    // deja en IndexedDB. Sin conexión devuelve [] (se avisa al importar).
    async descargarCuentasDelServidor() {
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

    nuevo() {
      this.editando = { ...articuloVacio(), uid: generarUid('art') }
      this.esNuevo = true
      this.herencia = null
      this.tab = 'producto'
      this.mostrarConversion = false
    },

    // Clic en un código del listado: filtra esa rama del plan (la cuenta
    // y todas sus descendientes: 1 -> 1.1, 1.1.1, ..., 1.2). Para volver
    // se usa la barra de ruta (Plan completo / nivel superior / Ver todo).
    filtrarPorCodigo(codigo) {
      const c = String(codigo || '')
      if (c) this.filtros.prefijo = c
    },
    editar(a) {
      this.editando = { ...articuloVacio(), ...a }
      this.esNuevo = false
      this.herencia = null
      this.tab = 'producto'
      this.mostrarConversion = false
    },
    buscar() {
      this.editando = null
      this.esNuevo = false
      this.herencia = null
    },
    cancelar() {
      this.editando = null
      this.esNuevo = false
      this.herencia = null
    },
    salir() {
      this.cancelar()
    },
    abrirCuentas() {
      this.busquedaCuentas = ''
      this.modalCuentas = true
    },
    elegirCuenta(c) {
      this.editando.centroCostoCompra = c.codigo
      this.modalCuentas = false
      showToast(`C.C Compra: ${c.codigo} — ${c.nombre}`)
    },
    // DEC-2: la cuenta elegida aporta los defaults del artículo
    // (búsqueda hacia arriba por la cadena de padres).
    herendarConfig(codigo) {
      if (!this.editando) return
      const herencia = configDesdePlan(codigo, this.cuentas)
      if (!herencia) {
        this.herencia = null
        return
      }

      let tocados = []
      if (this.esNuevo) {
        // No se heredan los campos de cuenta (`centroCosto*`):
        // rellenarlos desde aquí dispararía otro watcher y la
        // herencia se encadenaría sin control.
        const config = { ...herencia.config }
        delete config.centroCostoCompra
        delete config.centroCostoVenta
        tocados = aplicarConfigAlArticulo(this.editando, config)
        // Re-normaliza: una config con un IVA fuera de catálogo
        // no debe colar en el artículo.
        if (tocados.length) this.editando = normalizarArticulo(this.editando)
      }

      this.herencia = { ...herencia, tocados }
    },
    async importarCuentas() {
      if (!this.cuentas.length) {
        await showAlert(
          'Primero carga el plan de cuentas en Contabilidad → Plan de Cuentas.',
          { type: 'warning', title: 'Sin plan de cuentas' }
        )
        return
      }
      const nuevos = articulosDesdeCuentas(this.cuentas, this.articulos)
      if (!nuevos.length) {
        showToast('Todas las cuentas ya están como artículos.', { type: 'warning' })
        return
      }
      const ok = await showConfirm(
        `Se importarán ${nuevos.length} cuentas como artículos de tipo Servicio. ¿Continuar?`,
        { title: 'Importar cuentas', confirmText: 'Importar' }
      )
      if (!ok) return

      this.importando = true
      try {
        const lista = [...this.articulos, ...nuevos]
        await saveArticulos(lista)
        this.articulos = lista
        showToast(`${nuevos.length} cuentas importadas como artículos.`)
        await this.sincronizar(lista)
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudieron importar las cuentas', {
          type: 'error',
          title: 'Artículos'
        })
      } finally {
        this.importando = false
      }
    },
    async guardar() {
      const mensaje = validarArticulo(this.editando, {
        existentes: this.articulos,
        esNuevo: this.esNuevo
      })
      if (mensaje) {
        await showAlert(mensaje, { type: 'warning', title: 'Revisa el artículo' })
        return
      }

      const record = normalizarArticulo(this.editando)
      if (!record.uid) record.uid = generarUid('art')
      const lista = [...this.articulos]
      const idx = lista.findIndex((a) => a.uid === record.uid)
      if (idx >= 0) lista[idx] = record
      else lista.push(record)

      this.guardando = true
      try {
        await saveArticulos(lista)
        this.articulos = lista
        showToast(`Artículo guardado: ${record.codigo}`)
        await this.sincronizar(lista)
        this.editando = null
        this.esNuevo = false
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo guardar el artículo', {
          type: 'error',
          title: 'Artículos'
        })
      } finally {
        this.guardando = false
      }
    },
    async sincronizar(lista) {
      try {
        const res = await postJson('/articulos/sync', { articulos: lista })
        showToast(`Sincronizado (${res.inserted || 0} nuevos, ${res.updated || 0} actualizados).`)
      } catch {
        await agregarPendiente('articulos', { articulos: lista }, { motivo: 'sync_articulos' })
        showToast('Guardado localmente; sincronización pendiente.', { type: 'warning' })
      }
    },
    async eliminar(a) {
      const ok = await showConfirm(
        `¿Eliminar el artículo ${a.codigo} (${a.nombre})?`,
        { title: 'Eliminar artículo', confirmText: 'Eliminar', danger: true }
      )
      if (!ok) return

      const lista = this.articulos.filter((x) => x.uid !== a.uid)
      try {
        await saveArticulos(lista)
        await borrarArticulo(a.uid)
        this.articulos = lista
        if (this.editando && this.editando.uid === a.uid) this.cancelar()
        showToast(`Artículo eliminado: ${a.codigo}`)
        try {
          await postJson('/articulos/delete', { uid: [a.uid] })
        } catch {
          await agregarPendiente('articulos_delete', { uid: [a.uid] }, { motivo: 'delete_articulo' })
          showToast('Eliminación pendiente de sincronizar.', { type: 'warning' })
        }
      } catch (e) {
        await showAlert((e && e.message) || 'No se pudo eliminar el artículo', {
          type: 'error',
          title: 'Artículos'
        })
      }
    }
  }
}
</script>

<style scoped>
.art-view { display: flex; flex-direction: column; gap: 16px; }
.ficha-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}
.filtros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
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
.toolbar { display: flex; justify-content: flex-end; margin: 12px 0 8px; }
.count { color: var(--text-secondary); font-size: 0.8rem; }

/* Paginación del listado (solo la página actual se pinta en la tabla) */
.paginacion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--divider-weak);
}
.pag-info { color: var(--text-secondary); font-size: 0.8rem; }
.pag-botones { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.pag-btn {
  min-width: 30px;
  padding: 5px 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 8px;
  font-size: 0.8rem;
  cursor: pointer;
  font-family: inherit;
}
.pag-btn:hover:not(:disabled):not(.activo) { border-color: var(--primary); }
.pag-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.pag-btn.activo {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  font-weight: 600;
}
.pag-puntos { color: var(--text-secondary); padding: 0 2px; }
.pag-por {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  color: var(--text-secondary);
}
.pag-select { width: auto; padding: 5px 8px; font-size: 0.8rem; }

/* Código clicable: filtra la rama del plan (1 -> 1.1 ... 1.2). */
.codigo-btn {
  background: none;
  border: none;
  padding: 0;
  font: inherit;
  color: var(--primary);
  cursor: pointer;
  text-decoration: underline dotted;
}
.codigo-btn:hover { text-decoration: underline solid; }
.rama-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 8px;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 0.78rem;
  background: rgba(26, 86, 219, 0.12);
  color: var(--text);
}
.rama-chip button {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-secondary);
  font-weight: 700;
}

/* Ruta de la rama abierta (migas de pan) */
.rama-barra {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin: 6px 12px 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(26, 86, 219, 0.08);
  font-size: 0.8rem;
}
.rama-seg {
  background: none;
  border: none;
  padding: 2px 6px;
  border-radius: 6px;
  cursor: pointer;
  color: var(--primary);
  font: inherit;
}
.rama-seg:hover { background: rgba(26, 86, 219, 0.12); }
.rama-seg.actual { color: var(--text); font-weight: 700; }
.rama-nombre { font-weight: 400; opacity: 0.8; }
.rama-sep { color: var(--text-secondary); }
.rama-ver-todo {
  margin-left: auto;
  border: 1px solid var(--primary);
  background: none;
  color: var(--primary);
  border-radius: 8px;
  padding: 3px 10px;
  cursor: pointer;
  font: inherit;
}
.rama-ver-todo:hover { background: var(--primary); color: #fff; }
.table-scroll { overflow-x: auto; }
.art-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
.art-table th, .art-table td {
  text-align: left;
  padding: 9px 10px;
  border-bottom: 1px solid var(--divider-weak);
  white-space: nowrap;
}
.art-table th { color: var(--text-secondary); font-size: 0.76rem; }
.art-table tr:last-child td { border-bottom: 0; }
.art-table .num { text-align: right; }
.mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
.fuerte { font-weight: 600; }
.row-actions { display: flex; gap: 6px; }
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
.btn-danger { color: var(--error); border-color: rgba(var(--error-rgb), 0.4); }
.empty-state { padding: 28px 12px; text-align: center; color: var(--text-secondary); font-size: 0.88rem; }
.ficha-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
.ficha-head h3 { margin: 0 0 4px; font-size: 1.1rem; }
.muted { margin: 0; color: var(--text-secondary); font-size: 0.82rem; }
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 16px; border-bottom: 1px solid var(--divider-weak); }
.tab {
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  padding: 9px 12px;
  font-size: 0.82rem;
  cursor: pointer;
  font-family: inherit;
  border-bottom: 2px solid transparent;
}
.tab.active { color: var(--primary); font-weight: 600; border-bottom-color: var(--primary); }
.tab-body { padding-top: 16px; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field-wide { grid-column: 1 / -1; }
.con-row { display: flex; gap: 8px; align-items: center; }
.con-row .input { flex: 1; }
.hint { color: var(--text-secondary); font-size: 0.73rem; }
.herencia {
  margin: 0 0 10px;
  padding: 6px 10px;
  border-left: 3px solid var(--accent, #0f766e);
  background: color-mix(in srgb, var(--accent, #0f766e) 8%, transparent);
  border-radius: 4px;
}
.check-line { display: flex; align-items: center; gap: 7px; font-size: 0.84rem; }
.tab-pendiente { color: var(--text-secondary); font-size: 0.86rem; }
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}
.modal {
  background: var(--surface);
  border-radius: var(--radius);
  padding: 18px;
  width: min(560px, 92vw);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.modal h3 { margin: 0; font-size: 1rem; }
.modal-list { max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.modal-item {
  display: flex;
  gap: 10px;
  text-align: left;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text);
  padding: 7px 8px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.82rem;
  font-family: inherit;
}
.modal-item:hover { border-color: var(--primary); }
@media (max-width: 860px) {
  .filtros { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ficha-head { flex-direction: column; }
  .ficha-actions { justify-content: flex-start; }
}
@media (max-width: 620px) {
  .filtros, .grid { grid-template-columns: 1fr; }
  .paginacion { justify-content: center; }
}
</style>
