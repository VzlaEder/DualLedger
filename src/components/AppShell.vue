<template>
  <div class="app-container">
    <header class="app-header">
      <div class="header-top">
        <button
          class="menu-toggle"
          @click="toggleSidebar"
          title="Abrir menú de módulos"
          aria-label="Menú"
        >
          &#9776;
        </button>
        <div class="header-content">
          <div class="brand-row">
            <img :src="brandLogo" class="brand-logo" alt="DualLedger" />
            <div class="brand-text">
              <h1 class="app-title">DualLedger</h1>
              <p class="app-subtitle">Libro de Compras - Extractor de Datos</p>
            </div>
          </div>
        </div>
        <EmpresaSwitcher />
        <div class="header-actions">
          <button
            class="tools-toggle"
            @click="openHerramientas"
            title="Herramientas: servicio SENIAT, base de datos e IA (OCR)"
          >
            &#9881;
          </button>
          <button
            class="sound-toggle"
            @click="toggleSound"
            :title="soundOn ? 'Silenciar avisos' : 'Activar avisos'"
          >
            <svg v-if="soundOn" class="sound-icon" :class="{ solid: theme === 'dark' }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
            </svg>
            <svg v-else class="sound-icon" :class="{ solid: theme === 'dark' }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <line x1="23" y1="9" x2="17" y2="15"></line>
              <line x1="17" y1="9" x2="23" y2="15"></line>
            </svg>
          </button>
          <button
            class="theme-toggle"
            @click="toggleTheme"
            :title="theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
          >
            <svg v-if="theme === 'dark'" class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="5"></circle>
              <line x1="12" y1="1" x2="12" y2="3"></line>
              <line x1="12" y1="21" x2="12" y2="23"></line>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
              <line x1="1" y1="12" x2="3" y2="12"></line>
              <line x1="21" y1="12" x2="23" y2="12"></line>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
            </svg>
            <svg v-else class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
            </svg>
          </button>
          <button
            v-if="showInstall"
            class="install-btn"
            @click="installApp"
            title="Instalar app en este dispositivo"
          >
            <span class="install-icon">&#128228;</span><span class="install-label"> Instalar App</span>
          </button>
        </div>
      </div>
    </header>

    <div class="app-body">
      <div v-if="sidebarOpen" class="sidebar-backdrop" @click="closeSidebarMobile"></div>
      <aside class="sidebar" :class="{ open: sidebarOpen }">
        <nav class="sidebar-nav">
          <template v-for="m in visibleModules" :key="m.id">
            <button
              :class="['sidebar-module', { active: isActive(m) }]"
              @click="selectModule(m)"
            >
              <span class="mod-icon" v-html="m.icon"></span>
              <span class="mod-label">{{ m.label }}</span>
              <span v-if="m.children.length" class="mod-arrow" :class="{ open: expanded[m.id] }">&#9662;</span>
            </button>
            <div v-if="m.children.length" v-show="expanded[m.id]" class="sidebar-children">
              <button
                v-for="c in m.children"
                :key="c.id"
                :class="['sidebar-child', { active: isActive(m, c) }]"
                @click="selectChild(m, c)"
              >
                <span class="child-icon" v-html="c.icon"></span>
                {{ c.label }}
              </button>
            </div>
          </template>
        </nav>
        <div class="sidebar-footer">
          <div class="user-box">
            <!-- currentUser es null mientras la sesión expirada redirige al login:
                 sin este guard la plantilla crashea (username de null). -->
            <span class="user-avatar">{{ ((state.currentUser && state.currentUser.username) || '?').charAt(0).toUpperCase() }}</span>
            <div class="user-info">
              <span class="user-name">{{ (state.currentUser && state.currentUser.nombre) || '' }}</span>
              <span class="user-role">{{ (state.currentUser && state.currentUser.rol) || '' }}</span>
            </div>
            <button class="logout-btn" @click="doLogout" title="Cerrar sesión">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <main class="content-area">
        <!-- Estado de la IA de OCR (antes aquí vivía el formulario
             completo, que ahora está en Configuración → Inteligencia
             Artificial). Chapa compacta: no altera la altura fija del
             header ni el sidebar. -->
        <IaEstadoChip />
        <!-- key = empresa: al cambiar de empresa la vista se remonta
             y recarga sus datos desde la base de la empresa nueva. -->
        <router-view :key="empresaId" />
      </main>
    </div>

    <HerramientasModal
      ref="toolsRef"
      @open-data="openDataExplorer"
    />

    <div v-if="dataExplorerOpen" class="de-overlay">
      <div class="de-overlay-bar">
        <span class="de-overlay-title">&#128451; Base de datos — Explorador</span>
        <button class="de-overlay-close" @click="closeDataExplorer">&#10005; Cerrar</button>
      </div>
      <DataExplorer @open-tools="openHerramientas" />
    </div>

    <!-- DialogHost y ToastHost viven ahora en App.vue (raíz): /login y
         /empresa quedan fuera de AppShell y necesitan los mismos hosts. -->

    <!-- ===== Aviso de IA de OCR al iniciar sesión =====
         Si falta la clave (o nunca se probó) se pregunta antes de
         trabajar: "Continuar" cierra y "Configurar" lleva a la pantalla
         de la clave. No bloquea: sin clave la app sigue, pero con OCR
         local (más lento y menos preciso). -->
    <div
      v-if="modalIa"
      class="ia-aviso-fondo"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ia-aviso-titulo"
    >
      <div class="ia-aviso">
        <div class="ia-aviso-icono">&#9889;</div>
        <h3 id="ia-aviso-titulo">Falta la API de IA para el OCR</h3>
        <p>
          Sin esta clave, las facturas se leen con el OCR
          <b>local: más lento y menos preciso</b> que la IA. Puedes
          configurarla ahora o continuar y dejarla para cuando quieras
          (se encuentra en <b>Configuración → Inteligencia Artificial</b>).
        </p>
        <p v-if="!puedeConfigurarIa" class="ia-aviso-nota">
          Tu rol no tiene acceso a Configuración: pide al administrador
          que la configure.
        </p>
        <div class="ia-aviso-opciones">
          <button type="button" class="btn btn-ghost" @click="modalIa = false">
            Continuar
          </button>
          <button
            v-if="puedeConfigurarIa"
            type="button"
            class="btn btn-primary"
            @click="configurarIa"
          >
            Configurar
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import IaEstadoChip from './IaEstadoChip.vue'
import EmpresaSwitcher from './EmpresaSwitcher.vue'
import HerramientasModal from './HerramientasModal.vue'
import DataExplorer from './DataExplorer.vue'
import brandLogo from '../assets/logo/DualLedger.svg'
import { state, logout, canModulo } from '../utils/auth.js'
import { cargarPermisos } from '../services/rolesApi.js'
import { empresaActiva, subscribeEmpresas } from '../utils/empresa.js'
import { setSeniatConfigCache } from '../utils/settings.js'
import { cargarSeniatConfig } from '../services/parametros.js'
import { sincronizarEmpresas } from '../services/empresasApi.js'
import { iniciarSondeo } from '../services/tiempoReal.js'
import { showToast } from '../utils/dialog.js'
import { faltaConfigurarIa } from '../utils/apiKey.js'
import { isSoundEnabled, setSoundEnabled, unlockAudio, playCompletionSound } from '../utils/sound.js'

export default {
  name: 'AppShell',
  components: {
    IaEstadoChip,
    EmpresaSwitcher,
    HerramientasModal,
    DataExplorer
  },
  data() {
    return {
      brandLogo,
      state,
      // Clave de remount del router-view: cambia al cambiar de
      // empresa y con eso la vista recarga sus datos.
      empresaId: (empresaActiva() || {}).id || '',
      expanded: { dashboard: false, compras: false, contabilidad: false, config: false },
      modules: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: '&#128202;',
          path: '/',
          children: []
        },
        {
          id: 'compras',
          // Nombre visible: "Operaciones" (la operativa diaria de
          // compras/gastos). El id, la ruta y el módulo de permisos
          // siguen siendo 'compras' para no romper nada. Icono 🧾
          // (recibo): el carrito 🛒 queda solo en el Libro de Compras.
          label: 'Operaciones',
          icon: '&#129534;',
          children: [
            { id: 'procesar', label: 'Procesar', icon: '&#128203;', path: '/compras/procesar' },
            { id: 'articulos', label: 'Articulos', icon: '&#128230;', path: '/compras/articulos' },
            { id: 'proveedores', label: 'Proveedores', icon: '&#127981;', path: '/compras/proveedores' },
            { id: 'documentos-no-fiscales', label: 'Documentos no fiscales', icon: '&#128196;', path: '/compras/documentos-no-fiscales' },
            { id: 'compras-diarias', label: 'Compras diarias', icon: '&#128197;', path: '/compras/compras-diarias' },
            { id: 'relacion-gastos', label: 'Relación de gastos', icon: '&#128184;', path: '/compras/relacion-gastos' },
            { id: 'cxp', label: 'CxP', icon: '&#128179;', path: '/compras/cxp' },
            { id: 'activos-fijos', label: 'Activos Fijos', icon: '&#127970;', path: '/compras/activos-fijos' },
            { id: 'retenciones', label: 'Retenciones', icon: '&#128203;', path: '/compras/retenciones' },
            { id: 'retenciones-trabajadores', label: 'Retenciones (Trabajadores)', icon: '&#128101;', path: '/compras/retenciones-trabajadores' }
          ]
        },
        // El módulo "Ventas" ya no aparece en el menú: todo se procesa
        // desde Operaciones → Procesar (el diálogo obligatorio pregunta
        // Compra/Venta). La ruta /ventas/procesar sigue viva como
        // atajo directo (entra en modo Venta sin preguntar).
        {
          id: 'contabilidad',
          label: 'Contabilidad',
          icon: '&#128218;',
          children: [
            { id: 'plan-cuentas', label: 'Plan de Cuentas', icon: '&#128218;', path: '/contabilidad/plan-cuentas' },
            { id: 'libro-diario', label: 'Libro Diario', icon: '&#128214;', path: '/contabilidad/libro-diario' },
            { id: 'libro-compras', label: 'Libro de Compras', icon: '&#128722;', path: '/contabilidad/libro-compras' },
            { id: 'libro-ventas', label: 'Libro de Ventas', icon: '&#128176;', path: '/contabilidad/libro-ventas' },
            { id: 'contabilizar', label: 'Contabilizar', icon: '&#128203;', path: '/contabilizar/generar' },
            { id: 'exportacion', label: 'Exportación', icon: '&#128190;', path: '/exportacion/general' }
          ]
        },
        {
          id: 'nomina',
          label: 'Nómina',
          icon: '&#128187;',
          children: [
            { id: 'nomina-gestion', label: 'Gestión de Nómina', icon: '&#128187;', path: '/nomina/gestion' }
          ]
        },
        {
          id: 'config',
          label: 'Configuración',
          icon: '&#9881;',
          children: [
            { id: 'usuarios', label: 'Usuarios', icon: '&#128100;', path: '/config/usuarios' },
            { id: 'roles', label: 'Roles', icon: '&#128273;', path: '/config/roles' },
            { id: 'ia-ocr', label: 'Inteligencia Artificial', icon: '&#9889;', path: '/config/ia-ocr' }
          ]
        }
      ],
      sidebarOpen: false,
      dataExplorerOpen: false,
      // Aviso de IA de OCR al iniciar (ver evaluarAvisoIa).
      modalIa: false,
      canInstall: false,
      deferredPrompt: null,
      isIos: false,
      isAndroid: false,
      isHuaweiBrowser: false,
      standalone: false,
      installed: false,
      swRegistered: false,
      swMissing: false,
      theme: 'light',
      soundOn: isSoundEnabled()
    }
  },
  computed: {
    visibleModules() {
      // Solo los módulos que el rol de la sesión tiene permitidos
      // (matriz módulo × acción descargada de la API; si la API no
      // responde, roles.js aplica las reglas fijas por rol).
      return this.modules.filter((m) => canModulo(m.id, 'ver'))
    },
    puedeConfigurarIa() {
      // El botón "Configurar" solo para quien puede entrar a
      // Configuración; el resto solo recibe el aviso informativo.
      return canModulo('config', 'ver')
    },
    showInstall() {
      if (this.standalone || this.installed) return false
      if (this.canInstall) return true
      return this.isIos || this.isAndroid
    },
  },
  watch: {
    $route() {
      this.syncExpanded()
    }
  },
  mounted() {
    this.syncExpanded()
    this.applyInitialTheme()
    this.detectPlatform()
    // Cambio de empresa -> nueva clave -> la vista activa se remonta
    // y vuelve a leer de IndexedDB (datos de la empresa elegida).
    this.cancelarEmpresa = subscribeEmpresas(() => {
      this.empresaId = (empresaActiva() || {}).id || ''
    })
    // La lista de empresas es del servidor: se sincroniza al entrar
    // (sin bloquear la pantalla; si no hay conexión queda la copia local).
    sincronizarEmpresas()
    // Matriz de permisos del rol (menú, rutas y botones la usan).
    // Si la API no responde, roles.js queda con las reglas fijas.
    cargarPermisos().catch(() => {})
    // Aviso de IA de OCR: si falta la clave o nunca se probó, se
    // pregunta antes de trabajar (el guard de la ruta ya cargó la
    // matriz de permisos antes de montar AppShell).
    this.evaluarAvisoIa()
    // La configuración del SENIAT guardada por empresa se aplica al
    // arrancar: sin esto, hasta abrir Herramientas se usaba la de
    // fábrica y la verificación de RIF fallaba (502).
    cargarSeniatConfig().then((cfg) => setSeniatConfigCache(cfg)).catch(() => {})
    // Actualización viva: cambios en otras pestañas (al instante) o en
    // otros dispositivos (sondeo cada 20 s y al volver a la pestaña).
    this.pararTiempoReal = iniciarSondeo((tipo) => {
      if (!tipo || tipo === 'empresas') sincronizarEmpresas()
    })
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      this.deferredPrompt = e
      this.canInstall = true
    })
    window.addEventListener('appinstalled', () => {
      this.markInstalled()
    })
    // Si el usuario abre la app instalada, el modo cambia a standalone.
    if (window.matchMedia) {
      const mq = window.matchMedia('(display-mode: standalone)')
      const onMode = (e) => {
        this.standalone = e.matches
        if (e.matches) this.markInstalled()
      }
      if (mq.addEventListener) mq.addEventListener('change', onMode)
      else if (mq.addListener) mq.addListener(onMode)
    }
  },
  beforeUnmount() {
    if (this.cancelarEmpresa) this.cancelarEmpresa()
    if (this.pararTiempoReal) this.pararTiempoReal()
  },
  methods: {
    // ¿Clave de IA configurada y probada? Si falta, se muestra el
    // aviso de inicio (cada arranque, hasta que se configure: decisión
    // del usuario). No se avisa si ya se está en la pantalla de la clave.
    evaluarAvisoIa() {
      try {
        if (!faltaConfigurarIa()) return
        if (this.$route && this.$route.path === '/config/ia-ocr') return
        this.modalIa = true
      } catch {
        // Sin localStorage (modo privado estricto): no se avisa.
        this.modalIa = false
      }
    },
    configurarIa() {
      this.modalIa = false
      if (!this.$route || this.$route.path !== '/config/ia-ocr') {
        this.$router.push('/config/ia-ocr')
      }
    },
    markInstalled() {
      this.canInstall = false
      this.deferredPrompt = null
      this.standalone = true
      this.installed = true
      try {
        localStorage.setItem('dualledger-installed', '1')
      } catch {
        /* modo privado: se ignora */
      }
    },
    detectPlatform() {
      const ua = navigator.userAgent || ''
      this.isIos = /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      this.isAndroid = /Android/i.test(ua)
      this.isHuaweiBrowser = /HuaweiBrowser|HuaWei|HonorBrowser/i.test(ua)
      this.standalone =
        window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
      try {
        this.installed = localStorage.getItem('dualledger-installed') === '1'
      } catch {
        this.installed = false
      }
      if (this.standalone) {
        this.installed = true
      }
      this.checkServiceWorker()
      if (this.isIos && !this.standalone && !sessionStorage.getItem('dualledger-ios-hint')) {
        sessionStorage.setItem('dualledger-ios-hint', '1')
        showToast('Para instalarla en iPhone: Comparte > Añadir a pantalla de inicio', {
          type: 'info',
          duration: 8000
        })
      }
    },
    // Chrome solo dispara beforeinstallprompt si el SW esta registrado y la
    // app cumple los criterios. Si falta, avisamos para que recarguen.
    async checkServiceWorker() {
      if (!('serviceWorker' in navigator)) return
      try {
        const regs = await navigator.serviceWorker.getRegistrations()
        this.swRegistered = regs.length > 0
        // navigator.serviceWorker.ready resuelve cuando hay un SW activo
        // para el scope: sin eso Chrome no habilita la instalacion.
        const active = await Promise.race([
          navigator.serviceWorker.ready.then(() => true),
          new Promise((resolve) => setTimeout(() => resolve(false), 3000))
        ])
        this.swMissing = !active && !this.standalone
      } catch {
        this.swMissing = !this.standalone
      }
    },
    installHint() {
      if (this.isIos) {
        return 'En iPhone o iPad: toca Compartir y luego "Añadir a pantalla de inicio"'
      }
      if (this.isHuaweiBrowser) {
        return 'En el navegador de Huawei/Honor: menu (3 puntos) > Añadir a pantalla de inicio'
      }
      if (this.swMissing) {
        return 'Recarga la pagina para activar la instalacion. Luego usa el menu > Instalar aplicacion'
      }
      return 'En Android: menu (3 puntos) > Instalar aplicacion (o Añadir a pantalla de inicio)'
    },
    baseOf(m) {
      if (m.children.length) {
        const first = m.children[0].path
        return first.slice(0, first.lastIndexOf('/')) || '/'
      }
      return m.path
    },

    isActive(m, c) {
      const path = this.$route.path
      if (c) return path === c.path
      if (m.children.length) {
        const base = this.baseOf(m)
        return path === base || path.startsWith(base + '/')
      }
      return path === m.path
    },

    syncExpanded() {
      // Acordeón: solo el módulo de la ruta actual queda abierto y los
      // demás se cierran. Así el menú nunca supera el alto de la
      // pantalla y el sidebar no necesita scroll.
      let abierto = null
      for (const m of this.modules) {
        if (m.children.length && this.isActive(m)) abierto = m.id
      }
      if (!abierto) return
      for (const m of this.modules) {
        if (m.children.length) this.expanded[m.id] = m.id === abierto
      }
    },

    go(path) {
      this.$router.push(path)
      this.closeSidebarMobile()
    },

    selectModule(m) {
      if (m.children.length) {
        // Acordeón: al abrir uno se cierran los demás (un módulo a la
        // vez = el menú siempre cabe sin scroll). En movil el drawer
        // sigue abierto para ver las subopciones.
        const abrir = !this.expanded[m.id]
        for (const o of this.modules) {
          if (o.children.length) this.expanded[o.id] = false
        }
        this.expanded[m.id] = abrir
      } else {
        this.go(m.path)
      }
    },

    selectChild(m, c) {
      this.go(c.path)
    },

    toggleSidebar() {
      this.sidebarOpen = !this.sidebarOpen
    },

    closeSidebarMobile() {
      this.sidebarOpen = false
    },

    doLogout() {
      logout()
      this.expanded = { dashboard: false, compras: false, contabilidad: false, config: false }
      this.sidebarOpen = false
      this.dataExplorerOpen = false
      this.$router.push({ name: 'login' })
    },

    async installApp() {
      if (!this.deferredPrompt) {
        showToast(this.installHint(), {
          type: 'info',
          duration: 8000
        })
        return
      }
      this.deferredPrompt.prompt()
      const { outcome } = await this.deferredPrompt.userChoice
      if (outcome === 'accepted') {
        this.canInstall = false
      }
      this.deferredPrompt = null
    },

    applyInitialTheme() {
      const stored = localStorage.getItem('dualledger-theme')
      let theme = 'light'
      if (stored === 'dark' || stored === 'light') {
        theme = stored
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        theme = 'dark'
      }
      this.theme = theme
      document.documentElement.setAttribute('data-theme', theme)
    },

    setTheme(theme) {
      this.theme = theme
      document.documentElement.setAttribute('data-theme', theme)
      localStorage.setItem('dualledger-theme', theme)
    },

    toggleTheme() {
      this.setTheme(this.theme === 'dark' ? 'light' : 'dark')
    },

    toggleSound() {
      this.soundOn = !this.soundOn
      setSoundEnabled(this.soundOn)
      if (this.soundOn) {
        unlockAudio()
        playCompletionSound()
      }
    },

    openHerramientas() {
      if (this.$refs.toolsRef) {
        this.$refs.toolsRef.show()
      }
    },

    openDataExplorer() {
      this.dataExplorerOpen = true
    },

    closeDataExplorer() {
      this.dataExplorerOpen = false
    }
  }
}
</script>

<style>
:root {
  --primary: #1a56db;
  --primary-light: #3b82f6;
  --primary-dark: #0f3d9e;
  --accent: #f59e0b;
  --surface: #ffffff;
  --background: #f3f5f9;
  --error: #dc2626;
  --success: #16a34a;
  --text: #111827;
  --text-secondary: #6b7280;
  --border: #e5e7eb;
  --shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 8px 24px rgba(15, 23, 42, 0.12);
  --radius: 12px;
  --primary-rgb: 26, 86, 219;
  --accent-rgb: 245, 158, 11;
  --error-rgb: 220, 38, 38;
  --success-rgb: 22, 163, 74;
  --divider-weak: rgba(0, 0, 0, 0.04);
  --tesseract-bg: rgba(33, 33, 33, 0.08);
  --badge-strong: #ffffff;
  --badge-text: #4b5563;
}

[data-theme="dark"] {
  --primary: #3b82f6;
  --primary-light: #60a5fa;
  --primary-dark: #2563eb;
  --accent: #fbbf24;
  --surface: #1f2937;
  --background: #111827;
  --error: #f87171;
  --success: #4ade80;
  --text: #f3f4f6;
  --text-secondary: #a9b2bd;
  --border: #374151;
  --shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.45);
  --primary-rgb: 59, 130, 246;
  --accent-rgb: 251, 191, 36;
  --error-rgb: 248, 113, 113;
  --success-rgb: 74, 222, 128;
  --divider-weak: rgba(255, 255, 255, 0.06);
  --tesseract-bg: rgba(255, 255, 255, 0.08);
  --badge-strong: #1f2937;
  --badge-text: #ffffff;
}

[data-theme="dark"] .app-header {
  background: linear-gradient(135deg, #1e40af, #2563eb);
}

[data-theme="dark"] input,
[data-theme="dark"] select,
[data-theme="dark"] textarea {
  color-scheme: dark;
}

* { box-sizing: border-box; }

html, body {
  color: var(--text);
  background: var(--background);
}

.app-container {
  /* Altura fija: el scroll vive dentro del shell (sidebar y
     .content-area), nunca en el documento. dvh = barra dinámica
     del navegador móvil (100vh la taparía). */
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: var(--text);
  background: var(--background);
}

.app-header {
  background: linear-gradient(135deg, var(--primary), var(--primary-light));
  color: white;
  padding: calc(8px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) 0 calc(16px + env(safe-area-inset-left));
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.18);
}

.header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.header-content { text-align: center; flex: 1; min-width: 0; }

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.brand-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 0;
}

.brand-logo {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
  flex-shrink: 0;
  object-fit: cover;
}

.brand-text { text-align: left; min-width: 0; }

.app-title {
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: 0.5px;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.icon { font-size: 1.2rem; }

.app-subtitle {
  font-size: 0.75rem;
  opacity: 0.85;
  margin-top: 3px;
}

.install-btn {
  background: var(--accent);
  color: white;
  border: none;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  animation: pulse 2s infinite;
  flex-shrink: 0;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.theme-toggle,
.sound-toggle,
.tools-toggle,
.menu-toggle {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  color: white;
  font-size: 1.1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
  flex-shrink: 0;
}

.tools-toggle {
  background: rgba(255, 255, 255, 0.12);
}

.menu-toggle {
  display: none;
}

.tools-toggle:hover,
.sound-toggle:hover,
.theme-toggle:hover {
  background: rgba(255, 255, 255, 0.28);
}

.theme-icon,
.sound-icon {
  width: 20px;
  height: 20px;
  display: block;
}

.sound-icon.solid polygon {
  fill: currentColor;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.8; }
}

/* ===== Layout: sidebar + contenido ===== */
.app-body {
  display: flex;
  flex: 1;
  align-items: stretch;
  /* Para que los hijos puedan encogerse y scrollear dentro del
     shell en vez de estirar el documento. */
  min-height: 0;
}

.sidebar {
  width: 240px;
  flex-shrink: 0;
  background: var(--surface);
  border-right: 1px solid var(--border);
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  /* Sin scroll: el menú es acordeón (un módulo abierto a la vez) y
     compacto, así siempre cabe en la pantalla. El scroll de la app
     vive en .content-area. (En el drawer móvil, mas abajo, sí
     scrollea porque el menú puede superar el alto del celular). */
  overflow: hidden;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 1px;
  /* Que no se encoge: el sidebar no scrollea, el menú es acordeón. */
  flex: 0 0 auto;
}

.sidebar-module {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 4px 9px;
  border: none;
  background: transparent;
  color: var(--text);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.2s, color 0.2s;
  text-align: left;
}

.sidebar-module:hover {
  background: rgba(26, 86, 219, 0.06);
}

.sidebar-module.active {
  color: var(--primary);
  background: rgba(26, 86, 219, 0.1);
}

.mod-icon {
  width: 22px;
  text-align: center;
  font-size: 1.05rem;
  flex-shrink: 0;
}

.mod-label { flex: 1; }

.mod-arrow {
  font-size: 0.7rem;
  color: var(--text-secondary);
  transition: transform 0.2s;
}

.mod-arrow.open {
  transform: rotate(180deg);
}

.sidebar-children {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-left: 10px;
  padding-left: 8px;
  border-left: 2px solid var(--divider-weak);
}

.sidebar-child {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 9px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.2s, color 0.2s;
  text-align: left;
}

.sidebar-child:hover {
  background: rgba(26, 86, 219, 0.06);
  color: var(--text);
}

.sidebar-child.active {
  color: var(--primary);
  background: rgba(26, 86, 219, 0.1);
  font-weight: 600;
}

.child-icon {
  font-size: 0.95rem;
  flex-shrink: 0;
}

.sidebar-backdrop {
  display: none;
}

.sidebar-footer {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}

.sidebar-nav + .sidebar-footer {
  margin-top: 8px;
}

.user-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px;
  border-radius: 10px;
  background: var(--background);
  border: 1px solid var(--border);
}

.user-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary), var(--primary-light));
  color: white;
  font-size: 0.85rem;
  font-weight: 700;
  flex-shrink: 0;
}

.user-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-role {
  font-size: 0.7rem;
  color: var(--text-secondary);
}

.logout-btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s, color 0.2s;
  flex-shrink: 0;
}

.logout-btn:hover {
  background: rgba(var(--error-rgb), 0.1);
  color: var(--error);
}

.logout-btn svg {
  width: 17px;
  height: 17px;
}

.content-area {
  flex: 1;
  min-width: 0;
  /* El scroll de las demás pantallas vive aquí, no en el documento:
     header y sidebar quedan fijos. min-height:0 es imprescindible
     para que un hijo flex pueda encogerse y scrollear. */
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px calc(16px + env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
}

/* ===== Responsive ===== */
/* Ventana baja: el subtítulo cede espacio al menú (que así nunca
   necesita scroll en el sidebar). */
@media (max-height: 760px) {
  .app-subtitle { display: none; }
  .brand-logo { width: 32px; height: 32px; }
}

@media (max-width: 600px) {
  .app-subtitle { display: none; }
  /* Con el switcher de empresa y los botones, al titulo solo le
     quedan 46px y pisaba el resto del header: en movil manda el
     logo (el nombre vive en la pestaña del navegador). */
  .app-title { display: none; }
  .brand-logo { width: 36px; height: 36px; }
  .header-top { gap: 8px; }
  .content-area { padding-top: 12px; }
  /* Solo el icono: el texto empujaba el boton fuera de la pantalla */
  .install-btn { font-size: 1rem; padding: 9px 11px; }
  .install-btn .install-label { display: none; }
  .install-icon { line-height: 1; }
}

@media (max-width: 480px) {
  .app-title { font-size: 1.2rem; }
  .brand-logo { width: 38px; height: 38px; font-size: 1.2rem; }
  .install-btn { font-size: 0.68rem; padding: 6px 8px; }
}

@media (max-width: 900px) {
  .menu-toggle {
    display: flex;
  }

  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    height: 100vh;
    height: 100dvh;
    max-height: 100dvh;
    /* Por encima del header (z-index 100): si no, el drawer queda detras */
    z-index: 200;
    transform: translateX(-100%);
    transition: transform 0.25s ease;
    box-shadow: var(--shadow-lg);
    padding-top: calc(12px + env(safe-area-inset-top));
    padding-bottom: calc(12px + env(safe-area-inset-bottom));
    padding-left: calc(10px + env(safe-area-inset-left));
    width: min(280px, 82vw);
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  .sidebar.open {
    transform: translateX(0);
  }

  /* La lista debe poder crecer por encima del alto de la pantalla */
  .sidebar-nav {
    flex: 0 0 auto;
  }

  .sidebar-footer {
    margin-top: 16px;
  }

  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    /* Entre el header (100) y el drawer (200) */
    z-index: 150;
  }
}

/* Targets tactiles (moviles/tablets) */
@media (pointer: coarse) {
  .sidebar-module,
  .sidebar-child {
    min-height: 44px;
  }

  .theme-toggle,
  .sound-toggle,
  .tools-toggle,
  .menu-toggle {
    width: 42px;
    height: 42px;
  }
}

.de-overlay {
  position: fixed;
  inset: 0;
  z-index: 9500;
  background: var(--background);
  overflow-y: auto;
  padding: 14px 18px 28px;
}

.de-overlay-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.de-overlay-title {
  font-size: 0.9rem;
  font-weight: 700;
}

.de-overlay-close {
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.de-overlay-close:hover {
  border-color: var(--error);
  color: var(--error);
}

/* ===== Aviso de IA de OCR al iniciar sesión ===== */
.ia-aviso-fondo {
  position: fixed;
  inset: 0;
  z-index: 400;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}
.ia-aviso {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  max-width: 520px;
  width: 100%;
  padding: 24px 22px 20px;
  text-align: center;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
}
.ia-aviso-icono { font-size: 2rem; margin-bottom: 6px; }
.ia-aviso h3 { margin: 0 0 10px; font-size: 1.1rem; color: var(--text); }
.ia-aviso p {
  margin: 0 0 14px;
  font-size: 0.88rem;
  color: var(--text-secondary);
  line-height: 1.55;
}
.ia-aviso-nota { color: var(--error) !important; font-size: 0.8rem !important; }
.ia-aviso-opciones {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 16px;
}
</style>