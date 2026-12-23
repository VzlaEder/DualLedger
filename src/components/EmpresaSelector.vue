<template>
  <div class="empresa-selector">
    <div class="selector-card">
      <div class="selector-header">
        <div class="logo-area">
          <img v-if="activa?.logo" :src="activa.logo" alt="Logo" class="logo-img" />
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
        <p class="resumen-empresas">
          {{ empresas.length }} empresa(s) ·
          matriz: <strong>{{ matriz ? matriz.nombre : 'sin definir' }}</strong>
        </p>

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
              <span v-if="e.esMatriz" class="badge-matriz">MATRIZ</span>
              <span v-if="e.matrizId" class="badge-hija">HIJA</span>
              <span v-if="e.id === empresaActivaId" class="badge-activa">ACTIVA</span>
              <span v-if="sinSubir(e)" class="badge-pendiente" title="Solo existe en este equipo: se subirá al servidor al sincronizar">&#8987; sin subir</span>
              <button v-if="e.id !== empresaActivaId" class="btn btn-small" @click.stop="seleccionarEmpresa(e.id)">Seleccionar</button>
              <button v-if="puedeCrear && e.esMatriz" class="btn btn-small" @click.stop="abrirMatriz(e)">✎ Abrir matriz</button>
              <button v-if="puedeCrear && e.esMatriz && hijas.length" class="btn btn-small" @click.stop="aplicarATodas">↻ Aplicar a todas ({{ hijas.length }})</button>
              <button v-if="puedeCrear && matriz && e.matrizId === matriz.id" class="btn btn-small" @click.stop="actualizarDesdeMatriz(e)">↻ Desde matriz</button>
              <button v-if="puedeCrear" class="btn btn-small" @click.stop="alternarMatriz(e)">{{ e.esMatriz ? 'Quitar matriz' : 'Marcar matriz' }}</button>
              <button v-if="puedeCrear" class="btn btn-small" @click.stop="editarEmpresa(e)">Editar</button>
              <button v-if="puedeCrear" class="btn btn-small btn-danger" @click.stop="confirmarEliminar(e)">Eliminar</button>
            </div>
          </div>
        </div>

        <div class="acciones-pie">
          <button class="btn btn-ghost" @click="continuarConActiva">← Volver al dashboard</button>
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
              <input ref="logo" type="file" accept="image/*" @change="onImagenChange('logo')" class="input" />
              <img v-if="form.logo" :src="form.logo" alt="Logo preview" class="preview-img" />
            </div>
            <div class="field field-wide">
              <label>Firma digital *</label>
              <input ref="firma" type="file" accept="image/*" @change="onImagenChange('firma')" class="input" />
              <img v-if="form.firma" :src="form.firma" alt="Firma preview" class="preview-img" />
            </div>
            <div class="field field-wide">
              <label>Sello húmedo/digital *</label>
              <input ref="sello" type="file" accept="image/*" @change="onImagenChange('sello')" class="input" />
              <img v-if="form.sello" :src="form.sello" alt="Sello preview" class="preview-img" />
            </div>
            <div v-if="!editandoEmpresa" class="field field-wide">
              <label class="check-line">
                <input v-model="form.esMatriz" type="checkbox" />
                Marcar como empresa matriz (modelo para otras empresas)
              </label>
            </div>
            <div v-if="!editandoEmpresa && matriz && !form.esMatriz" class="field field-wide">
              <label class="check-line">
                <input v-model="form.usarMatriz" type="checkbox" />
                Generar datos predeterminados desde la matriz: {{ matriz.nombre }}
              </label>
            </div>
            <div v-if="editandoEmpresa && matriz && empresaEditando && !empresaEditando.esMatriz" class="field field-wide">
              <label class="check-line">
                <input v-model="form.usarMatriz" type="checkbox" />
                Heredar de la matriz: {{ matriz.nombre }} (plan de cuentas, parámetros, conceptos)
              </label>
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
          <p class="aviso">Esta acción no se puede deshacer. Se borrarán todos sus datos locales.
            <span v-if="empresaEliminar && empresaEliminar.id === empresaActivaId && empresas.length > 1">
              Es la empresa activa: se cambiará la activa a otra antes de eliminarla.
            </span>
            <span v-if="empresaEliminar && empresaEliminar.id === empresaActivaId && empresas.length === 1">
              No puedes eliminar la única empresa.
            </span>
          </p>
          <div class="modal-actions">
            <button class="btn" @click="cerrarModalEliminar">Cancelar</button>
            <button class="btn btn-danger" @click="eliminarEmpresaConfirmada">Eliminar</button>
          </div>
        </div>
      </div>

      <!-- Modal confirmar actualización desde la matriz -->
      <div v-if="modalMatriz" class="modal-backdrop" @click.self="cerrarModalMatriz">
        <div class="modal">
          <h3>Aplicar configuración de la matriz</h3>
          <p>¿Aplicar la configuración de <strong>{{ matriz?.nombre }}</strong> a
            <strong>{{ empresaMatrizDestino?.nombre }}</strong>?</p>
          <p class="aviso">Se reemplazarán plan de cuentas, parámetros y conceptos.
            Los documentos y maestros de {{ empresaMatrizDestino?.nombre }} NO se tocan.</p>
          <div class="modal-actions">
            <button class="btn" @click="cerrarModalMatriz">Cancelar</button>
            <button class="btn btn-primary" :disabled="guardando" @click="aplicarMatrizConfirmada">Aplicar desde matriz</button>
          </div>
        </div>
      </div>

      <!-- Modal aplicar la matriz a TODAS las hijas -->
      <div v-if="modalMatrizTodas" class="modal-backdrop" @click.self="cerrarModalMatrizTodas">
        <div class="modal">
          <h3>Aplicar configuración a las empresas hijas</h3>
          <p>Se aplicará la configuración de <strong>{{ matriz?.nombre }}</strong> a:</p>
          <ul class="lista-hijas">
            <li v-for="h in hijas" :key="h.id">{{ h.nombre }} ({{ h.rif }})</li>
          </ul>
          <p class="aviso">Se reemplazarán plan de cuentas, parámetros y conceptos.
            Los documentos y maestros de cada empresa NO se tocan.</p>
          <div class="modal-actions">
            <button class="btn" @click="cerrarModalMatrizTodas">Cancelar</button>
            <button class="btn btn-primary" :disabled="guardando" @click="aplicarATodasConfirmado">
              {{ guardando ? 'Aplicando…' : `Aplicar a ${hijas.length} empresa(s)` }}
            </button>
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
  actualizarEmpresa,
  eliminarEmpresa,
  marcarEmpresaMatriz
} from '../utils/empresa.js'
import { copiarConfiguracionDeMatriz } from '../services/matrizEmpresa.js'
import { subirEmpresa, actualizarEnServidor, eliminarDelServidor, marcarMatrizEnServidor, empresasEnServidor, sincronizarEmpresas } from '../services/empresasApi.js'
import { borrarBaseDeEmpresa } from '../stores/maestrosDb.js'
import { can, state } from '../utils/auth.js'
import { leerToken } from '../utils/session.js'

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
      form: { nombre: '', rif: '', ejercicioDesde: '01-01', ejercicioHasta: '12-31', logo: '', firma: '', sello: '', esMatriz: false, usarMatriz: false },
      guardando: false,
      modalEliminar: false,
      empresaEliminar: null,
      modalMatriz: false,
      empresaMatrizDestino: null,
      modalMatrizTodas: false
    }
  },
  computed: {
    puedeCrear() {
      // Crear/editar/eliminar empresas y configurar la matriz es
      // exclusivo del Administrador (utils/roles.js).
      return can('empresa_crear')
    },
    rolActual() {
      return (state.currentUser && state.currentUser.rol) || null
    },
    matriz() {
      // Desde la lista reactiva de empresas (no de empresaMatriz(), que
      // no es reactivo y dejaría el valor viejo tras marcar la matriz).
      return this.empresas.find((e) => e.esMatriz) || null
    },
    activa() {
      return empresaActiva()
    },
    // Empresa que se está editando (para saber si es la matriz).
    empresaEditando() {
      return this.empresas.find((e) => e.id === this.editandoEmpresa) || null
    },
    // Empresas creadas desde la matriz (solo a ellas se les aplica).
    hijas() {
      const m = this.matriz
      return m ? this.empresas.filter((e) => e.matrizId === m.id) : []
    }
  },
  async mounted() {
    await this.cargar()
    // La lista es del servidor: al entrar al selector también se
    // sincroniza (no solo desde AppShell). Sin sesión no se consulta
    // (la ruta /empresa es pública).
    if (leerToken()) {
      await sincronizarEmpresas()
      await this.cargar()
    }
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
        this.irADestino()
      } else {
        showToast(res.error, { type: 'error' })
      }
    },
    // Continuar con la empresa activa: se entra directo al dashboard.
    continuarConActiva() {
      this.irADestino()
    },
    // Vuelve a donde el usuario quería ir antes del selector inicial.
    irADestino() {
      const redirect = this.$route.query.redirect
      if (typeof redirect === 'string' && redirect.startsWith('/')) {
        this.$router.push(redirect)
      } else {
        this.$router.push({ name: 'dashboard' })
      }
    },
    abrirCrear() {
      this.form = {
        nombre: '', rif: '', ejercicioDesde: '01-01', ejercicioHasta: '12-31',
        logo: '', firma: '', sello: '',
        esMatriz: false,
        // Si hay matriz, se ofrece generar los datos predeterminados.
        usarMatriz: !!this.matriz
      }
      this.editandoEmpresa = false
      this.modalCrear = true
    },
    // Editar una empresa ya creada (solo Administrador). Se conserva su
    // id: su base de datos y todos sus registros siguen intactos.
    editarEmpresa(e) {
      if (!this.puedeCrear || !e) return
      this.form = {
        nombre: e.nombre || '',
        rif: e.rif || '',
        ejercicioDesde: e.ejercicioDesde || '01-01',
        ejercicioHasta: e.ejercicioHasta || '12-31',
        logo: e.logo || '',
        firma: e.firma || '',
        sello: e.sello || '',
        esMatriz: false,
        // Si ya hereda de la matriz actual, el check sale marcado.
        usarMatriz: !!(this.matriz && e.matrizId === this.matriz.id)
      }
      this.editandoEmpresa = e.id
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
      // Firma y sello son obligatorios al REGISTRAR (no al editar una
      // empresa que ya existía sin ellos).
      const errFirmaOblig = !this.editandoEmpresa && !this.form.firma ? 'La firma digital es obligatoria' : null
      const errSelloOblig = !this.editandoEmpresa && !this.form.sello ? 'El sello húmedo/digital es obligatorio' : null
      const errLogo = this.form.logo ? validarImagen(this.form.logo) : null
      const errFirma = this.form.firma ? validarImagen(this.form.firma) : null
      const errSello = this.form.sello ? validarImagen(this.form.sello) : null
      if (errNombre || errRif || errFirmaOblig || errSelloOblig || errLogo || errFirma || errSello) {
        showToast(errNombre || errRif || errFirmaOblig || errSelloOblig || errLogo || errFirma || errSello, { type: 'warning' })
        return
      }
      this.guardando = true
      try {
        const rol = this.rolActual
        // ¿Ya heredaba de la matriz actual antes de guardar?
        const yaHeredaba = !!(this.editandoEmpresa && this.matriz &&
          this.empresaEditando && this.empresaEditando.matrizId === this.matriz.id)
        let res
        if (this.editandoEmpresa) {
          // Edición en sitio: mismo id -> conserva todos sus datos.
          // El vínculo con la matriz se puede marcar o desmarcar.
          const datos = { ...this.form }
          if (this.matriz) datos.matrizId = this.form.usarMatriz ? this.matriz.id : null
          res = actualizarEmpresa(this.editandoEmpresa, datos, rol)
        } else {
          res = await crearEmpresa({
            ...this.form,
            matrizId: this.form.usarMatriz && this.matriz ? this.matriz.id : null
          }, rol)
        }
        if (res.ok) {
          // La lista vive en el servidor: se empuja el cambio (si falla,
          // se reintenta en la próxima sincronización al iniciar sesión).
          if (this.editandoEmpresa) actualizarEnServidor(res.empresa)
          else subirEmpresa(res.empresa)
          // Datos desde la matriz (solo configuración: plan de cuentas,
          // parámetros, conceptos...) al crear o al marcar la herencia.
          if (this.form.usarMatriz && this.matriz && !yaHeredaba) {
            try {
              const copia = await copiarConfiguracionDeMatriz(this.matriz.id, res.empresa.id)
              if (copia.ok) showToast('Datos de la matriz aplicados a la nueva empresa', { type: 'success' })
              else showToast(copia.error, { type: 'warning' })
            } catch (err) {
              showToast('No se pudo copiar la matriz: ' + (err.message || err), { type: 'warning' })
            }
          }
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

    // ¿La empresa existe solo en este equipo? (pendiente de subir).
    // Es método y no computed: recibe la empresa como argumento.
    sinSubir(e) {
      const ids = empresasEnServidor()
      return !!(e && ids.length > 0 && !ids.includes(e.id))
    },

    // Marca/desmarca la empresa como matriz (solo Administrador).
    async alternarMatriz(e) {
      if (!this.puedeCrear) return
      const res = marcarEmpresaMatriz(e.id, !e.esMatriz, this.rolActual)
      if (!res.ok) {
        showToast(res.error, { type: 'error' })
        return
      }
      showToast(res.empresa.esMatriz
        ? `${res.empresa.nombre} es ahora la empresa matriz`
        : `Matriz desmarcada: ${res.empresa.nombre}`)
      marcarMatrizEnServidor(res.empresa.id, res.empresa.esMatriz)
      await this.cargar()
    },

    // Abre la matriz como empresa activa para editarla (plan de cuentas,
    // parámetros, conceptos...). Después se propaga a las hijas.
    abrirMatriz(e) {
      if (!this.puedeCrear) return
      const res = setEmpresaActiva(e.id)
      if (!res.ok) {
        showToast(res.error, { type: 'error' })
        return
      }
      this.empresaActivaId = e.id
      showToast(`Editando la matriz: ${e.nombre}. Al terminar, usa ↻ Aplicar a todas.`)
      this.$router.push({ name: 'dashboard' })
    },

    // Aplica la configuración de la matriz a TODAS sus hijas (solo Admin).
    aplicarATodas() {
      if (!this.puedeCrear || !this.matriz || !this.hijas.length) return
      this.modalMatrizTodas = true
    },
    cerrarModalMatrizTodas() {
      this.modalMatrizTodas = false
    },
    async aplicarATodasConfirmado() {
      if (!this.matriz) return
      this.guardando = true
      let ok = 0
      const fallos = []
      try {
        for (const h of this.hijas) {
          try {
            const r = await copiarConfiguracionDeMatriz(this.matriz.id, h.id)
            if (r.ok) ok++
            else fallos.push(`${h.nombre}: ${r.error}`)
          } catch (err) {
            fallos.push(`${h.nombre}: ${err.message || err}`)
          }
        }
        if (fallos.length) {
          showToast(`Aplicado a ${ok} empresa(s). Fallaron ${fallos.length}: ${fallos[0]}`, { type: 'warning' })
        } else {
          showToast(`Configuración de la matriz aplicada a ${ok} empresa(s)`, { type: 'success' })
        }
        this.modalMatrizTodas = false
      } finally {
        this.guardando = false
      }
    },

    // Aplica de nuevo la configuración de la matriz a una hija,
    // con confirmación (requisito: confirmación manual por empresa).
    actualizarDesdeMatriz(e) {
      if (!this.puedeCrear || !this.matriz) return
      this.empresaMatrizDestino = e
      this.modalMatriz = true
    },
    cerrarModalMatriz() {
      this.modalMatriz = false
      this.empresaMatrizDestino = null
    },
    async aplicarMatrizConfirmada() {
      if (!this.matriz || !this.empresaMatrizDestino) return
      const destino = this.empresaMatrizDestino
      this.guardando = true
      try {
        const copia = await copiarConfiguracionDeMatriz(this.matriz.id, destino.id)
        if (copia.ok) showToast(`Configuración de la matriz aplicada a ${destino.nombre}`, { type: 'success' })
        else showToast(copia.error, { type: 'error' })
        this.cerrarModalMatriz()
      } catch (err) {
        showToast('No se pudo aplicar la matriz: ' + (err.message || err), { type: 'error' })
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
    eliminarEmpresaConfirmada() {
      if (!this.empresaEliminar) return
      const id = this.empresaEliminar.id
      const activa = id === this.empresaActivaId
      const otras = this.empresas.filter((e) => e.id !== id)
      if (activa) {
        // La empresa activa no se puede borrar directamente: si hay
        // otra, se cambia la activa y se elimina; si es la única, se
        // avisa claro (la app necesita al menos una).
        if (!otras.length) {
          showToast('No puedes eliminar la única empresa', { type: 'error' })
          this.cerrarModalEliminar()
          return
        }
        setEmpresaActiva(otras[0].id)
        this.empresaActivaId = otras[0].id
      }
      const res = eliminarEmpresa(id, this.rolActual)
      if (res.ok) {
        // El modal promete borrar los datos locales: se borra la base
        // IndexedDB de esa empresa (si no está en uso en otra pestaña).
        borrarBaseDeEmpresa(id).then((borrado) => {
          if (!borrado.ok && borrado.error) {
            showToast('Empresa eliminada, pero su base local no se pudo borrar: ' + borrado.error, { type: 'warning' })
          }
        })
        showToast(activa ? `Empresa eliminada. Activa ahora: ${otras[0].nombre}` : 'Empresa eliminada')
        eliminarDelServidor(id)
        this.cerrarModalEliminar()
        this.cargar()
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
.badge-matriz {
  background: #7c3aed;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  padding: 3px 8px;
  border-radius: 10px;
}
.badge-hija {
  background: #0f766e;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  padding: 3px 8px;
  border-radius: 10px;
}
.badge-pendiente {
  background: #f59e0b;
  color: #1f2937;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 10px;
}
.resumen-empresas {
  font-size: 0.82rem;
  color: var(--text-secondary);
  margin: 2px 0 10px;
}
.check-line {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  text-transform: none;
}
.check-line input { width: auto; }

.lista-hijas {
  margin: 6px 0 10px 18px;
  font-size: 0.9rem;
  color: var(--text-secondary);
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