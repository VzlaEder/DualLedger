import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import { showToast } from './utils/dialog.js'
import { iniciarAutoSync } from './services/sync.js'
import { logout } from './utils/auth.js'

const app = createApp(App)
app.use(router)
app.mount('#app')

// Sesión rechazada por el servidor (JWT vencido o inválido):
// api.js limpia el storage y avisa aquí. logout() además reinicia
// el estado en memoria, si no el guard seguiría viendo al usuario
// como autenticado y rebotaría el redirect al login.
window.addEventListener('dualledger:sesion-expirada', () => {
  logout()
  if (router.currentRoute.value.path !== '/login') {
    // Aviso explícito: sin esto la app "desaparece" al login sin
    // decir por qué (se veía como un bug de la vista).
    showToast('Sesión expirada o inválida: vuelve a iniciar sesión.', {
      type: 'warning',
      duration: 4500
    })
    router.push({
      path: '/login',
      query: { redirect: router.currentRoute.value.fullPath }
    })
  }
})

// Vacía la cola de sincronización offline: al cargar, al volver
// la conexión y periódicamente mientras la app esté abierta.
iniciarAutoSync()

if (import.meta.env.PROD) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({
        immediate: true,
        onOfflineReady() {
          showToast('App lista para usar sin conexión', { type: 'success', duration: 4000 })
        },
        onRegisteredSW(_url, registration) {
          // Comprobacion periodica: en movil los despliegues nuevos llegan
          // por push del SW, no por el evento beforeinstallprompt.
          if (!registration) return
          setInterval(() => registration.update(), 60 * 60 * 1000)
        }
      })
    })
    .catch((err) => {
      // Sin toast: el usuario no acciona nada ante un fallo de SW;
      // se deja rastro en consola para diagnosticar (antes era silente).
      console.warn('[pwa] no se pudo registrar el service worker:', err)
    })
}
