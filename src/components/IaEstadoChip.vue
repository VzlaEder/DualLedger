<template>
  <button
    type="button"
    class="ia-chip"
    :class="estado"
    :title="titulo"
    @click="ir"
  >
    <span class="ia-dot"></span>
    {{ etiqueta }}
  </button>
</template>

<script>
import { hasApiKey, iaProbada } from '../utils/apiKey.js'

// Estado de la IA de OCR, visible en todas las pantallas (reemplaza al
// formulario que antes vivía arriba del contenido). Un clic lleva a
// Configuración → Inteligencia Artificial.
export default {
  name: 'IaEstadoChip',
  data() {
    return { ok: this.calcular() }
  },
  computed: {
    estado() {
      return this.ok ? 'ok' : 'falta'
    },
    etiqueta() {
      return this.ok ? 'IA activa' : 'IA sin configurar'
    },
    titulo() {
      return this.ok
        ? 'IA de OCR configurada y probada — toca para ver los detalles'
        : 'Falta la API de IA: toca para configurar'
    }
  },
  watch: {
    // Al volver de Configuración (u otra ruta) se relee el estado:
    // localStorage no es reactivo por sí solo.
    '$route.fullPath'() {
      this.ok = this.calcular()
    }
  },
  methods: {
    calcular() {
      try {
        return hasApiKey() && iaProbada()
      } catch {
        return false
      }
    },
    ir() {
      if (this.$route && this.$route.path === '/config/ia-ocr') return
      this.$router.push('/config/ia-ocr')
    }
  }
}
</script>

<style scoped>
.ia-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  border: 2px solid var(--border);
  background: var(--surface);
  color: var(--text-secondary);
  transition: filter 0.15s ease, transform 0.1s ease;
}
.ia-chip:hover { filter: brightness(1.08); transform: translateY(-1px); }
.ia-chip.ok { border-color: var(--success); color: var(--success); }
.ia-chip.falta { border-color: rgba(230, 150, 0, 0.55); color: #d99100; }
.ia-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.ia-chip.ok .ia-dot { animation: ia-pulse 2s infinite; }
@keyframes ia-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
</style>
