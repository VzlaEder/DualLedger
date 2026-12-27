<template>
  <div class="modulo-view">
    <div class="section-header">
      <div>
        <h2>&#128273; Roles</h2>
        <p class="section-sub">
          Matriz de permisos m&oacute;dulo &times; acci&oacute;n aplicada a men&uacute;, rutas y botones
        </p>
      </div>
      <div class="header-actions">
        <span class="header-note">PostgreSQL &middot; tabla roles</span>
        <button class="btn btn-primary" @click="abrirAlta">&#10010; Nuevo rol</button>
      </div>
    </div>

    <section class="card">
      <p v-if="cargando" class="estado">Cargando roles…</p>
      <p v-else-if="errorCarga" class="estado estado-error">
        {{ errorCarga }}
        <button class="btn btn-small" @click="cargar">Reintentar</button>
      </p>

      <div v-else class="roles-grid">
        <article
          v-for="r in roles"
          :key="r.nombre"
          class="rol-card"
          :class="{ 'rol-admin': esAdmin(r) }"
        >
          <header class="rol-head">
            <div class="rol-titulo">
              <span class="badge" :class="esAdmin(r) ? 'badge-admin' : 'badge-consultor'">
                {{ r.nombre }}
              </span>
              <span v-if="r.esSistema" class="badge badge-sistema">Sistema</span>
            </div>
            <div class="rol-acciones">
              <button class="btn btn-small" @click="abrirEdicion(r)">&#9998; Permisos</button>
              <button
                class="btn btn-small btn-peligro"
                :disabled="r.esSistema"
                :title="r.esSistema ? 'Los roles de sistema no se pueden eliminar' : 'Eliminar rol'"
                @click="eliminar(r)"
              >
                &#128465; Eliminar
              </button>
            </div>
          </header>

          <p class="rol-desc">{{ r.descripcion || 'Sin descripción' }}</p>

          <div class="resumen">
            <span class="resumen-cuenta">{{ totalPermisos(r) }} / {{ modulos.length * acciones.length }}</span>
            <div class="mod-list">
              <span v-for="m in modulos" :key="m.id" class="mini-chip" :class="{ 'chip-on': tieneAlgo(r, m.id) }">
                {{ m.nombre }}
              </span>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Modal de alta / edición con la matriz -->
    <div
      v-if="form.abierto"
      class="modal-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="form.esAlta ? 'Nuevo rol' : 'Permisos del rol'"
      @click.self="cerrarForm"
    >
      <div class="modal modal-matriz">
        <div class="modal-head">
          <h3>{{ form.esAlta ? '➕ Nuevo rol' : '✅ Permisos del rol' }}</h3>
          <button class="icon-btn" title="Cerrar" @click="cerrarForm">&#10005;</button>
        </div>

        <div class="modal-body">
          <label class="campo" :class="{ 'campo-off': !form.esAlta }">
            <span>Nombre {{ form.esAlta ? '' : '(no se puede cambiar)' }}</span>
            <input
              v-model.trim="form.nombre"
              type="text"
              autocomplete="off"
              placeholder="Contador, Auditor…"
              :disabled="!form.esAlta"
            />
          </label>

          <label class="campo">
            <span>Descripci&oacute;n</span>
            <input
              v-model.trim="form.descripcion"
              type="text"
              autocomplete="off"
              placeholder="Qué puede hacer este rol"
            />
          </label>

          <div class="matriz-wrap">
            <div class="matriz-leyenda">
              <span>Permisos</span>
              <span class="matriz-cuenta">{{ cuentaMarcados }}/{{ modulos.length * acciones.length }}</span>
            </div>

            <table class="matriz">
              <thead>
                <tr>
                  <th class="matriz-mod">M&oacute;dulo</th>
                  <th v-for="a in acciones" :key="a.id" class="matriz-acc">{{ a.nombre }}</th>
                  <th class="matriz-todo">Todo</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in modulos" :key="m.id">
                  <td class="matriz-mod">
                    <span class="matriz-icono">{{ m.icono }}</span> {{ m.nombre }}
                  </td>
                  <td v-for="a in acciones" :key="a.id" class="matriz-acc">
                    <input
                      type="checkbox"
                      :checked="marcado(m.id, a.id)"
                      :disabled="bloqueado"
                      :aria-label="`${a.nombre} en ${m.nombre}`"
                      @change="alternar(m.id, a.id)"
                    />
                  </td>
                  <td class="matriz-todo">
                    <input
                      type="checkbox"
                      :checked="moduloCompleto(m.id)"
                      :disabled="bloqueado"
                      :aria-label="`Todo el módulo ${m.nombre}`"
                      @change="alternarTodoModulo(m.id)"
                    />
                  </td>
                </tr>
              </tbody>
            </table>

            <p v-if="bloqueado" class="matriz-nota">
              El rol <strong>Administrador</strong> conserva siempre la matriz completa: no se puede
              quitar ning&uacute;n permiso.
            </p>
          </div>

          <p v-if="form.error" class="modal-error" role="alert">{{ form.error }}</p>
        </div>

        <div class="modal-actions">
          <button class="btn" :disabled="form.guardando" @click="cerrarForm">Cancelar</button>
          <button class="btn btn-primary" :disabled="form.guardando" @click="guardarForm">
            {{ form.guardando ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { cargarRoles, rolesState, crearRol, editarRol, eliminarRol } from '../services/rolesApi.js'
import { showToast, showConfirm } from '../utils/dialog.js'
import {
  MODULOS_INFO,
  ACCIONES_INFO,
  normalizarPermisos,
  validarNombreRol,
  validarPermisos
} from '../utils/permisos.js'

const ROL_ADMIN = 'Administrador'

const formVacio = () => ({
  abierto: false,
  esAlta: false,
  nombre: '',
  descripcion: '',
  matriz: {},
  error: '',
  guardando: false
})

export default {
  name: 'ConfigRolesView',
  data() {
    return {
      cargando: true,
      errorCarga: '',
      form: formVacio()
    }
  },
  computed: {
    modulos() {
      return MODULOS_INFO
    },
    acciones() {
      return ACCIONES_INFO
    },
    roles() {
      return rolesState.roles
    },
    // El Administrador tiene la matriz bloqueada (siempre completa).
    bloqueado() {
      return !this.form.esAlta && this.form.nombre === ROL_ADMIN
    },
    cuentaMarcados() {
      const m = normalizarPermisos(this.form.matriz)
      return Object.values(m).reduce((n, lista) => n + lista.length, 0)
    }
  },
  mounted() {
    this.cargar()
  },
  methods: {
    esAdmin(r) {
      return r.nombre === ROL_ADMIN
    },
    async cargar() {
      this.cargando = true
      this.errorCarga = ''
      try {
        await cargarRoles()
        if (rolesState.error) this.errorCarga = `No se pudieron cargar los roles: ${rolesState.error}`
      } catch (e) {
        this.errorCarga = `No se pudieron cargar los roles: ${(e && e.message) || 'error de red'}`
      } finally {
        this.cargando = false
      }
    },
    // === Resumen de la tarjeta ===
    tieneAlgo(r, modulo) {
      const lista = (r.permisos || {})[modulo]
      return Array.isArray(lista) && lista.length > 0
    },
    totalPermisos(r) {
      const m = normalizarPermisos(r.permisos)
      return Object.values(m).reduce((n, lista) => n + lista.length, 0)
    },
    // === Matriz del formulario ===
    marcado(modulo, accion) {
      const lista = (this.form.matriz || {})[modulo]
      return Array.isArray(lista) && lista.includes(accion)
    },
    moduloCompleto(modulo) {
      return this.acciones.every((a) => this.marcado(modulo, a.id))
    },
    alternar(modulo, accion) {
      const actual = Array.isArray(this.form.matriz[modulo]) ? [...this.form.matriz[modulo]] : []
      const i = actual.indexOf(accion)
      if (i >= 0) actual.splice(i, 1)
      else actual.push(accion)
      this.form.matriz = { ...this.form.matriz, [modulo]: actual }
    },
    alternarTodoModulo(modulo) {
      const completo = this.moduloCompleto(modulo)
      this.form.matriz = {
        ...this.form.matriz,
        [modulo]: completo ? [] : this.acciones.map((a) => a.id)
      }
    },
    // === Alta / edición ===
    abrirAlta() {
      this.form = { ...formVacio(), abierto: true, esAlta: true, matriz: {} }
      this.enfocar()
    },
    abrirEdicion(r) {
      this.form = {
        ...formVacio(),
        abierto: true,
        esAlta: false,
        nombre: r.nombre,
        descripcion: r.descripcion || '',
        matriz: normalizarPermisos(r.permisos)
      }
      this.enfocar()
    },
    enfocar() {
      this.$nextTick(() => {
        const campo = this.$el && this.$el.querySelector('.modal input:not([disabled])')
        if (campo) campo.focus()
      })
    },
    cerrarForm() {
      if (this.form.guardando) return
      this.form = formVacio()
    },
    async guardarForm() {
      const f = this.form
      const matriz = normalizarPermisos(f.matriz)
      const error = f.esAlta
        ? validarNombreRol(f.nombre) || validarPermisos(matriz)
        : validarPermisos(matriz)
      if (error) {
        f.error = error
        return
      }
      f.guardando = true
      f.error = ''
      try {
        if (f.esAlta) {
          await crearRol({ nombre: f.nombre, descripcion: f.descripcion, permisos: matriz })
          showToast(`Rol "${f.nombre}" creado`, { type: 'success' })
        } else {
          await editarRol(f.nombre, { descripcion: f.descripcion, permisos: matriz })
          showToast(`Permisos de "${f.nombre}" actualizados`, { type: 'success' })
        }
        this.form = formVacio()
        await this.cargar()
      } catch (e) {
        f.error = (e && e.message) || 'No se pudo guardar el rol'
      } finally {
        this.form.guardando = false
      }
    },
    // === Eliminar ===
    async eliminar(r) {
      if (r.esSistema) return
      const ok = await showConfirm(
        `¿Eliminar el rol "${r.nombre}"? Solo es posible si ningún usuario lo está usando.`,
        { title: 'Eliminar rol', confirmText: 'Eliminar', danger: true }
      )
      if (!ok) return
      try {
        await eliminarRol(r.nombre)
        showToast(`Rol "${r.nombre}" eliminado`, { type: 'success' })
        await this.cargar()
      } catch (e) {
        showToast((e && e.message) || 'No se pudo eliminar el rol', { type: 'error' })
      }
    }
  }
}
</script>

<style scoped>
.modulo-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.section-header h2 {
  margin: 0 0 4px;
  font-size: 1.3rem;
}

.section-sub {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.85rem;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.header-note {
  font-size: 0.72rem;
  color: var(--text-secondary);
  background: rgba(var(--accent-rgb), 0.1);
  border: 1px dashed rgba(var(--accent-rgb), 0.4);
  border-radius: 999px;
  padding: 4px 12px;
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 16px;
}

.estado {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  gap: 10px;
}

.estado-error {
  color: var(--error);
}

/* === Tarjetas de rol === */
.roles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}

.rol-card {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px;
  background: var(--background);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rol-admin {
  border-color: rgba(var(--primary-rgb), 0.45);
  background: rgba(var(--primary-rgb), 0.05);
}

.rol-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.rol-titulo {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}

.rol-acciones {
  display: flex;
  gap: 6px;
}

.rol-desc {
  margin: 0;
  font-size: 0.83rem;
  color: var(--text-secondary);
}

.resumen {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.resumen-cuenta {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--primary);
}

.badge {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

.badge-admin {
  background: rgba(var(--primary-rgb), 0.12);
  color: var(--primary);
}

.badge-consultor {
  background: rgba(var(--accent-rgb), 0.15);
  color: var(--accent);
}

.badge-sistema {
  background: rgba(var(--text-secondary), 0.15);
  color: var(--text-secondary);
  font-size: 0.66rem;
}

.mod-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mini-chip {
  font-size: 0.7rem;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-secondary);
}

.chip-on {
  background: rgba(var(--success-rgb), 0.12);
  border-color: rgba(var(--success-rgb), 0.4);
  color: var(--success);
}

/* === Botones === */
.btn {
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 7px;
  padding: 7px 14px;
  font-size: 0.85rem;
  color: var(--text);
  cursor: pointer;
  transition: all 0.15s;
}

.btn:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-primary:hover:not(:disabled) { background: var(--primary-dark); color: #fff; }
.btn-small { padding: 4px 9px; font-size: 0.76rem; white-space: nowrap; }
.btn-peligro:hover:not(:disabled) { border-color: var(--error); color: var(--error); }

.icon-btn {
  background: transparent;
  border: none;
  font-size: 1rem;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 6px;
}

.icon-btn:hover { background: rgba(var(--error-rgb), 0.1); color: var(--error); }

/* === Modal + matriz === */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 16px;
}

.modal {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  width: min(440px, 100%);
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  padding: 18px;
}

.modal-matriz {
  width: min(680px, 100%);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.modal-head h3 {
  margin: 0;
  font-size: 1.02rem;
}

.modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.campo input {
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 0.9rem;
  background: var(--background);
  color: var(--text);
}

.campo input:focus {
  outline: none;
  border-color: var(--primary);
}

.campo input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.campo-off span {
  opacity: 0.7;
}

.matriz-wrap {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  overflow-x: auto;
}

.matriz-leyenda {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.74rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.matriz-cuenta {
  font-weight: 700;
  color: var(--primary);
}

.matriz {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.84rem;
}

.matriz th {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: var(--text-secondary);
  border-bottom: 2px solid var(--border);
  padding: 6px 8px;
  text-align: center;
}

.matriz th.matriz-mod {
  text-align: left;
}

.matriz td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--divider-weak);
  text-align: center;
}

.matriz tbody tr:last-child td {
  border-bottom: none;
}

.matriz tbody tr:hover td {
  background: rgba(var(--primary-rgb), 0.03);
}

.matriz td.matriz-mod {
  text-align: left;
  white-space: nowrap;
}

.matriz-icono {
  margin-right: 4px;
}

.matriz input[type='checkbox'] {
  width: 16px;
  height: 16px;
  accent-color: var(--primary);
  cursor: pointer;
}

.matriz input[type='checkbox']:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.matriz-nota {
  margin: 10px 0 0;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.modal-error {
  margin: 0;
  font-size: 0.82rem;
  color: var(--error);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

@media (max-width: 600px) {
  .roles-grid {
    grid-template-columns: 1fr;
  }
}
</style>
