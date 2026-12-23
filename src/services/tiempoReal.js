// ============================================================
// DualLedger - Actualización en tiempo real (sin recargar)
// ============================================================
// Dos mecanismos complementarios:
//
//  1) Cambios entre PESTAÑAS del mismo navegador: BroadcastChannel
//     (instantáneo). Al guardar algo en una pestaña, las demás lo
//     reciben y refrescan.
//  2) Cambios en OTROS dispositivos: sondeo del servidor cada N
//     segundos y al volver a la pestaña (window focus / visibility).
//
// Las vistas se suscriben con iniciarSondeo(fn): fn recibe el tipo de
// cambio (o nada cuando toca refrescar por sondeo) y vuelve a cargar
// sus datos. Devuelve la función para detenerse.
// ============================================================

export const CANAL_CAMBIOS = 'dualledger-cambios'
export const INTERVALO_SONDEO_MS = 20000

function abrirCanal() {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CANAL_CAMBIOS) : null
  } catch {
    return null
  }
}

// Avisa a las demás pestañas del navegador de que cambió `tipo`.
export function publicarCambio(tipo) {
  if (!tipo) return
  const canal = abrirCanal()
  if (!canal) return
  try {
    canal.postMessage({ tipo, ts: Date.now() })
  } finally {
    canal.close()
  }
}

// Suscribe `fn` a los cambios de otras pestañas y al sondeo del
// servidor. Devuelve la función para dejar de escuchar.
export function iniciarSondeo(fn, { intervaloMs = INTERVALO_SONDEO_MS } = {}) {
  if (typeof fn !== 'function') return () => {}
  const limpiezas = []

  const canal = abrirCanal()
  if (canal) {
    canal.onmessage = (e) => {
      if (e && e.data && e.data.tipo) fn(e.data.tipo)
    }
    limpiezas.push(() => canal.close())
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const alVolver = () => {
      if (!document.hidden) fn()
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    const timer = setInterval(alVolver, intervaloMs)
    limpiezas.push(() => {
      clearInterval(timer)
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
    })
  }

  return () => {
    for (const f of limpiezas) {
      try {
        f()
      } catch {
        /* ya cerrado */
      }
    }
  }
}
