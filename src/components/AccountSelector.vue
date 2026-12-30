<template>
  <div class="acct-selector">
    <!-- Un solo campo: cerrado es el botón con la cuenta elegida;
         al abrirlo, el mismo campo se convierte en el buscador y la
         lista cae debajo (no se duplica la caja de búsqueda). -->
    <button v-if="!open" type="button" class="acct-btn" @click="alternar">
      <template v-if="seleccionada">
        <span class="mono">{{ seleccionada.codigo }}</span>
        <span class="acct-name">{{ seleccionada.nombre }}</span>
      </template>
      <template v-else>
        <span class="acct-placeholder">{{ placeholder || 'Seleccionar cuenta contable…' }}</span>
      </template>
      <span class="chev">&#9662;</span>
    </button>
    <input
      v-else
      ref="buscador"
      v-model="buscador"
      class="acct-btn acct-input"
      type="search"
      :placeholder="placeholder || 'Buscar código o nombre…'"
      @keydown.enter.prevent="elegirPrimera"
    />

    <div v-if="open" class="acct-pop">
      <div class="acct-list">
        <button
          v-for="c in resultados"
          :key="c.codigo"
          type="button"
          class="acct-item"
          :class="{ 'is-mov': c.esMovimiento }"
          @click="elegir(c)"
        >
          <span class="mono acct-code">{{ c.codigo }}</span>
          <span class="acct-name" :style="{ paddingLeft: ((c.nivel - 1) * 10) + 'px' }">{{ c.nombre }}</span>
        </button>
        <p v-if="!resultados.length" class="acct-empty">Sin coincidencias</p>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AccountSelector',
  props: {
    modelValue: { type: String, default: '' },
    cuentas: { type: Array, default: () => [] },
    placeholder: { type: String, default: '' },
    soloMovimiento: { type: Boolean, default: false },
    limite: { type: Number, default: 40 }
  },
  emits: ['update:modelValue', 'select'],
  data() {
    return { open: false, buscador: '', yo: 'acct-' + Math.random().toString(36).slice(2) }
  },
  mounted() {
    // Un solo selector abierto a la vez: si se abre otro (o se hace
    // clic afuera, o se pulsa Esc), este se cierra. Sin esto, dos
    // popups quedan encimados uno sobre el otro.
    this._alCerrar = (e) => {
      if (this.open && e.detail !== this.yo) this.cerrar()
    }
    this._alHacerClicFuera = (e) => {
      if (this.open && this.$el && !this.$el.contains(e.target)) this.cerrar()
    }
    this._alEsc = (e) => {
      if (this.open && e.key === 'Escape') this.cerrar()
    }
    window.addEventListener('dualledger:acct-abrir', this._alCerrar)
    document.addEventListener('click', this._alHacerClicFuera, true)
    document.addEventListener('keydown', this._alEsc)
  },
  beforeUnmount() {
    window.removeEventListener('dualledger:acct-abrir', this._alCerrar)
    document.removeEventListener('click', this._alHacerClicFuera, true)
    document.removeEventListener('keydown', this._alEsc)
  },
  computed: {
    seleccionada() {
      return this.cuentas.find(c => c.codigo === this.modelValue) || null
    },
    resultados() {
      const f = this.buscador.trim().toLowerCase()
      let lista = this.cuentas
      if (this.soloMovimiento) lista = lista.filter(c => c.esMovimiento)
      if (f) {
        // Orden: primero las cuentas cuyo CÓDIGO empieza por lo
        // escrito (escribir "2" muestra 2.1.1… antes que 1.1.2…),
        // luego las que traen el código en medio y al final las
        // que coinciden por nombre.
        const empieza = []
        const enMedio = []
        const porNombre = []
        for (const c of lista) {
          const cod = String(c.codigo).toLowerCase()
          if (cod.startsWith(f)) empieza.push(c)
          else if (cod.includes(f)) enMedio.push(c)
          else if (String(c.nombre).toLowerCase().includes(f)) porNombre.push(c)
        }
        lista = empieza.concat(enMedio, porNombre)
      }
      return lista.slice(0, this.limite)
    }
  },
  methods: {
    alternar() {
      if (this.open) {
        this.cerrar()
        return
      }
      // Avisa a los demás selectores que se cierren antes de abrirse.
      window.dispatchEvent(new CustomEvent('dualledger:acct-abrir', { detail: this.yo }))
      this.open = true
      this.buscador = ''
      // El campo que acaba de abrirse queda listo para escribir.
      this.$nextTick(() => {
        const caja = this.$refs.buscador
        if (caja && caja.focus) caja.focus()
      })
    },
    cerrar() {
      this.open = false
      this.buscador = ''
    },
    // Enter en el buscador elige la primera coincidencia.
    elegirPrimera() {
      if (this.resultados.length) this.elegir(this.resultados[0])
    },
    elegir(c) {
      this.$emit('update:modelValue', c.codigo)
      this.$emit('select', c)
      this.cerrar()
    }
  }
}
</script>

<style scoped>
.acct-selector { position: relative; }

.acct-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text);
  padding: 8px 10px;
  font-size: 0.82rem;
  cursor: pointer;
  text-align: left;
}

.acct-btn:hover { border-color: var(--primary); }

.acct-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
.acct-placeholder { color: var(--text-secondary); flex: 1; }
.chev { color: var(--text-secondary); font-size: 0.7rem; }

.acct-pop {
  position: absolute;
  z-index: 20;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: var(--shadow);
  padding: 8px;
}

/* El campo abierto conserva la apariencia del botón: un solo
   elemento visual para buscar y para elegir. */
.acct-btn.acct-input {
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;
  font-family: inherit;
}
.acct-btn.acct-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 2px rgba(var(--primary-rgb), 0.2);
}
.acct-btn.acct-input::placeholder { color: var(--text-secondary); }
.acct-btn.acct-input::-webkit-search-cancel-button { cursor: pointer; }

.acct-list { max-height: 220px; overflow-y: auto; }

.acct-item {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--text);
  padding: 6px 8px;
  font-size: 0.8rem;
  cursor: pointer;
  text-align: left;
}

.acct-item:hover { background: rgba(var(--primary-rgb), 0.08); }
.acct-item .acct-code { white-space: nowrap; opacity: 0.8; }
.acct-empty { color: var(--text-secondary); font-size: 0.78rem; padding: 8px; text-align: center; }

.mono { font-family: 'Consolas', 'Menlo', monospace; }
</style>