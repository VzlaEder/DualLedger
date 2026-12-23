<template>
  <div class="no-encontrada">
    <div class="codigo">404</div>
    <h2>Página no encontrada</h2>
    <p>La dirección <code>{{ $route.fullPath }}</code> no existe en la aplicación.</p>
    <button class="btn btn-primary" @click="$router.push({ name: 'dashboard' })">Ir al Dashboard</button>
  </div>
</template>

<script>
export default {
  name: 'NoEncontradaView'
}
</script>

<style scoped>
.no-encontrada {
  max-width: 520px;
  margin: 80px auto;
  text-align: center;
  color: var(--text-secondary);
}
.codigo {
  font-size: 3.4rem;
  font-weight: 800;
  color: var(--primary);
  line-height: 1;
}
h2 { color: var(--text); margin: 10px 0 6px; }
p { margin-bottom: 18px; }
code { background: rgba(255, 255, 255, 0.06); padding: 2px 6px; border-radius: 6px; }
</style>
