<template>
  <div class="modulo-view">
    <div class="section-header">
      <div>
        <h2>&#9889; Inteligencia Artificial (OCR)</h2>
        <p class="section-sub">
          Clave que usa el OCR para leer facturas e imágenes con IA (Gemini o NVIDIA)
        </p>
      </div>
      <div class="header-actions">
        <span class="header-note">{{ estadoNota }}</span>
      </div>
    </div>

    <!-- El formulario completo (antes vivía arriba de todas las pantallas) -->
    <ApiKeySetup :pagina="true" />

    <section class="card info-card">
      <h3>&#128161; ¿Qué pasa si no hay clave?</h3>
      <p>
        La aplicación sigue funcionando, pero el OCR cae al reconocimiento
        <b>local (Tesseract)</b>: es más lento y menos preciso que la IA. Con la
        clave configurada y probada, las facturas se leen con IA y el resultado
        se guarda en esta computadora (navegador).
      </p>
      <p class="info-nota">
        Cada computadora guarda su propia clave: si trabajan varias personas,
        cada una debe configurar la suya aquí.
      </p>
    </section>
  </div>
</template>

<script>
import ApiKeySetup from './ApiKeySetup.vue'
import { hasApiKey, iaProbada } from '../utils/apiKey.js'

export default {
  name: 'ConfigIaView',
  components: { ApiKeySetup },
  data() {
    return { tick: 0 }
  },
  computed: {
    estadoNota() {
      // tick se incrementa al cambiar la clave (evento de apiKey.js)
      // para que la nota se actualice sin salir de la pantalla.
      void this.tick
      try {
        if (!hasApiKey()) return 'Sin clave configurada'
        return iaProbada() ? 'Clave configurada y probada' : 'Clave guardada · falta probar'
      } catch {
        return 'Sin clave configurada'
      }
    }
  },
  mounted() {
    window.addEventListener('dualledger:ia-estado', this.actualizar)
  },
  beforeUnmount() {
    window.removeEventListener('dualledger:ia-estado', this.actualizar)
  },
  methods: {
    actualizar() {
      this.tick++
    }
  }
}
</script>

<style scoped>
.info-card {
  margin-top: 16px;
  padding: 16px 18px;
}
.info-card h3 { margin: 0 0 8px; font-size: 0.95rem; color: var(--text); }
.info-card p { margin: 0 0 8px; font-size: 0.85rem; color: var(--text-secondary); line-height: 1.55; }
.info-nota { margin-bottom: 0 !important; }
</style>
