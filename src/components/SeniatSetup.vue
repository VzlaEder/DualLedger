<template>
  <div class="seniat-panel">
    <p class="modal-subtitle">
      La API es un servicio independiente del frontend (en producción, Cloudflare
      Workers + PostgreSQL). Se usa para rellenar la razón social, % de contribución
      y condición de cada RIF. API configurada: <code>{{ effectiveBase }}</code>
    </p>

    <div class="status-box" v-if="status">
      <div class="status-line-info">
        <span :class="['dot', status.ok ? 'dot-ok' : 'dot-err']"></span>
        <strong>{{ status.ok ? 'API disponible' : 'API no disponible' }}</strong>
      </div>
      <p class="status-detail" v-if="status.ok">
        {{ status.service }} — PostgreSQL:
        <strong :class="status.postgres ? 'text-ok' : 'text-warn'">
          {{ status.postgres ? 'Conectado' : 'Deshabilitado' }}
        </strong>
      </p>
      <p class="status-detail" v-else>{{ status.error }}</p>
    </div>

    <div class="field">
      <label>URL de la API (opcional)</label>
      <input v-model="urlOverride" type="text" placeholder="Vacío = API configurada de la app" />
      <small>
        Déjalo vacío para usar la API configurada de la app
        (<code>{{ effectiveBase }}</code>). Rellénalo solo si quieres apuntar a otra API,
        p. ej. <code>https://api.midominio.com</code>.
      </small>
    </div>

    <div class="btn-row">
      <button class="btn btn-primary" @click="testConnection" :disabled="busy">
        {{ busy ? 'Comprobando...' : 'Probar conexión' }}
      </button>
      <button class="btn btn-outline" @click="saveOverride" :disabled="busy">
        Guardar URL
      </button>
      <button
        v-if="hasOverride"
        class="btn btn-text"
        @click="resetToLocal"
        :disabled="busy"
      >
        Restablecer a /api
      </button>
    </div>

    <hr class="section-divider" />

    <h4 class="section-title">Configuración del SENIAT</h4>
    <p class="modal-subtitle">
      Si el SENIAT cambia de dominio, actualiza la <strong>URL base</strong> aquí.
      Las rutas de captcha y de consulta se construyen automáticamente.
      Valor actual: <code>{{ seniatConfig.baseUrl }}</code>
    </p>

    <div class="field">
      <label>URL Base del SENIAT</label>
      <input v-model="seniatBaseUrl" type="url" placeholder="https://apicontri.seniat.gob.ve" />
      <small>Solo la raíz del dominio de la API (p. ej. <code>https://apicontri.seniat.gob.ve</code>). Sin barra final.</small>
    </div>

    <div class="btn-row">
      <button class="btn btn-primary" @click="saveSeniatConfig" :disabled="busy">
        {{ busy ? 'Guardando...' : 'Guardar URL base' }}
      </button>
      <button class="btn btn-outline" @click="resetSeniatConfig" :disabled="busy">
        Restablecer por defecto
      </button>
    </div>

    <div v-if="error" class="error-box">&#9888; {{ error }}</div>
    <div v-if="success" class="success-box">✓ {{ success }}</div>
  </div>
</template>

<script>
import { getApiUrl, setApiUrl, clearApiUrl, getSeniatConfig, buildSeniatConfig, normalizeSeniatBaseUrl, setSeniatConfigCache, clearSeniatConfigCache } from '../utils/settings.js'
import { cargarSeniatConfig, guardarSeniatConfig } from '../services/parametros.js'
import * as parametrosSvc from '../services/parametros.js'
import { showToast } from '../utils/dialog.js'
import { agregarPendiente } from '../stores/maestrosDb.js'
import { postJson, resolveApiBase } from '../utils/api.js'

const LOCAL_PROXY = '/api'

export default {
  name: 'SeniatSetup',
  data() {
    return {
      busy: false,
      urlOverride: getApiUrl() || '',
      seniatBaseUrl: getSeniatConfig().baseUrl,
      status: null,
      error: '',
      success: ''
    }
  },
  computed: {
    effectiveBase() {
      const escrita = this.urlOverride.trim().replace(/\/+$/, '')
      // Sin override: la misma base que usa el resto de la app
      // (VITE_API_URL del build > /api). Antes caía siempre a '/api' del
      // propio front y en producción respondía el index.html.
      return (escrita || resolveApiBase() || LOCAL_PROXY).replace(/\/+$/, '')
    },
    hasOverride() {
      return !!getApiUrl()
    },
    seniatConfig() {
      // Se deriva todo de la URL base que esté escribiendo el usuario.
      return buildSeniatConfig({ baseUrl: this.seniatBaseUrl })
    }
  },
  async mounted() {
    await this.cargarSeniatConfig()
  },
  methods: {
    async cargarSeniatConfig() {
      try {
        const config = await cargarSeniatConfig()
        // Los dominios viejos (BuscaRif.jsp) ya no son la API: aquí
        // se muestra la URL que realmente se va a usar.
        this.seniatBaseUrl = normalizeSeniatBaseUrl(config.baseUrl)
        setSeniatConfigCache(config)
      } catch (e) {
        console.warn('[SeniatSetup] Error cargando config:', e)
      }
    },
    async testConnection() {
      this.error = ''
      this.success = ''
      this.status = null
      this.busy = true
      try {
        const base = this.effectiveBase
        const res = await fetch(`${base}/`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        this.status = {
          ok: true,
          url: base,
          service: data.service || base,
          postgres: !!data.postgres
        }
      } catch (e) {
        this.status = {
          ok: false,
          url: this.effectiveBase,
          error: `${(e && e.message) || 'No se pudo conectar con la API'} (${this.effectiveBase})`
        }
      } finally {
        this.busy = false
      }
    },
    saveOverride() {
      this.error = ''
      this.success = ''
      setApiUrl(this.urlOverride)
      this.status = null
    },
    resetToLocal() {
      this.error = ''
      this.success = ''
      clearApiUrl()
      this.urlOverride = ''
      this.status = null
    },
    async saveSeniatConfig() {
      this.error = ''
      this.success = ''
      this.busy = true
      try {
        // Solo se guarda la URL base: las rutas de la API se derivan
        // de ella (buildSeniatConfig) y viajan al back en X-Seniat-*.
        const config = buildSeniatConfig({ baseUrl: this.seniatBaseUrl })
        await guardarSeniatConfig({ baseUrl: config.baseUrl, userAgent: config.userAgent })
        setSeniatConfigCache(config)
        this.seniatBaseUrl = config.baseUrl
        this.success = 'Configuración SENIAT guardada para esta empresa.'
        showToast('Configuración SENIAT guardada', { type: 'success' })
        // Sincronizar en background (no bloquea la UI)
        this.sincronizarSeniat()
      } catch (e) {
        this.error = 'Error guardando: ' + (e.message || e)
      } finally {
        this.busy = false
      }
    },
    async sincronizarSeniat() {
      try {
        // Cargar parámetros actuales para incluirlos en el sync
        const parametros = await parametrosSvc.cargarParametros()
        const seniatConfig = await parametrosSvc.cargarSeniatConfig()
        const payload = {
          parametros: parametrosSvc.parametrosAArray(parametros),
          seniatConfig: parametrosSvc.seniatConfigAArray(seniatConfig)
        }
        const res = await postJson('/parametros/sync', payload)
        showToast(`SENIAT sincronizado (${res.inserted || 0} nuevos, ${res.updated || 0} actualizados)`, { type: 'success' })
      } catch {
        // Si falla, se queda en cola para reintento automático
        const parametros = await parametrosSvc.cargarParametros()
        const seniatConfig = await parametrosSvc.cargarSeniatConfig()
        await agregarPendiente('parametros', {
          parametros: parametrosSvc.parametrosAArray(parametros),
          seniatConfig: parametrosSvc.seniatConfigAArray(seniatConfig)
        }, { motivo: 'sync_seniat' })
        showToast('SENIAT guardado localmente; se sincronizará cuando haya conexión', { type: 'warning' })
      }
    },
    async resetSeniatConfig() {
      this.error = ''
      this.success = ''
      this.busy = true
      try {
        // Guardar config vacía para que use defaults
        await guardarSeniatConfig({})
        clearSeniatConfigCache()
        const defaults = await cargarSeniatConfig()
        this.seniatBaseUrl = defaults.baseUrl
        setSeniatConfigCache(defaults)
        this.success = 'Valores por defecto restablecidos.'
        showToast('Configuración SENIAT restablecida', { type: 'info' })
      } catch (e) {
        this.error = 'Error: ' + (e.message || e)
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.seniat-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.modal-subtitle {
  font-size: 0.82rem;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.4;
}

.status-box {
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px;
  font-size: 0.8rem;
}

.status-line-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

.dot-ok { background: var(--success); }
.dot-err { background: var(--error); }

.status-detail {
  margin: 8px 0 0;
  color: var(--text-secondary);
  line-height: 1.4;
}

.text-ok { color: var(--success); }
.text-warn { color: var(--accent); }

.field {
  display: flex;
  flex-direction: column;
  margin-bottom: 6px;
}

.field label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.field input {
  padding: 9px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 0.85rem;
  background: var(--background);
  color: var(--text);
}

.field small {
  font-size: 0.72rem;
  color: var(--text-secondary);
  margin-top: 4px;
  line-height: 1.3;
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  padding: 10px 16px;
  border: none;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  flex: 1;
  background: linear-gradient(135deg, var(--primary), var(--primary-light));
  color: white;
}

.btn-primary:hover { opacity: 0.9; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-outline {
  background: transparent;
  color: var(--primary);
  border: 1px solid var(--primary);
}

.btn-outline:hover { background: rgba(var(--primary-rgb), 0.1); }

.btn-text {
  background: transparent;
  color: var(--error);
  font-size: 0.78rem;
}

.error-box {
  background: rgba(var(--error-rgb), 0.08);
  color: var(--error);
  border: 1px solid rgba(var(--error-rgb), 0.4);
  border-radius: 8px;
  padding: 10px;
  font-size: 0.82rem;
}

code {
  font-family: inherit;
}

.section-divider {
  border: none;
  border-top: 1px solid var(--border);
  margin: 14px 0 6px;
}

.section-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 8px;
}

.success-box {
  background: rgba(var(--success-rgb), 0.08);
  color: var(--success);
  border: 1px solid rgba(var(--success-rgb), 0.4);
  border-radius: 8px;
  padding: 10px;
  font-size: 0.82rem;
}
</style>