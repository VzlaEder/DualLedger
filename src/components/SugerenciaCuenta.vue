<template>
  <div v-if="sugerencia" class="sugerencia" :class="{ debil: sugerencia.debil }">
    <div class="sugerencia-fila">
      <span class="chip">💡 Sugerencia</span>

      <button
        class="cuenta"
        type="button"
        title="Usar esta cuenta"
        @click="$emit('aplicar')"
      >
        <span class="mono">{{ sugerencia.codigo }}</span>
        <span class="nombre">{{ nombreCuenta }}</span>
      </button>

      <span class="badge" :class="sugerencia.origen">
        {{ sugerencia.etiqueta }} · {{ porcentaje }}%
      </span>
    </div>

    <p class="explicacion">
      <span class="regla">regla: {{ ambitoLabel }}</span>
      — {{ sugerencia.explicacion }}
      <strong v-if="sugerencia.debil" class="debil"> (sugerencia débil)</strong>
    </p>

    <div class="acciones">
      <button class="btn btn-primary" type="button" @click="$emit('aplicar')">Usar</button>
      <button class="btn" type="button" @click="$emit('descartar')">Descartar</button>
    </div>
  </div>
</template>

<script>
import { AMBITOS } from '../services/motorReglas.js'

// Chip de sugerencia de cuenta (§8.3): código + nombre, % de
// confianza, explicación de la regla que la produjo y las
// acciones *Usar* / *Descartar*.
export default {
  name: 'SugerenciaCuenta',
  props: {
    sugerencia: { type: Object, default: null },
    cuentas: { type: Array, default: () => [] }
  },
  emits: ['aplicar', 'descartar'],
  computed: {
    nombreCuenta() {
      const cod = this.sugerencia && this.sugerencia.codigo
      const c = (this.cuentas || []).find((x) => x.codigo === cod)
      return c ? c.nombre : ''
    },
    porcentaje() {
      return Math.round((this.sugerencia.confianza || 0) * 100)
    },
    ambitoLabel() {
      const meta = AMBITOS.find((a) => a.ambito === this.sugerencia.ambito)
      return meta ? meta.etiqueta.toLowerCase() : this.sugerencia.ambito
    }
  }
}
</script>

<style scoped>
.sugerencia {
  border: 1px solid var(--border, #d7dde5);
  border-left: 3px solid var(--accent, #0f766e);
  border-radius: 6px;
  padding: 8px 10px;
  background: color-mix(in srgb, var(--accent, #0f766e) 6%, transparent);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sugerencia.debil {
  border-left-color: #d97706;
  background: color-mix(in srgb, #d97706 8%, transparent);
}
.sugerencia-fila {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.chip {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--accent, #0f766e);
}
.cuenta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px dashed var(--border, #d7dde5);
  background: var(--surface, #fff);
  border-radius: 4px;
  padding: 3px 8px;
  cursor: pointer;
  font: inherit;
}
.cuenta:hover { border-style: solid; border-color: var(--accent, #0f766e); }
.cuenta .nombre { font-size: 0.82rem; }
.badge {
  font-size: 0.7rem;
  font-weight: 700;
  border-radius: 999px;
  padding: 2px 8px;
  background: #e5e7eb;
  color: #111827;
}
.badge.config { background: #dbeafe; color: #1d4ed8; }
.badge.aprendida { background: #dcfce7; color: #15803d; }
.explicacion { margin: 0; font-size: 0.75rem; color: var(--text-secondary, #555); }
.explicacion .regla { font-weight: 700; color: var(--text, #222); }
.debil { color: #b45309; }
.acciones { display: flex; gap: 6px; }
</style>
