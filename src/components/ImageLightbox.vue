<template>
  <div v-if="src" class="lightbox-overlay" role="dialog" aria-modal="true" @click="$emit('close')">
    <button class="lightbox-cerrar" type="button" title="Cerrar" @click.stop="$emit('close')">&#10005;</button>
    <img :src="src" :alt="alt" class="lightbox-img" @click.stop />
    <p class="lightbox-ayuda">Haz clic fuera de la imagen o pulsa Esc para cerrar</p>
  </div>
</template>

<script>
// Visor de imagen en pantalla completa (punto 12): se abre con el clic
// en la miniatura y se cierra con Esc, con el botón ✕ o pulsando fuera.
export default {
  name: 'ImageLightbox',
  props: {
    src: { type: String, default: '' },
    alt: { type: String, default: 'Imagen ampliada' }
  },
  emits: ['close'],
  mounted() {
    window.addEventListener('keydown', this.onKeydown)
  },
  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeydown)
  },
  methods: {
    onKeydown(e) {
      if (this.src && e.key === 'Escape') this.$emit('close')
    }
  }
}
</script>

<style scoped>
.lightbox-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 18, 26, 0.88);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  z-index: 1300;
  padding: 24px;
  cursor: zoom-out;
}

.lightbox-img {
  max-width: min(96vw, 1400px);
  max-height: 84vh;
  object-fit: contain;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.45);
  cursor: default;
}

.lightbox-cerrar {
  position: absolute;
  top: 14px;
  right: 16px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
}

.lightbox-cerrar:hover {
  background: rgba(255, 255, 255, 0.28);
}

.lightbox-ayuda {
  margin: 0;
  color: rgba(255, 255, 255, 0.75);
  font-size: 0.8rem;
}
</style>
