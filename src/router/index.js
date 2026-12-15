import { createRouter, createWebHashHistory } from 'vue-router'
import { isAuthenticated, state } from '../utils/auth.js'
import { empresaActiva, empresaElegidaEnSesion } from '../utils/empresa.js'
import AppShell from '../components/AppShell.vue'
import LoginView from '../components/LoginView.vue'
import DashboardView from '../components/DashboardView.vue'
import ProcesarPanel from '../components/ProcesarPanel.vue'
import ArticulosView from '../components/ArticulosView.vue'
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
import PlanCuentasView from '../components/PlanCuentasView.vue'
import NominaView from '../components/NominaView.vue'
import ContabilizarView from '../components/ContabilizarView.vue'
import ExportacionView from '../components/ExportacionView.vue'
import EmpresaSelector from '../components/EmpresaSelector.vue'

const comprasSubs = [
  {
    path: 'articulos',
    name: 'compras-articulos',
    title: 'Articulos',
    icon: '&#128230;',
    desc: 'Catálogo de artículos: alta, edición, precios y existencias.',
    component: ArticulosView
  },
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
    ? {}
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
          path: 'ventas',
          name: 'ventas',
          component: PlaceholderView,
          props: {
            title: 'Ventas',
            icon: '&#128176;',
            description: 'Módulo de Ventas en construcción. Sus subopciones se definirán cuando se construya el flujo de ventas.'
          }
        },
        { path: 'config', redirect: { name: 'config-usuarios' } },
        {
          path: 'config/usuarios',
          name: 'config-usuarios',
          component: ConfigUsuariosView,
          meta: { roles: ['Administrador'] }
        },
        {
          path: 'config/roles',
          name: 'config-roles',
          component: ConfigRolesView,
          meta: { roles: ['Administrador'] }
        },
        { path: 'contabilidad', redirect: { name: 'contabilidad-plan-cuentas' } },
        {
          path: 'contabilidad/plan-cuentas',
          name: 'contabilidad-plan-cuentas',
          component: PlanCuentasView,
          meta: { roles: ['Administrador', 'Consultor'] }
        },
        { path: 'nomina', redirect: { name: 'nomina-gestion' } },
        {
          path: 'nomina/gestion',
          name: 'nomina-gestion',
          component: NominaView,
          meta: { roles: ['Administrador', 'Consultor'] }
        },
        { path: 'contabilizar', redirect: { name: 'contabilizar-generar' } },
        {
          path: 'contabilizar/generar',
          name: 'contabilizar-generar',
          component: ContabilizarView,
          meta: { roles: ['Administrador', 'Consultor'] }
        },
        { path: 'exportacion', redirect: { name: 'exportacion-general' } },
        {
          path: 'exportacion/general',
          name: 'exportacion-general',
          component: ExportacionView,
          meta: { roles: ['Administrador', 'Consultor'] }
        },
        { path: ':pathMatch(.*)*', redirect: { name: 'dashboard' } }
      ]
    }
  ]
})

router.beforeEach((to) => {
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

  // Selector inicial ("Seleccionar Cliente"): al iniciar la aplicación
  // -una vez por sesión del navegador- se elige la empresa antes de
  // entrar. La marca vive en sessionStorage (empresa.js), así que una
  // recarga no repite el selector pero un tab/sesión nueva sí.
  if (to.path !== '/empresa' && !empresaElegidaEnSesion()) {
    const redirect = to.fullPath !== '/' ? to.fullPath : undefined
    return { path: '/empresa', query: redirect ? { redirect } : undefined }
  }

  // Usuario logueado: verificar si hay empresa activa
  const act = empresaActiva()
  if (!act && to.path !== '/empresa') {
    // No hay empresa seleccionada y no va al selector -> redirigir
    return { path: '/empresa' }
  }

  const allowedRoles = to.matched.flatMap((r) =>
    Array.isArray(r.meta.roles) ? r.meta.roles : []
  )
  if (
    allowedRoles.length &&
    (!state.currentUser || !allowedRoles.includes(state.currentUser.rol))
  ) {
    return { name: 'dashboard' }
  }

  return true
})

export default router