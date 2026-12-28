<template>
  <div class="api-key-setup">
    <div class="setup-card" v-if="pagina || !configured || showSettings">
      <div class="setup-row">
        <span class="setup-label">&#9889; API OCR</span>
        <select v-model="provider" class="provider-select" @change="onProviderChange">
          <option value="gemini">Gemini</option>
          <option value="nvidia">NVIDIA (Nemotron)</option>
        </select>
        <input
          v-model="keyInput"
          :type="showKey ? 'text' : 'password'"
          :placeholder="provider === 'nvidia' ? 'nvapi-...' : 'AIza... o AQ...'"
          class="key-input"
          @keyup.enter="saveKey"
        />
        <button class="toggle-visibility" @click="showKey = !showKey" type="button" title="Mostrar/ocultar">
          {{ showKey ? '&#128065;' : '&#128064;' }}
        </button>
        <button class="btn btn-primary" @click="saveKey" :disabled="!keyInput.trim()">
          Guardar
        </button>
        <button class="btn btn-text" @click="testKey" :disabled="!keyInput.trim() || testing">
          {{ testing ? 'Probando...' : 'Probar' }}
        </button>
        <button v-if="configured && !pagina" class="btn btn-text" @click="closeSettings">
          Cerrar
        </button>
      </div>

      <div v-if="testResult" class="test-result" :class="testResult.ok ? 'ok' : 'bad'">
        <span :class="testResult.ok ? 'engine-dot gemini' : 'engine-dot red'"></span>
        {{ testResult.message }}
      </div>

      <p v-if="testing && !testResult" class="probando">
        &#8987; Probando la clave con la IA…
      </p>

      <details class="help-details">
        <summary>&#10067; Cómo obtener la clave</summary>
        <ol class="help-list" v-if="provider === 'gemini'">
          <li>Entra a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> e inicia sesión.</li>
          <li>Copia la clave (empieza con "AIza..." o "AQ.").</li>
          <li>Pégala arriba y guarda. Gratis: 1500 requests/día.</li>
        </ol>
        <ol class="help-list" v-else>
          <li>Entra a <a href="https://build.nvidia.com/" target="_blank" rel="noopener">NVIDIA Build</a> e inicia sesión.</li>
          <li>Genera una API key (empieza con "nvapi-...").</li>
          <li>Pégala arriba y guarda. Se usa el modelo <code>nvidia/nemotron-3-nano-omni-30b-a3b-reasoning</code>.</li>
        </ol>
      </details>

      <p v-if="error" class="error-msg">{{ error }}</p>
    </div>

    <div class="engine-badge" v-else>
      <span class="engine-dot" :class="provider"></span>
      <span class="engine-label">{{ provider === 'nvidia' ? 'NVIDIA AI activo' : 'Gemini AI activo' }}</span>
      <button class="settings-btn" @click="openSettings" title="Configurar API key">&#9881;</button>
    </div>
  </div>
</template>

<script>
import { setApiKey, hasApiKey, getApiKey, getAiProvider, setAiProvider, marcarIaProbada } from '../utils/apiKey'
import { guardarClaveOcrEnServidor } from '../utils/ocrRemoto'
import { testCredential as testGemini } from '../utils/gemini'
import { testCredential as testNvidia } from '../utils/nvidia'
import { showToast } from '../utils/dialog'

export default {
  name: 'ApiKeySetup',
  // pagina: el formulario se muestra siempre (vista de Configuración →
  // IA). Sin esa prop, el componente decide: tarjeta si falta la clave
  // o si se pidió ajustar; chapa de estado si ya está configurada.
  // ia-resuelta: la clave quedó guardada Y probada (el modal de
  // Herramientas se cierra al recibirla).
  emits: ['key-saved', 'ia-resuelta'],
  props: {
    pagina: { type: Boolean, default: false }
  },
  data() {
    const provider = getAiProvider()
    return {
      provider,
      keyInput: getApiKey(provider),
      showKey: false,
      showSettings: false,
      configured: hasApiKey(provider),
      error: '',
      testing: false,
      testResult: null
    }
  },
  methods: {
    onProviderChange() {
      setAiProvider(this.provider)
      this.keyInput = getApiKey(this.provider)
      this.configured = hasApiKey(this.provider)
      this.testResult = null
      this.error = ''
      this.$emit('key-saved')
    },
    saveKey() {
      this.error = ''
      this.testResult = null
      const key = this.keyInput.trim()
      if (!key) { this.error = 'Ingresa una API key válida'; return }
      if (this.provider === 'gemini' && !key.startsWith('AIza') && !key.startsWith('AQ.')) {
        this.error = 'Formato no reconocido. Las claves de Gemini empiezan con "AIza" o "AQ."'
        return
      }
      if (this.provider === 'nvidia' && !/^nvapi[-_]/i.test(key)) {
        this.error = 'Formato no reconocido. Las claves de NVIDIA empiezan con "nvapi-".'
        return
      }
      setAiProvider(this.provider)
      setApiKey(key, this.provider)
      this.configured = true
      this.showSettings = false
      this.$emit('key-saved')
      // Guardar también prueba la clave: si está bien, el modal se
      // cierra solo (ia-resuelta); si está mal, queda abierto con el
      // error para corregirla.
      this.guardarYProbar()
    },
    async guardarYProbar() {
      const ok = await this.testKey()
      if (ok) this.$emit('ia-resuelta')
    },
    async testKey() {
      this.error = ''
      const key = this.keyInput.trim()
      if (!key) return false
      this.testing = true
      this.testResult = null
      try {
        this.testResult = this.provider === 'nvidia' ? await testNvidia(key) : await testGemini(key)
        const ok = !!(this.testResult && this.testResult.ok)
        // La clave queda también en el SERVIDOR (por usuario), para
        // que siga al salir de la sesión o al entrar desde otra
        // computadora. Silenciosa: si no hay conexión sigue viva
        // en este equipo y se sube en el próximo guardado.
        guardarClaveOcrEnServidor({ clave: key, proveedor: this.provider, probada: ok })
        // Prueba OK: queda registrada para que el aviso de inicio de
        // sesión no insista con una clave que ya funcionó.
        if (ok) {
          marcarIaProbada(this.provider)
          showToast('Clave probada: la IA ya está lista para el OCR', { type: 'success' })
        }
        return ok
      } catch (e) {
        this.testResult = { ok: false, message: e.message || 'Error inesperado' }
        return false
      } finally {
        this.testing = false
      }
    },
    openSettings() {
      this.keyInput = getApiKey(this.provider)
      this.showSettings = true
    },
    closeSettings() {
      this.showSettings = false
      this.testResult = null
      this.error = ''
    }
  }
}
</script>

<style scoped>
.api-key-setup { margin-bottom: 6px; }
.setup-card {
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 8px 10px;
  border-left: 4px solid var(--accent);
}
.setup-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.setup-label { font-size: 0.8rem; font-weight: 700; color: var(--text); white-space: nowrap; }
.provider-select {
  padding: 6px 8px;
  border: 2px solid var(--border);
  border-radius: 8px;
  font-size: 0.8rem;
  background: var(--background);
  color: var(--text);
}
.key-input {
  flex: 1; min-width: 180px; padding: 6px 8px; border: 2px solid var(--border);
  border-radius: 8px; font-size: 0.82rem; font-family: monospace; background: var(--background); transition: border-color 0.2s;
}
.key-input:focus { outline: none; border-color: var(--primary); }
.toggle-visibility { padding: 6px 8px; border: 2px solid var(--border); border-radius: 8px; background: var(--surface); cursor: pointer; font-size: 0.85rem; flex-shrink: 0; }
.btn { padding: 7px 12px; border: none; border-radius: 8px; font-size: 0.8rem; font-weight: 600; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
.btn-primary { background: linear-gradient(135deg, var(--primary), var(--primary-light)); color: white; }
.btn-primary:hover { opacity: 0.9; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-text { background: transparent; color: var(--text-secondary); }
.help-details { margin-top: 4px; font-size: 0.75rem; color: var(--text-secondary); }
.help-details summary { cursor: pointer; font-weight: 600; color: var(--primary); }
.help-list { margin: 6px 0 0; padding-left: 18px; line-height: 1.5; }
.error-msg { color: var(--error); font-size: 0.8rem; margin-top: 8px; text-align: center; }
.engine-badge { display: inline-flex; align-items: center; gap: 8px; background: var(--badge-strong); border: 2px solid var(--success); padding: 5px 14px; border-radius: 20px; font-size: 0.78rem; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2); }
.engine-dot { width: 8px; height: 8px; border-radius: 50%; }
.engine-dot.gemini, .engine-dot.nvidia { background: var(--success); animation: pulse-dot 2s infinite; }
.engine-dot.red { background: var(--error); }
.test-result { display: flex; align-items: center; gap: 8px; margin-top: 8px; padding: 8px 10px; border-radius: 6px; font-size: 0.8rem; background: var(--surface); border: 1px solid var(--border); }
.test-result.ok { border-color: rgba(var(--success-rgb), 0.4); color: var(--success); }
.test-result.bad { border-color: rgba(198, 40, 40, 0.4); color: var(--error); }
.probando { font-size: 0.78rem; color: var(--text-secondary); margin-top: 8px; }
@keyframes pulse-dot { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
.engine-label { color: var(--success); font-weight: 700; }
.settings-btn { background: none; border: none; cursor: pointer; font-size: 1rem; color: var(--badge-text); opacity: 0.8; transition: opacity 0.2s; }
.settings-btn:hover { opacity: 1; }
@media (max-width: 600px) {
  .key-input { min-width: 0; width: 100%; }
  .setup-label { white-space: normal; }
  .btn { padding: 10px 14px; }
}
</style>
