<template>
  <router-view />
  <!-- Hosts de diálogos y avisos a nivel de raíz: /login y /empresa
       viven FUERA de AppShell y, si se montaran sólo dentro, cualquier
       showToast/showConfirm/showChoice de esas pantallas moriría en
       silencio (el usuario pulsaba "Crear" y no veía nada). -->
  <DialogHost />
  <ToastHost />
</template>

<script>
import DialogHost from './components/DialogHost.vue'
import ToastHost from './components/ToastHost.vue'

export default {
  name: 'App',
  components: { DialogHost, ToastHost }
}
</script>
