<template>
  <div class="empresa-selector">
    <div class="selector-card">
      <div class="selector-header">
        <div class="logo-area">
          <img v-if="empresaActiva?.logo" :src="empresaActiva.logo" alt="Logo" class="logo-img" />
          <div v-else class="logo-placeholder">🏢</div>
        </div>
        <div class="titulo-area">
          <h1>DualLedger</h1>
          <p class="subtitulo">Libro de Compras - Extractor de Datos</p>
          <p class="version">v2026.12</p>
        </div>
      </div>

      <div v-if="modo === 'selector'" class="selector-body">
        <h2>Seleccione la empresa</h2>
        <p class="ayuda">Cada empresa tiene su base de datos aislada. Cambie de empresa en cualquier momento desde la barra superior.</p>

        <div v-if="empresas.length === 0" class="sin-empresas">
          <p>No hay empresas registradas.</p>
          <button class="btn btn-primary" @click="abrirCrear">+ Crear primera empresa</button>
        </div>

        <div v-else class="lista-empresas">
          <div 
            v-for="e in empresas" 
            :key="e.id" 
            class="empresa-item"
            :class="{ activa: e.id === empresaActivaId }"
            @click="seleccionarEmpresa(e.id)"
          >
            <div class="empresa-info">
              <div class="empresa-logo">
                <img v-if="e.logo" :src="e.logo" alt="" />
                <span v-else>🏢</span>
              </div>
              <div class="empresa-datos">
                <strong>{{ e.nombre }}</strong>
                <span class="rif">{{ e.rif }}</span>
                <span class="ejercicio">{{ e.ejercicioDesde }} – {{ e.ejercicioHasta }}</span>
              </div>
            </div>
            <div class="empresa-acciones">
              <span v-if="e.id === empresaActivaId" class="badge-activa">ACTIVA</span>
              <button v-else class="btn btn-small" @click.stop="seleccionarEmpresa(e.id)">Seleccionar</button>
              <button v-if="puedeCrear" class="btn btn-small btn-danger" @click.stop="confirmarEliminar(e)">Eliminar</button>
            </div>
          </div>
        </div>

        <div class="acciones-pie">
          <button class="btn btn-ghost" @click="$router.push({ name: 'dashboard' })">← Volver al dashboard</button>
          <button v-if="puedeCrear" class="btn btn-primary" @click="abrirCrear">+ Nueva empresa</button>
        </div>
      </div>

      <!-- Modal crear/editar empresa -->
      <div v-if="modalCrear" class="modal-backdrop" @click.self="cerrarModal">
        <div class="modal modal-wide">
          <h3>{{ editandoEmpresa ? 'Editar empresa' : 'Nueva empresa' }}</h3>
          <div class="grid">
            <div class="field field-wide">
              <label>Nombre *</label>
              <input v-model="form.nombre" class="input" placeholder="Ej. MI EMPRESA, C.A." />
            </div>
            <div class="field">
              <label>RIF *</label>
              <input v-model="form.rif" class="input" placeholder="J-00000000-0" @input="form.rif = form.rif.toUpperCase()" />
            </div>
            <div class="field">
              <label>Ejercicio desde</label>
              <input v-model="form.ejercicioDesde" class="input" placeholder="01-01" maxlength="5" />
            </div>
            <div class="field">
              <label>Ejercicio hasta</label>
              <input v-model="form.ejercicioHasta" class="input" placeholder="12-31" maxlength="5" />
            </div>
            <div class="field field-wide">
              <label>Logo (opcional)</label>
              <input type="file" accept="image/*" @change="onImagenChange('logo')" class="input" />
              <img v-if="form.logo" :src="form.logo" alt="Logo preview" class="preview-img" />
            </div>
            <div class="field field-wide">
              <label>Firma digital (opcional)</label>
              <input type="file" accept="image/*" @change="onImagenChange('firma')" class="input" />
              <img v-if="form.firma" :src="form.firma" alt="Firma preview" class="preview-img" />
            </div>
            <div class="field field-wide">
              <label>Sello húmedo (opcional)</label>
              <input type="file" accept="image/*" @change="onImagenChange('sello')" class="input" />
              <img v-if="form.sello" :src="form.sello" alt="Sello preview" class="preview-img" />
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn" @click="cerrarModal">Cancelar</button>
            <button class="btn btn-primary" :disabled="guardando" @click="guardarEmpresa">
              {{ guardando ? 'Guardando…' : (editandoEmpresa ? 'Actualizar' : 'Crear') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Modal confirmar eliminar -->
      <div v-if="modalEliminar" class="modal-backdrop" @click.self="cerrarModalEliminar">
        <div class="modal">
          <h3>Confirmar eliminación</h3>
          <p>¿Eliminar la empresa <strong>{{ empresaEliminar?.nombre }}</strong> ({{ empresaEliminar?.rif }})?</p>
          <p class="aviso">Esta acción no se puede deshacer. Se borrarán todos sus datos locales.</p>
          <div class="modal-actions">
            <button class="btn" @click="cerrarModalEliminar">Cancelar</button>
            <button class="btn btn-danger" @click="eliminarEmpresaConfirmada">Eliminar</button>
          </div>
        </div>
      </div>

      <div class="selector-footer">
        <p>DualLedger 2026.12 · Datos guardados localmente (IndexedDB por empresa)</p>
      </div>
    </div>
  </div>
</template>

<script>
import { showToast } from '../utils/dialog.js'
import {
  listarEmpresas,
  empresaActiva,
  setEmpresaActiva,
  crearEmpresa,
  eliminarEmpresa
} from '../utils/empresa.js'

const RE_IMG = /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i

function validarImagen(valor) {
  if (!valor) return null
  if (!RE_IMG.test(valor)) return 'Formato inválido (PNG, JPG, WEBP, SVG)'
  if (valor.length > 400 * 1024) return 'Supera 400KB'
  return null
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default {
  name: 'EmpresaSelector',
  data() {
    return {
      modo: 'selector',
      empresas: [],
      empresaActivaId: null,
      modalCrear: false,
      editandoEmpresa: false,
      form: { nombre: '', rif: '', ejercicioDesde: '01-01', ejercicioHasta: '12-31', logo: '', firma: '', sello: '' },
      guardando: false,
      modalEliminar: false,
      empresaEliminar: null
    }
  },
  computed: {
    puedeCrear() {
      return this.$store?.state?.user?.rol === 'Administrador' || true // por ahora true para testing
    }
  },
  async mounted() {
    await this.cargar()
    // Sin auto-redirect: /empresa debe ser accesible en cualquier
    // momento (cambiar o gestionar empresas). El redirect anterior
    // la hacía inalcanzable porque SIEMPRE hay empresa activa
    // (si no hay guardadas, se usa la empresa por defecto).
  },
  methods: {
    async cargar() {
      this.empresas = listarEmpresas()
      const act = empresaActiva()
      this.empresaActivaId = act?.id || null
    },
    seleccionarEmpresa(id) {
      const res = setEmpresaActiva(id)
      if (res.ok) {
        this.empresaActivaId = id
        showToast(`Empresa activa: ${res.empresa.nombre}`)
        this.$router.push({ name: 'dashboard' })
      } else {
        showToast(res.error, { type: 'error' })
      }
    },
    abrirCrear() {
      this.form = { nombre: '', rif: '', ejercicioDesde: '01-01', ejercicioHasta: '12-31', logo: '', firma: '', sello: '' }
      this.editandoEmpresa = false
      this.modalCrear = true
    },
    async onImagenChange(campo) {
      const input = this.$refs[campo]
      if (!input?.files?.length) return
      const file = input.files[0]
      const error = validarImagen(await fileToDataURL(file))
      if (error) { showToast(error, { type: 'error' }); return }
      this.form[campo] = await fileToDataURL(file)
    },
    async guardarEmpresa() {
      const errNombre = !this.form.nombre.trim() ? 'Nombre obligatorio' : null
      const errRif = !this.form.rif.trim() ? 'RIF obligatorio' : null
      const errLogo = this.form.logo ? validarImagen(this.form.logo) : null
      const errFirma = this.form.firma ? validarImagen(this.form.firma) : null
      const errSello = this.form.sello ? validarImagen(this.form.sello) : null
      if (errNombre || errRif || errLogo || errFirma || errSello) {
        showToast(errNombre || errRif || errLogo || errFirma || errSello, { type: 'warning' })
        return
      }
      this.guardando = true
      try {
        let res
        if (this.editandoEmpresa) {
          // Para editar, eliminamos y recreamos (simplificado)
          await eliminarEmpresa(this.editandoEmpresa, 'Administrador')
          res = await crearEmpresa(this.form, 'Administrador')
        } else {
          res = await crearEmpresa(this.form, 'Administrador')
        }
        if (res.ok) {
          showToast(this.editandoEmpresa ? 'Empresa actualizada' : 'Empresa creada')
          this.modalCrear = false
          await this.cargar()
          if (!this.editandoEmpresa) this.seleccionarEmpresa(res.empresa.id)
        } else {
          showToast(res.error, { type: 'error' })
        }
      } finally {
        this.guardando = false
      }
    },
    cerrarModal() {
      this.modalCrear = false
      this.editandoEmpresa = false
    },
    confirmarEliminar(e) {
      this.empresaEliminar = e
      this.modalEliminar = true
    },
    cerrarModalEliminar() {
      this.modalEliminar = false
      this.empresaEliminar = null
    },
    async eliminarEmpresaConfirmada() {
      if (!this.empresaEliminar) return
      const res = await eliminarEmpresa(this.empresaEliminar.id, 'Administrador')
      if (res.ok) {
        showToast('Empresa eliminada')
        this.cerrarModalEliminar()
        await this.cargar()
      } else {
        showToast(res.error, { type: 'error' })
      }
    }
  }
}
</script>

<style scoped>
.empresa-selector {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: linear-gradient(135deg, #f0f4f8 0%, #e8eef4 100%);
}
.selector-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 20px 40px rgba(0,0,0,0.08);
  padding: 32px;
  width: 100%;
  max-width: 720px;
}
.selector-header {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--divider-weak);
}
.logo-area { flex-shrink: 0; }
.logo-img { width: 72px; height: 72px; border-radius: 12px; object-fit: cover; }
.logo-placeholder { width: 72px; height: 72px; border-radius: 12px; background: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 32px; color: white; }
.titulo-area h1 { margin: 0; font-size: 1.75rem; font-weight: 700; color: var(--text); }
.subtitulo { margin: 4px 0 0; color: var(--text-secondary); font-size: 1rem; }
.version { margin: 4px 0 0; font-size: 0.75rem; color: var(--primary); font-weight: 600; }
.selector-body h2 { margin: 0 0 4px; font-size: 1.25rem; }
.ayuda { margin: 0 0 20px; font-size: 0.85rem; color: var(--text-secondary); }
.sin-empresas { text-align: center; padding: 40px 20px; color: var(--text-secondary); }
.lista-empresas { display: flex; flex-direction: column; gap: 10px; max-height: 400px; overflow-y: auto; }
.empresa-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border: 2px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  cursor: pointer;
  transition: all 0.2s;
}
.empresa-item:hover { border-color: var(--primary); }
.empresa-item.activa {
  border-color: var(--primary);
  background: rgba(15, 118, 110, 0.04);
}
.empresa-info { display: flex; align-items: center; gap: 14px; }
.empresa-logo { width: 48px; height: 48px; border-radius: 8px; overflow: hidden; background: var(--surface-alt); display: flex; align-items: center; justify-content: center; }
.empresa-logo img { width: 100%; height: 100%; object-fit: cover; }
.empresa-datos { display: flex; flex-direction: column; gap: 2px; }
.empresa-datos strong { font-size: 0.95rem; color: var(--text); }
.rif { font-size: 0.75rem; color: var(--text-secondary); font-family: monospace; }
.ejercicio { font-size: 0.7rem; color: var(--text-secondary); }
.empresa-acciones { display: flex; align-items: center; gap: 8px; }
.badge-activa { font-size: 0.7rem; font-weight: 700; color: var(--primary); background: rgba(15,118,110,0.1); padding: 4px 10px; border-radius: 999px; }
.acciones-pie { margin-top: 20px; display: flex; justify-content: center; }
.modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; padding: 20px; }
.modal { background: var(--surface); border-radius: 12px; padding: 24px; width: min(600px, 94vw); max-height: 90vh; overflow-y: auto; }
.modal h3 { margin: 0 0 20px; font-size: 1.1rem; }
.modal-wide { width: min(720px, 96vw); }
.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
.field { display: flex; flex-direction: column; gap: 5px; }
.field-wide { grid-column: 1 / -1; }
.field label { font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); }
.input { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; color: var(--text); padding: 10px 12px; font-size: 0.9rem; font-family: inherit; width: 100%; box-sizing: border-box; }
.preview-img { max-width: 100%; max-height: 80px; margin-top: 8px; border-radius: 8px; border: 1px solid var(--border); }
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); }
.btn { border: 1px solid var(--border); background: var(--surface); color: var(--text); border-radius: 8px; padding: 10px 16px; font-size: 0.85rem; cursor: pointer; font-family: inherit; }
.btn:hover:not(:disabled) { border-color: var(--primary); }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: var(--primary); border-color: var(--primary); color: #fff; }
.btn-danger { color: var(--error); border-color: rgba(var(--error-rgb),0.4); }
.btn-small { padding: 6px 12px; font-size: 0.8rem; }
.selector-footer { margin-top: 24px; text-align: center; font-size: 0.75rem; color: var(--text-secondary); }
.aviso { color: #ea580c; font-size: 0.85rem; margin: 12px 0; }
.modo-input { font-size: 0.9rem; }
</style>