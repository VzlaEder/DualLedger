import { createRouter, createWebHashHistory } from 'vue-router'
import { isAuthenticated, canModulo } from '../utils/auth.js'
import { empresaActiva } from '../utils/empresa.js'
import { cargarPermisos } from '../services/rolesApi.js'
import AppShell from '../components/AppShell.vue'
import LoginView from '../components/LoginView.vue'
import DashboardView from '../components/DashboardView.vue'
import ProcesarPanel from '../components/ProcesarPanel.vue'
import ComprasDiariasView from '../components/ComprasDiariasView.vue'
import ProveedoresView from '../components/ProveedoresView.vue'
import DocumentosNoFiscalesView from '../components/DocumentosNoFiscalesView.vue'
import RelacionGastosView from '../components/RelacionGastosView.vue'
import CxpView from '../components/CxpView.vue'
import ActivosFijosView from '../components/ActivosFijosView.vue'
import RetencionesView from '../components/RetencionesView.vue'
import RetencionesTrabajadoresView from '../components/RetencionesTrabajadoresView.vue'
import PlaceholderView from '../components/PlaceholderView.vue'
import ConfigUsuariosView from '../components/ConfigUsuariosView.vue'
import ConfigRolesView from '../components/ConfigRolesView.vue'
import ConfigIaView from '../components/ConfigIaView.vue'
import PlanCuentasView from '../components/PlanCuentasView.vue'
import NominaView from '../components/NominaView.vue'
import ContabilizarView from '../components/ContabilizarView.vue'
import LibroDiarioView from '../components/LibroDiarioView.vue'
import LibroAmbitoView from '../components/LibroAmbitoView.vue'
import ExportacionView from '../components/ExportacionView.vue'
import NoEncontradaView from '../components/NoEncontradaView.vue'
import EmpresaSelector from '../components/EmpresaSelector.vue'

const comprasSubs = [
  {
    path: 'proveedores',
    name: 'compras-proveedores',
    title: 'Proveedores',
    icon: '&#127981;',
    desc: 'Maestro de proveedores con datos fiscales y condiciones de compra.',
    component: ProveedoresView
  },
  {
    path: 'documentos-no-fiscales',
    name: 'compras-documentos-no-fiscales',
    title: 'Documentos no fiscales',
    icon: '&#128196;',
    desc: 'Registro de comprobantes no fiscales y documentos internos.',
    component: DocumentosNoFiscalesView
  },
  {
    path: 'compras-diarias',
    name: 'compras-compras-diarias',
    title: 'Compras diarias',
    icon: '&#128197;',
    desc: 'Registro de las compras realizadas en el día.',
    component: ComprasDiariasView
  },
  {
    path: 'relacion-gastos',
    name: 'compras-relacion-gastos',
    title: 'Relación de gastos',
    icon: '&#128184;',
    desc: 'Relación mensual de gastos deducibles y no deducibles.',
    component: RelacionGastosView
  },
  {
    path: 'cxp',
    name: 'compras-cxp',
    title: 'CxP',
    icon: '&#128179;',
    desc: 'Cuentas por pagar: saldos y vencimientos con proveedores.',
    component: CxpView
  },
  {
    path: 'activos-fijos',
    name: 'compras-activos-fijos',
    title: 'Activos Fijos',
    icon: '&#127970;',
    desc: 'Registro y depreciación del activo fijo de la empresa.',
    component: ActivosFijosView
  },
  {
    path: 'retenciones',
    name: 'compras-retenciones',
    title: 'Retenciones',
    icon: '&#128203;',
    desc: 'Reporte de retenciones IVA e ISLR con generación de TXT/XML para el SENIAT.',
    component: RetencionesView
  },
  {
    path: 'retenciones-trabajadores',
    name: 'compras-retenciones-trabajadores',
    title: 'Retenciones (Trabajadores)',
    icon: '&#128101;',
    desc: 'Retenciones ISLR a trabajadores y personas: pagos, comprobantes oficiales y exportación TXT/CSV.',
    component: RetencionesTrabajadoresView
  }
]

const comprasSubRoutes = comprasSubs.map((c) => ({
  // El padre es '/', así que las rutas hijas deben incluir el prefijo
  // 'compras/'; si no, quedan como '/proveedores' y el sidebar (que
  // navega a '/compras/proveedores') cae en la ruta comodín.
  path: `compras/${c.path}`,
  name: c.name,
  component: c.component || PlaceholderView,
  ...(c.component
    ? { ...(c.props ? { props: c.props } : {}) }
    : { props: { title: c.title, icon: c.icon, description: c.desc } })
}))

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { public: true }
    },
    {
      path: '/empresa',
      name: 'empresa-selector',
      component: EmpresaSelector,
      meta: { public: true }
    },
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', name: 'dashboard', component: DashboardView },
        { path: 'compras', redirect: { name: 'compras-procesar' } },
        {
          path: 'compras/procesar',
          name: 'compras-procesar',
          component: ProcesarPanel
        },
        ...comprasSubRoutes,
        {
          // La opción "Articulos" se retiró del menú: el catálogo
          // vive en Plan de Cuentas (más completo y optimizado).
          // Se redirige por si quedan enlaces o marcadores viejos.
          path: 'compras/articulos',
          redirect: { path: '/contabilidad/plan-cuentas' }
        },
        {
          path: 'ventas',
          name: 'ventas',
          // Todo el flujo vive en ProcesarPanel (todo junto): el menú
          // Ventas abre la misma pantalla con la pestaña Venta activa.
          redirect: { path: '/compras/procesar', query: { modo: 'venta' } }
        },
        {
          path: 'ventas/procesar',
          name: 'ventas-procesar',
          // Subopción "Procesar" del menú Ventas: mismo panel con la
          // pestaña Venta activa.
          redirect: { path: '/compras/procesar', query: { modo: 'venta' } }
        },
        { path: 'config', redirect: { name: 'config-usuarios' } },
        {
          path: 'config/usuarios',
          name: 'config-usuarios',
          component: ConfigUsuariosView
        },
        {
          path: 'config/roles',
          name: 'config-roles',
          component: ConfigRolesView
        },
        {
          // Clave de IA para el OCR: antes era un widget arriba de
          // todas las pantallas; ahora vive como cualquier ajuste.
          path: 'config/ia-ocr',
          name: 'config-ia',
          component: ConfigIaView
        },
        { path: 'contabilidad', redirect: { name: 'contabilidad-plan-cuentas' } },
        {
          path: 'contabilidad/plan-cuentas',
          name: 'contabilidad-plan-cuentas',
          component: PlanCuentasView
        },
        { path: 'nomina', redirect: { name: 'nomina-gestion' } },
        {
          path: 'nomina/gestion',
          name: 'nomina-gestion',
          component: NominaView
        },
        { path: 'contabilizar', redirect: { name: 'contabilizar-generar' } },
        {
          path: 'contabilizar/generar',
          name: 'contabilizar-generar',
          component: ContabilizarView
        },
        {
          path: 'contabilidad/libro-diario',
          name: 'contabilidad-libro-diario',
          component: LibroDiarioView
        },
        {
          // Los libros por apartado viven en Contabilidad junto al
          // Libro Diario (reportes contables en un solo lugar).
          path: 'contabilidad/libro-compras',
          name: 'contabilidad-libro-compras',
          component: LibroAmbitoView,
          props: { ambito: 'compras' }
        },
        {
          path: 'contabilidad/libro-ventas',
          name: 'contabilidad-libro-ventas',
          component: LibroAmbitoView,
          props: { ambito: 'ventas' }
        },
        // Rutas anteriores (ya publicadas en develop): siguen funcionando.
        { path: 'compras/libro', redirect: { name: 'contabilidad-libro-compras' } },
        { path: 'ventas/libro', redirect: { name: 'contabilidad-libro-ventas' } },
        { path: 'exportacion', redirect: { name: 'exportacion-general' } },
        {
          path: 'exportacion/general',
          name: 'exportacion-general',
          component: ExportacionView
        },
        { path: ':pathMatch(.*)*', name: 'no-encontrada', component: NoEncontradaView }
      ]
    }
  ]
})

// Módulo (matriz de permisos) que gobierna cada tramo de URL.
// Se deriva de la ruta para que cualquier pantalla nueva quede
// protegida sin acordarse de etiquetarla. Los prefijos coinciden
// con los ids de MODULOS de utils/permisos.js.
function moduloDeRuta(path) {
  if (path === '/' || path.startsWith('/dashboard')) return 'dashboard'
  if (path.startsWith('/compras')) return 'compras'
  if (path.startsWith('/ventas')) return 'ventas'
  if (
    path.startsWith('/contabilidad') ||
    path.startsWith('/contabilizar') ||
    path.startsWith('/exportacion')
  ) {
    return 'contabilidad'
  }
  if (path.startsWith('/nomina')) return 'nomina'
  if (path.startsWith('/config')) return 'config'
  return '' // /empresa, login y comodín: sin módulo
}

router.beforeEach(async (to) => {
  const logged = isAuthenticated()

  // Rutas públicas: /login no tiene sentido con sesión abierta,
  // pero /empresa SÍ debe seguir accesible (para cambiar de empresa).
  if (to.matched.some((r) => r.meta.public)) {
    if (to.name === 'login' && logged) return { name: 'dashboard' }
    return true
  }

  if (!logged) {
    const redirect = to.fullPath !== '/' ? to.fullPath : undefined
    return { path: '/login', query: redirect ? { redirect } : undefined }
  }

  // Usuario logueado: verificar si hay empresa activa
  const act = empresaActiva()
  if (!act && to.path !== '/empresa') {
    // No hay empresa seleccionada y no va al selector -> redirigir
    return { path: '/empresa' }
  }

  // Permisos del rol (matriz módulo × acción descargada de la
  // API). Si la API no responde queda el respaldo fijo de roles.js.
  const modulo = moduloDeRuta(to.path)
  if (modulo) {
    await cargarPermisos()
    // El Dashboard es el aterrizaje: aunque un rol no lo tenga
    // permitido se deja entrar para evitar un bucle de redirección.
    if (modulo !== 'dashboard' && !canModulo(modulo, 'ver')) {
      return { name: 'dashboard' }
    }
  }

  return true
})

export default router