// ============================================================
// DualLedger - Utilidades de imagen
// ============================================================
// Punto 13 (miniatura persistente): la miniatura de la factura es
// una object URL que muere al recargar o al volver a la pantalla,
// por eso al guardar se convierte en una imagen compacta que viaja
// con el documento en IndexedDB.
// ============================================================

// Carga una imagen (blob:, data:) como HTMLImageElement.
function cargarImagen(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'))
    img.src = src
  })
}

// Convierte la imagen en un data URL JPEG compacto (lado máximo y
// calidad configurables). La imagen se reduce para no inflar
// IndexedDB ni el lote de sincronización; en pantalla se ve igual
// (la miniatura mide 140 px y el visor, como mucho, el ancho de la
// ventana). Devuelve '' si la imagen no se puede procesar: en ese
// caso el documento se guarda sin imagen, como antes.
export async function imagenCompacta(src, { maxLado = 1600, calidad = 0.8 } = {}) {
  if (!src) return ''
  try {
    const img = await cargarImagen(src)
    const w = img.naturalWidth || img.width
    const h = img.naturalHeight || img.height
    if (!w || !h) return ''
    const escala = Math.min(1, maxLado / Math.max(w, h))
    const cw = Math.max(1, Math.round(w * escala))
    const ch = Math.max(1, Math.round(h * escala))
    const lienzo = document.createElement('canvas')
    lienzo.width = cw
    lienzo.height = ch
    const ctx = lienzo.getContext('2d')
    if (!ctx) return ''
    ctx.drawImage(img, 0, 0, cw, ch)
    return lienzo.toDataURL('image/jpeg', calidad)
  } catch {
    return ''
  }
}

// Quita la imagen de la lista de documentos que se envía a la API:
// la imagen vive solo en IndexedDB (con el documento local) y no
// viaja al servidor para no inflar el request de sincronización.
// Devuelve una lista nueva; no toca los originales.
export function quitarImagen(documentos) {
  return (Array.isArray(documentos) ? documentos : []).map(sinImagen)
}

// Mismo quitar, para un solo documento (cola de sincronización y
// PUT individual).
export function sinImagen(doc) {
  if (!doc || typeof doc !== 'object') return doc
  const copia = { ...doc }
  delete copia.imagen
  return copia
}
