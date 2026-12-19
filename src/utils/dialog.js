import { reactive } from 'vue'

export const dialogState = reactive({ queue: [] })

let idSeq = 0

const DEFAULT_TITLES = {
  info: 'Información',
  success: 'Listo',
  warning: 'Atención',
  error: 'Error'
}

function enqueue(kind, message, options = {}) {
  return new Promise((resolve) => {
    dialogState.queue.push({
      id: ++idSeq,
      kind,
      message,
      type: options.type || (kind === 'confirm' ? 'warning' : 'info'),
      title: options.title || '',
      buttonText: options.buttonText || 'Aceptar',
      confirmText: options.confirmText || 'Confirmar',
      cancelText: options.cancelText || 'Cancelar',
      danger: options.danger !== false,
      // 'choice': lista de opciones. Cada una resuelve el promise con
      // su `value`; cancelar (Esc o botón Cancelar) resuelve `null`.
      // `options` aquí es el array de { value, label, hint?, primary? }.
      choices: kind === 'choice' ? (options.options || []) : null,
      resolve
    })
  })
}

export function showAlert(message, options = {}) {
  return enqueue('alert', message, options)
}

export function showConfirm(message, options = {}) {
  return enqueue('confirm', message, options)
}

// Diálogo de elección múltiple: el usuario elige una de `options`
// (array de { value, label, hint, primary }) y esa es la respuesta.
// Cancelar o cerrar resuelve `null`.
export function showChoice(message, options = {}) {
  return enqueue('choice', message, options)
}

export function dialogTitle(item) {
  if (!item) return ''
  return item.title || DEFAULT_TITLES[item.type] || 'Aviso'
}

export function settle(result) {
  const current = dialogState.queue[0]
  if (!current) return
  dialogState.queue.shift()
  current.resolve(result)
}

export const toastState = reactive({ items: [] })

let toastSeq = 0

export function showToast(message, options = {}) {
  const id = ++toastSeq
  const duration = options.duration != null ? options.duration : 2300
  toastState.items.push({
    id,
    message,
    type: options.type || 'success'
  })
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration)
  }
  return id
}

export function dismissToast(id) {
  const index = toastState.items.findIndex((t) => t.id === id)
  if (index !== -1) toastState.items.splice(index, 1)
}
