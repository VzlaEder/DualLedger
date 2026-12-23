<template>
  <div class="empresa-switcher" ref="raiz">
    <button
      class="empresa-pill"
      type="button"
      :title="`Empresa activa: ${activa.nombre} (${activa.rif}) · Cambiar de empresa sin cerrar sesión`"
      :aria-expanded="abierto"
      aria-haspopup="menu"
      @click="abierto = !abierto"
    >
      <img v-if="activa.logo" :src="activa.logo" class="empresa-ico-img" alt="" aria-hidden="true" />
      <span v-else class="empresa-ico" aria-hidden="true">🏢</span>
      <span class="empresa-nombre">{{ activa.nombre }}</span>
      <span class="empresa-caret" aria-hidden="true">{{ abierto ? '▴' : '▾' }}</span>
    </button>

    <div v-if="abierto" class="empresa-menu" role="menu">
      <div class="empresa-menu-head">
        <span>Trabajando en</span>
        <strong>{{ activa.nombre }}</strong>
      </div>

      <label class="empresa-buscar">
        <span class="sr-only">Buscar empresa</span>
        <input
          ref="busqueda"
          v-model="filtro"
          type="search"
          placeholder="🔍 Buscar empresa…"
          @keydown.esc="cerrar"
        />
      </label>

      <ul class="empresa-lista">
        <li v-for="e in filtradas" :key="e.id">
          <button
            type="button"
            class="empresa-op"
            :class="{ activa: e.id === activaId }"
            role="menuitemradio"
            :aria-checked="e.id === activaId"
            @click="seleccionar(e)"
          >
            <span class="empresa-op-check" aria-hidden="true">{{ e.id === activaId ? '✓' : '' }}</span>
            <img v-if="e.logo" :src="e.logo" class="empresa-op-logo" alt="" aria-hidden="true" />
            <span v-else class="empresa-op-ico" aria-hidden="true">🏢</span>
            <span class="empresa-op-datos">
              <strong>{{ e.nombre }}</strong>
              <small>RIF {{ e.rif }}</small>
            </span>
          </button>
        </li>
        <li v-if="!filtradas.length" class="empresa-vacia">Sin empresas que coincidan.</li>
      </ul>

      <div class="empresa-menu-foot">
        <button v-if="puedeCrear" type="button" class="empresa-nueva" @click="abrirFormulario">
          + Nueva empresa
        </button>
        <button type="button" class="empresa-gestionar" @click="irAlSelector">
          ⚙ Gestionar empresas
        </button>
      </div>
      <p v-if="!puedeCrear" class="empresa-nota-rol">
        Solo el Administrador puede crear empresas.
      </p>
    </div>

    <!-- Formulario de alta (solo Administrador) -->
    <div v-if="formAbierto" class="empresa-form-overlay" @click.self="formAbierto = false">
      <form class="empresa-form" @submit.prevent="guardar">
        <h3>Nueva empresa</h3>
        <label>
          Nombre o razón social
          <input v-model.trim="borrador.nombre" type="text" required placeholder="Ej. OTRA EMPRESA C.A." />
        </label>
        <label>
          RIF
          <input v-model.trim="borrador.rif" type="text" required placeholder="J-000000000" />
        </label>
        <div class="empresa-form-row">
          <label>
            Ejercicio desde
            <input v-model="borrador.ejercicioDesde" type="text" placeholder="01-01" />
          </label>
          <label>
            Ejercicio hasta
            <input v-model="borrador.ejercicioHasta" type="text" placeholder="12-31" />
          </label>
        </div>

        <div class="empresa-form-imgs">
          <div v-for="campo in camposImagen" :key="campo.clave" class="empresa-img-campo">
            <span class="empresa-img-label">{{ campo.etiqueta }}</span>
            <button
              type="button"
              class="empresa-img-zone"
              :class="{ vacia: !borrador[campo.clave] }"
              :title="campo.titulo"
              @click="elegirImagen(campo.clave)"
            >
              <img
                v-if="borrador[campo.clave]"
                :src="borrador[campo.clave]"
                :alt="campo.etiqueta"
                class="empresa-img-prev"
                :class="'prev-' + campo.clave"
              />
              <span v-else class="empresa-img-placeholder">
                <span aria-hidden="true">{{ campo.icono }}</span>
                {{ campo.acciones }}
              </span>
            </button>
            <input
              :ref="'input-' + campo.clave"
              type="file"
              accept="image/*"
              class="empresa-img-input"
              @change="(e) => cargarImagen(campo.clave, e)"
            />
            <button
              v-if="borrador[campo.clave]"
              type="button"
              class="empresa-img-quitar"
              @click="borrador[campo.clave] = ''"
            >
              Quitar
            </button>
          </div>
        </div>
        <p class="empresa-img-nota">PNG o JPG · máximo 400KB cada imagen. Firma y sello son obligatorios; el logo es opcional.</p>
        <label v-if="matriz" class="empresa-opcion-matriz">
          <input v-model="borrador.usarMatriz" type="checkbox" />
          Generar datos predeterminados desde la matriz: <strong>{{ matriz.nombre }}</strong>
        </label>
        <p v-if="errorForm" class="empresa-form-error" role="alert">{{ errorForm }}</p>
        <div class="empresa-form-acciones">
          <button type="button" class="btn btn-ghost" @click="formAbierto = false">Cancelar</button>
          <button type="submit" class="btn btn-primary">Crear empresa</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import {
  listarEmpresas,
  empresaActiva,
  setEmpresaActiva,
  crearEmpresa,
  subscribeEmpresas,
  TAM_MAX_IMAGEN
} from '../utils/empresa.js'
import { state, can } from '../utils/auth.js'
import { showToast } from '../utils/dialog.js'
import { subirEmpresa } from '../services/empresasApi.js'
import { copiarConfiguracionDeMatriz } from '../services/matrizEmpresa.js'

export default {
  name: 'EmpresaSwitcher',
  data() {
    return {
      abierto: false,
      formAbierto: false,
      filtro: '',
      errorForm: '',
      borrador: {
        nombre: '',
        rif: '',
        ejercicioDesde: '01-01',
        ejercicioHasta: '12-31',
        logo: '',
        firma: '',
        sello: '',
        usarMatriz: false
      },
      empresas: listarEmpresas(),
      activaId: (empresaActiva() || {}).id,
      camposImagen: [
        { clave: 'logo', etiqueta: 'Logo', icono: '🏢', acciones: 'Subir logo', titulo: 'Subir logo de la empresa' },
        { clave: 'firma', etiqueta: 'Firma', icono: '✍️', acciones: 'Subir firma', titulo: 'Subir firma del representante' },
        { clave: 'sello', etiqueta: 'Sello', icono: '⭕', acciones: 'Subir sello', titulo: 'Subir sello o estampa de la empresa' }
      ]
    }
  },
  computed: {
    activa() {
      return this.empresas.find((e) => e.id === this.activaId) || this.empresas[0] || { nombre: '—', rif: '' }
    },
    // Empresa matriz actual (para ofrecer heredar sus datos al crear).
    matriz() {
      return this.empresas.find((e) => e.esMatriz) || null
    },
    filtradas() {
      const q = this.filtro.trim().toLowerCase()
      if (!q) return this.empresas
      return this.empresas.filter(
        (e) => e.nombre.toLowerCase().includes(q) || e.rif.toLowerCase().includes(q)
      )
    },
    puedeCrear() {
      return can('empresa_crear')
    }
  },
  created() {
    this.cancelar = subscribeEmpresas(() => {
      this.empresas = listarEmpresas()
      this.activaId = (empresaActiva() || {}).id
    })
  },
  beforeUnmount() {
    if (this.cancelar) this.cancelar()
    document.removeEventListener('click', this.fuera)
  },
  methods: {
    fuera(ev) {
      if (this.$refs.raiz && !this.$refs.raiz.contains(ev.target)) this.cerrar()
    },
    cerrar() {
      this.abierto = false
    },
    seleccionar(e) {
      if (e.id === this.activaId) {
        this.cerrar()
        return
      }
      const r = setEmpresaActiva(e.id)
      if (r.ok) {
        // Sin logout: solo cambia el contexto de guardado.
        showToast(`Ahora trabajas en ${e.nombre}`, { type: 'success' })
      } else {
        showToast(r.error, { type: 'error' })
      }
      this.cerrar()
    },
    abrirFormulario() {
      this.cerrar()
      this.borrador = {
        nombre: '',
        rif: '',
        ejercicioDesde: '01-01',
        ejercicioHasta: '12-31',
        logo: '',
        firma: '',
        sello: ''
      }
      this.errorForm = ''
      this.formAbierto = true
    },
    irAlSelector() {
      this.cerrar()
      this.$router.push({ name: 'empresa-selector' })
    },
    elegirImagen(campo) {
      // Los inputs viven dentro de un v-for: Vue devuelve un ARRAY de
      // refs, no el elemento. Por eso el clic no abría el selector.
      const ref = this.$refs['input-' + campo]
      const el = Array.isArray(ref) ? ref[0] : ref
      if (el && el.click) el.click()
    },
    async cargarImagen(campo, ev) {
      const file = ev.target.files && ev.target.files[0]
      ev.target.value = '' // permite volver a elegir el mismo archivo
      if (!file) return
      if (!/^image\//.test(file.type)) {
        showToast(`${file.name} no es una imagen.`, { type: 'error' })
        return
      }
      try {
        let dataUrl = await this.leerDataUrl(file)
        // Si pesa demasiado, la reducimos hasta caber en el límite.
        if (dataUrl.length > TAM_MAX_IMAGEN) {
          dataUrl = await this.comprimir(dataUrl)
        }
        if (dataUrl.length > TAM_MAX_IMAGEN) {
          showToast('La imagen sigue pesando más de 400KB. Usa una más ligera.', { type: 'error' })
          return
        }
        this.borrador[campo] = dataUrl
      } catch {
        showToast('No se pudo leer la imagen.', { type: 'error' })
      }
    },
    leerDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
    },
    // Redimensiona a lo ancho del lienzo y exporta en JPEG: casi
    // siempre baja de 400KB sin perder calidad visible.
    comprimir(dataUrl) {
      return new Promise((resolve) => {
        const img = new Image()
        img.onload = () => {
          const maxAncho = 640
          const escala = Math.min(1, maxAncho / img.width)
          const lienzo = document.createElement('canvas')
          lienzo.width = Math.max(1, Math.round(img.width * escala))
          lienzo.height = Math.max(1, Math.round(img.height * escala))
          const ctx = lienzo.getContext('2d')
          ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
          // Fondo blanco: el JPEG no soporta transparencia.
          const conFondo = document.createElement('canvas')
          conFondo.width = lienzo.width
          conFondo.height = lienzo.height
          const ctx2 = conFondo.getContext('2d')
          ctx2.fillStyle = '#ffffff'
          ctx2.fillRect(0, 0, conFondo.width, conFondo.height)
          ctx2.drawImage(lienzo, 0, 0)
          resolve(conFondo.toDataURL('image/jpeg', 0.82))
        }
        img.onerror = () => resolve(dataUrl)
        img.src = dataUrl
      })
    },
    async guardar() {
      const rol = state.currentUser ? state.currentUser.rol : null
      const usarMatriz = !!(this.borrador.usarMatriz && this.matriz)
      const r = crearEmpresa({
        ...this.borrador,
        matrizId: usarMatriz ? this.matriz.id : null
      }, rol)
      if (!r.ok) {
        this.errorForm = r.error
        return
      }
      this.formAbierto = false
      setEmpresaActiva(r.empresa.id)
      // La lista vive en el servidor: se empuja el alta (si falla por
      // red, se reintenta en la próxima sincronización).
      subirEmpresa(r.empresa)
      // Datos de la matriz (plan de cuentas, parámetros, conceptos...).
      if (usarMatriz) {
        try {
          const copia = await copiarConfiguracionDeMatriz(this.matriz.id, r.empresa.id)
          if (!copia.ok) showToast(copia.error, { type: 'warning' })
        } catch (err) {
          showToast('No se pudo copiar la matriz: ' + (err.message || err), { type: 'warning' })
        }
      }
      showToast(`Empresa ${r.empresa.nombre} creada y seleccionada`, { type: 'success' })
    }
  }
}
</script>

<style scoped>
.empresa-switcher { position: relative; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.empresa-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 240px;
  padding: 6px 12px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}
.empresa-pill:hover { background: rgba(255, 255, 255, 0.24); }
.empresa-nombre {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empresa-caret { font-size: 0.7rem; opacity: 0.85; }
.empresa-ico { font-size: 0.95rem; line-height: 1; }
.empresa-ico-img {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  object-fit: cover;
  background: #fff;
  flex-shrink: 0;
}

.empresa-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 300;
  width: 280px;
  padding: 10px;
  background: var(--surface, #fff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.28);
  color: var(--text, #0f172a);
  text-align: left;
}

.empresa-menu-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.72rem;
  color: var(--muted, #64748b);
  margin-bottom: 8px;
}
.empresa-menu-head strong { font-size: 0.86rem; color: var(--text, #0f172a); }

.empresa-buscar input {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 8px;
  background: var(--background, #f8fafc);
  color: inherit;
  font: inherit;
  font-size: 0.82rem;
}
.empresa-buscar input:focus { outline: 2px solid var(--primary, #1a56db); outline-offset: 1px; }

.empresa-lista {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  max-height: 240px;
  overflow-y: auto;
}
.empresa-op {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 9px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.empresa-op:hover { background: rgba(26, 86, 219, 0.1); }
.empresa-op.activa { background: rgba(26, 86, 219, 0.16); }
.empresa-op-check {
  width: 16px;
  color: var(--primary, #1a56db);
  font-weight: 700;
}
.empresa-op-ico { font-size: 0.95rem; flex-shrink: 0; }.empresa-op-logo {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  object-fit: cover;
  background: #fff;
  flex-shrink: 0;
}
.empresa-op-datos { display: flex; flex-direction: column; min-width: 0; }
.empresa-op-datos strong {
  font-size: 0.84rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empresa-op-datos small { font-size: 0.72rem; color: var(--muted, #64748b); }
.empresa-vacia { padding: 10px 6px; font-size: 0.8rem; color: var(--muted, #64748b); }

.empresa-menu-foot { margin-top: 8px; border-top: 1px solid var(--border, #e2e8f0); padding-top: 8px; }
.empresa-nueva {
  width: 100%;
  padding: 8px;
  border: 1px dashed var(--primary, #1a56db);
  border-radius: 8px;
  background: transparent;
  color: var(--primary, #1a56db);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.empresa-nueva:hover { background: rgba(26, 86, 219, 0.08); }
.empresa-gestionar {
  width: 100%;
  margin-top: 6px;
  padding: 7px 8px;
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 8px;
  background: transparent;
  color: var(--muted, #64748b);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}
.empresa-gestionar:hover { background: rgba(100, 116, 139, 0.08); color: var(--text, #1e293b); }
.empresa-nota-rol {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--border, #e2e8f0);
  font-size: 0.72rem;
  color: var(--muted, #64748b);
}

.empresa-form-overlay {
  position: fixed;
  inset: 0;
  z-index: 400;
  display: grid;
  place-items: center;
  background: rgba(15, 23, 42, 0.55);
  padding: 16px;
}
.empresa-form {
  width: min(540px, 100%);
  padding: 20px;
  border-radius: 14px;
  background: var(--surface, #fff);
  color: var(--text, #0f172a);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.4);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.empresa-form h3 { margin: 0; font-size: 1rem; }
.empresa-form label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.78rem;
  font-weight: 600;
}
.empresa-form input {
  padding: 8px 10px;
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 8px;
  background: var(--background, #f8fafc);
  color: inherit;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 400;
}
.empresa-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

.empresa-form-imgs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.empresa-img-campo { display: flex; flex-direction: column; gap: 5px; align-items: flex-start; }
.empresa-img-label { font-size: 0.78rem; font-weight: 600; }
.empresa-img-zone {
  width: 100%;
  height: 74px;
  padding: 0;
  border: 1px dashed var(--border, #e2e8f0);
  border-radius: 10px;
  background: var(--background, #f8fafc);
  cursor: pointer;
  overflow: hidden;
  display: grid;
  place-items: center;
}
.empresa-img-zone:hover { border-color: var(--primary, #1a56db); }
.empresa-img-zone.vacia { color: var(--muted, #64748b); }
.empresa-img-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 0.72rem;
  font-weight: 600;
}
.empresa-img-placeholder span[aria-hidden] { font-size: 1.3rem; }
.empresa-img-prev { width: 100%; height: 100%; object-fit: contain; padding: 6px; box-sizing: border-box; }
.prev-firma,
.prev-sello { object-fit: contain; background: #fff; }
.empresa-img-input { display: none; }
.empresa-img-quitar {
  border: 0;
  background: none;
  color: var(--error, #e5484d);
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}
.empresa-img-nota { margin: 0; font-size: 0.7rem; color: var(--muted, #64748b); }
.empresa-form-error { margin: 0; font-size: 0.78rem; color: #e5484d; }
.empresa-form-acciones { display: flex; justify-content: flex-end; gap: 8px; }

@media (max-width: 640px) {
  .empresa-pill { max-width: 150px; padding: 5px 9px; font-size: 0.74rem; }
  .empresa-menu { left: auto; right: -60px; width: min(280px, calc(100vw - 32px)); }
}
</style>
