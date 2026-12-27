<template>
  <div class="modulo-view">
    <div class="section-header">
      <div>
        <h2>&#128100; Usuarios</h2>
        <p class="section-sub">
          Cuentas de acceso: alta, edici&oacute;n, baja l&oacute;gica y reset de contrase&ntilde;a
        </p>
      </div>
      <div class="header-actions">
        <span class="header-note">PostgreSQL &middot; hash pgcrypto</span>
        <button class="btn btn-primary" @click="abrirAlta">&#10010; Nuevo usuario</button>
      </div>
    </div>

    <!-- Filtros -->
    <section class="card filtros">
      <input
        v-model.trim="filtro.texto"
        class="filtro-texto"
        type="search"
        placeholder="Buscar por usuario, nombre o correo…"
        aria-label="Buscar usuarios"
      />
      <select v-model="filtro.estado" class="filtro-estado" aria-label="Filtrar por estado">
        <option value="todos">Todos los estados</option>
        <option value="activos">Solo activos</option>
        <option value="inactivos">Solo inactivos</option>
      </select>
      <span class="conteo">{{ filtrados.length }} de {{ users.length }}</span>
    </section>

    <section class="card">
      <p v-if="cargando" class="estado">Cargando usuarios…</p>
      <p v-else-if="errorCarga" class="estado estado-error">
        {{ errorCarga }}
        <button class="btn btn-small" @click="cargar">Reintentar</button>
      </p>

      <div v-else class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Nombre completo</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in filtrados" :key="u.username" :class="{ 'fila-inactiva': !u.activo }">
              <td class="cell-strong">
                <span class="user-avatar" v-html="u.username.charAt(0).toUpperCase()"></span>
                {{ u.username }}
                <span v-if="esYo(u)" class="badge badge-self">t&uacute;</span>
              </td>
              <td>{{ u.nombre || '—' }}</td>
              <td class="cell-muted">{{ u.correo || '—' }}</td>
              <td>
                <span
                  class="badge"
                  :class="u.rol === 'Administrador' ? 'badge-admin' : 'badge-consultor'"
                >
                  {{ u.rol }}
                </span>
              </td>
              <td>
                <span class="badge" :class="u.activo ? 'badge-active' : 'badge-inactive'">
                  {{ u.activo ? 'Activo' : 'Inactivo' }}
                </span>
              </td>
              <td class="acciones">
                <button class="btn btn-small" title="Editar datos" @click="abrirEdicion(u)">
                  &#9998; Editar
                </button>
                <button class="btn btn-small" title="Cambiar contraseña" @click="abrirClave(u)">
                  &#128273; Clave
                </button>
                <button
                  v-if="u.activo"
                  class="btn btn-small btn-peligro"
                  :disabled="esYo(u)"
                  :title="esYo(u) ? 'No puedes darte de baja a ti mismo' : 'Desactivar la cuenta'"
                  @click="baja(u)"
                >
                  Desactivar
                </button>
                <button
                  v-else
                  class="btn btn-small"
                  title="Reactivar la cuenta"
                  @click="reactivar(u)"
                >
                  Reactivar
                </button>
              </td>
            </tr>
            <tr v-if="!filtrados.length">
              <td colspan="6" class="cell-muted vacio">Ningún usuario coincide con el filtro</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Modal de alta / edición de datos -->
    <div
      v-if="form.abierto"
      class="modal-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="form.esAlta ? 'Nuevo usuario' : 'Editar usuario'"
      @click.self="cerrarForm"
    >
      <div class="modal">
        <div class="modal-head">
          <h3>{{ form.esAlta ? '➕ Nuevo usuario' : '✏️ Editar usuario' }}</h3>
          <button class="icon-btn" title="Cerrar" @click="cerrarForm">&#10005;</button>
        </div>

        <div class="modal-body">
          <label class="campo" :class="{ 'campo-off': !form.esAlta }">
            <span>Usuario {{ form.esAlta ? '' : '(no se puede cambiar)' }}</span>
            <input
              v-model.trim="form.username"
              type="text"
              autocomplete="off"
              placeholder="minúsculas, punto, guion o guion bajo"
              :disabled="!form.esAlta"
            />
          </label>

          <label class="campo">
            <span>Nombre completo</span>
            <input v-model.trim="form.nombre" type="text" autocomplete="off" placeholder="Ana Pérez" />
          </label>

          <label class="campo">
            <span>Correo</span>
            <input v-model.trim="form.correo" type="email" autocomplete="off" placeholder="ana@empresa.com" />
          </label>

          <label class="campo">
            <span>Rol</span>
            <select v-model="form.rol">
              <option v-for="r in rolesDisponibles" :key="r.nombre" :value="r.nombre">
                {{ r.nombre }}
              </option>
            </select>
          </label>

          <label class="campo-check" v-if="form.esAlta || !esYo({ username: form.username })">
            <input v-model="form.activo" type="checkbox" />
            <span>Cuenta activa</span>
          </label>

          <template v-if="form.esAlta">
            <label class="campo">
              <span>Contraseña inicial</span>
              <input
                v-model="form.password"
                type="password"
                autocomplete="new-password"
                placeholder="Mínimo 8 caracteres"
                @keyup.enter="guardarForm"
              />
            </label>
            <label class="campo">
              <span>Confirmar contraseña</span>
              <input
                v-model="form.confirmacion"
                type="password"
                autocomplete="new-password"
                placeholder="Repite la contraseña"
                @keyup.enter="guardarForm"
              />
            </label>
          </template>

          <p v-if="form.error" class="modal-error" role="alert">{{ form.error }}</p>
          <p class="modal-nota">
            La contraseña se guarda como hash (nunca en texto plano).
            {{ form.esAlta ? 'Mínimo 8 caracteres.' : 'Déjala en blanco para no cambiarla.' }}
          </p>
        </div>

        <div class="modal-actions">
          <button class="btn" :disabled="form.guardando" @click="cerrarForm">Cancelar</button>
          <button class="btn btn-primary" :disabled="form.guardando" @click="guardarForm">
            {{ form.guardando ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal de cambio de contraseña -->
    <div
      v-if="clave.abierto"
      class="modal-overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="`Cambiar contraseña de ${clave.usuario && clave.usuario.username}`"
      @click.self="cerrarClave"
    >
      <div class="modal">
        <div class="modal-head">
          <h3>&#128273; Cambiar contrase&ntilde;a</h3>
          <button class="icon-btn" title="Cerrar" @click="cerrarClave">&#10005;</button>
        </div>

        <div class="modal-body">
          <p class="modal-usuario">
            Cuenta: <strong>{{ clave.usuario && clave.usuario.username }}</strong>
            <span class="cell-muted"> ({{ clave.usuario && clave.usuario.nombre }})</span>
          </p>

          <label class="campo">
            <span>Nueva contrase&ntilde;a</span>
            <input
              v-model="clave.password"
              type="password"
              autocomplete="new-password"
              placeholder="Mínimo 8 caracteres"
              @keyup.enter="guardarClave"
            />
          </label>

          <label class="campo">
            <span>Confirmar contrase&ntilde;a</span>
            <input
              v-model="clave.confirmacion"
              type="password"
              autocomplete="new-password"
              placeholder="Repite la contraseña"
              @keyup.enter="guardarClave"
            />
          </label>

          <p v-if="clave.error" class="modal-error" role="alert">{{ clave.error }}</p>
          <p class="modal-nota">Se guarda en la BD como hash (nunca en texto plano). Mínimo 8 caracteres.</p>
        </div>

        <div class="modal-actions">
          <button class="btn" :disabled="clave.guardando" @click="cerrarClave">Cancelar</button>
          <button class="btn btn-primary" :disabled="clave.guardando" @click="guardarClave">
            {{ clave.guardando ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import {
  listarUsuarios,
  crearUsuario,
  actualizarUsuario,
  desactivarUsuario,
  cambiarPasswordUsuario
} from '../services/usuariosApi.js'
import { cargarRoles, rolesState } from '../services/rolesApi.js'
import { validarCambioPassword, validarUsuarioForm } from '../utils/usuarios.js'
import { state } from '../utils/auth.js'
import { showToast, showConfirm } from '../utils/dialog.js'

const formVacio = () => ({
  abierto: false,
  esAlta: false,
  username: '',
  nombre: '',
  correo: '',
  rol: 'Consultor',
  activo: true,
  password: '',
  confirmacion: '',
  error: '',
  guardando: false
})

const claveVacia = () => ({
  abierto: false,
  usuario: null,
  password: '',
  confirmacion: '',
  error: '',
  guardando: false
})

export default {
  name: 'ConfigUsuariosView',
  data() {
    return {
      users: [],
      cargando: true,
      errorCarga: '',
      filtro: { texto: '', estado: 'todos' },
      form: formVacio(),
      clave: claveVacia()
    }
  },
  computed: {
    rolesDisponibles() {
      return rolesState.roles.length ? rolesState.roles : [{ nombre: 'Administrador' }, { nombre: 'Consultor' }]
    },
    filtrados() {
      const t = this.filtro.texto.toLowerCase()
      return this.users.filter((u) => {
        if (this.filtro.estado === 'activos' && !u.activo) return false
        if (this.filtro.estado === 'inactivos' && u.activo) return false
        if (!t) return true
        return (
          u.username.toLowerCase().includes(t) ||
          (u.nombre || '').toLowerCase().includes(t) ||
          (u.correo || '').toLowerCase().includes(t)
        )
      })
    }
  },
  mounted() {
    this.cargar()
    cargarRoles().catch(() => {})
  },
  methods: {
    esYo(u) {
      const yo = state.currentUser
      return !!u && !!yo && String(u.username).toLowerCase() === String(yo.username).toLowerCase()
    },
    async cargar() {
      this.cargando = true
      this.errorCarga = ''
      try {
        this.users = await listarUsuarios()
      } catch (e) {
        this.errorCarga = `No se pudo cargar la lista de usuarios: ${(e && e.message) || 'error de red'}`
      } finally {
        this.cargando = false
      }
    },
    enfocar() {
      this.$nextTick(() => {
        const campo = this.$el && this.$el.querySelector('.modal input:not([disabled])')
        if (campo) campo.focus()
      })
    },
    // === Alta / edición ===
    abrirAlta() {
      this.form = { ...formVacio(), abierto: true, esAlta: true }
      this.enfocar()
    },
    abrirEdicion(u) {
      this.form = {
        ...formVacio(),
        abierto: true,
        esAlta: false,
        username: u.username,
        nombre: u.nombre || '',
        correo: u.correo || '',
        rol: u.rol,
        activo: !!u.activo
      }
      this.enfocar()
    },
    cerrarForm() {
      if (this.form.guardando) return
      this.form = formVacio()
    },
    async guardarForm() {
      const f = this.form
      const error = validarUsuarioForm(
        {
          username: f.username,
          password: f.password,
          nombre: f.nombre,
          correo: f.correo,
          rol: f.rol
        },
        { esAlta: f.esAlta }
      )
      if (error) {
        f.error = error
        return
      }
      if (f.esAlta && f.password !== f.confirmacion) {
        f.error = 'Las contraseñas no coinciden'
        return
      }
      f.guardando = true
      f.error = ''
      try {
        if (f.esAlta) {
          await crearUsuario({
            username: f.username.toLowerCase(),
            password: f.password,
            nombre: f.nombre,
            correo: f.correo,
            rol: f.rol,
            activo: f.activo
          })
          showToast(`Usuario "${f.username.toLowerCase()}" creado`, { type: 'success' })
        } else {
          await actualizarUsuario(f.username, {
            nombre: f.nombre,
            correo: f.correo,
            rol: f.rol,
            activo: f.activo
          })
          showToast(`Usuario "${f.username}" actualizado`, { type: 'success' })
        }
        this.form = formVacio()
        await this.cargar()
      } catch (e) {
        f.error = (e && e.message) || 'No se pudo guardar el usuario'
      } finally {
        this.form.guardando = false
      }
    },
    // === Contraseña ===
    abrirClave(u) {
      this.clave = { ...claveVacia(), abierto: true, usuario: u }
      this.enfocar()
    },
    cerrarClave() {
      if (this.clave.guardando) return
      this.clave = claveVacia()
    },
    async guardarClave() {
      const { usuario, password, confirmacion } = this.clave
      if (!usuario) return
      const error = validarCambioPassword(password, confirmacion)
      if (error) {
        this.clave.error = error
        return
      }
      this.clave.guardando = true
      this.clave.error = ''
      try {
        await cambiarPasswordUsuario(usuario.username, password)
        showToast(`Contraseña de "${usuario.username}" actualizada`, { type: 'success' })
        this.clave = claveVacia()
      } catch (e) {
        this.clave.error = (e && e.message) || 'No se pudo guardar la contraseña'
      } finally {
        this.clave.guardando = false
      }
    },
    // === Baja / reactivación ===
    async baja(u) {
      if (this.esYo(u)) return
      const ok = await showConfirm(
        `¿Desactivar la cuenta de "${u.username}"? El registro y su histórico se conservan.`,
        { title: 'Desactivar usuario', confirmText: 'Desactivar', danger: true }
      )
      if (!ok) return
      try {
        await desactivarUsuario(u.username)
        showToast(`Usuario "${u.username}" desactivado`, { type: 'success' })
        await this.cargar()
      } catch (e) {
        showToast((e && e.message) || 'No se pudo desactivar el usuario', { type: 'error' })
      }
    },
    async reactivar(u) {
      try {
        await actualizarUsuario(u.username, { activo: true })
        showToast(`Usuario "${u.username}" reactivado`, { type: 'success' })
        await this.cargar()
      } catch (e) {
        showToast((e && e.message) || 'No se pudo reactivar el usuario', { type: 'error' })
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

/* === Filtros === */
.filtros {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 16px;
}

.filtro-texto {
  flex: 1 1 240px;
  min-width: 180px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 0.87rem;
  background: var(--background);
  color: var(--text);
}

.filtro-estado {
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 0.85rem;
  background: var(--background);
  color: var(--text);
}

.filtro-texto:focus,
.filtro-estado:focus {
  outline: none;
  border-color: var(--primary);
}

.conteo {
  font-size: 0.76rem;
  color: var(--text-secondary);
}

.table-scroll {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.87rem;
}

.data-table th {
  text-align: left;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-secondary);
  border-bottom: 2px solid var(--border);
  padding: 10px 12px;
  white-space: nowrap;
}

.data-table td {
  padding: 12px;
  border-bottom: 1px solid var(--divider-weak);
  vertical-align: middle;
}

.data-table tbody tr:last-child td {
  border-bottom: none;
}

.data-table tbody tr:hover td {
  background: rgba(var(--primary-rgb), 0.03);
}

.fila-inactiva td {
  opacity: 0.62;
}

.vacio {
  text-align: center;
  padding: 22px 12px;
}

.cell-strong {
  font-weight: 600;
}

.cell-muted {
  color: var(--text-secondary);
}

.acciones {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.user-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(var(--primary-rgb), 0.12);
  color: var(--primary);
  font-size: 0.75rem;
  font-weight: 700;
  margin-right: 8px;
  vertical-align: middle;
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

.badge-active {
  background: rgba(var(--success-rgb), 0.12);
  color: var(--success);
}

.badge-inactive {
  background: rgba(var(--error-rgb), 0.12);
  color: var(--error);
}

.badge-self {
  background: rgba(var(--text-secondary), 0.15);
  color: var(--text-secondary);
  margin-left: 6px;
  font-size: 0.66rem;
}

/* === Estados de carga === */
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

/* === Modales === */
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
  gap: 12px;
}

.modal-usuario {
  margin: 0;
  font-size: 0.9rem;
}

.campo {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.8rem;
  color: var(--text-secondary);
}

.campo input,
.campo select {
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  font-size: 0.9rem;
  background: var(--background);
  color: var(--text);
}

.campo input:focus,
.campo select:focus {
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

.campo-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--text);
  cursor: pointer;
}

.modal-error {
  margin: 0;
  font-size: 0.82rem;
  color: var(--error);
}

.modal-nota {
  margin: 0;
  font-size: 0.74rem;
  color: var(--text-secondary);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

@media (max-width: 600px) {
  .data-table th,
  .data-table td {
    padding: 8px 8px;
  }
}
</style>
