// ============================================================
// DualLedger API - Especificación OpenAPI 3.0
// ============================================================
// Se sirve en:
//   GET /api/docs          Swagger UI (interfaz web)
//   GET /api/openapi.json  el documento en crudo
// Mantener este archivo sincronizado con index.js y routes/*.js.
// ============================================================

const TAGS = [
  { name: 'General', description: 'Salud e identidad del servicio' },
  { name: 'SENIAT', description: 'Consulta de RIF contra el SENIAT (captcha + verificación)' },
  { name: 'Maestros', description: 'Plan de cuentas, conceptos ISLR, proveedores, artículos, activos y parámetros' },
  { name: 'Compras', description: 'Libro de Compras (documentos fiscales)' },
  { name: 'Documentos no fiscales', description: 'Recibos y otros documentos que NO entran al Libro' },
  { name: 'Admin - Base de datos', description: 'Exploración y administración de PostgreSQL (tablas, filas, import/export)' }
]

const schemas = {
  Error: {
    type: 'object',
    properties: {
      ok: { type: 'boolean', example: false },
      error: { type: 'string', example: 'Mensaje de error' },
      detail: { type: 'string', example: 'Detalle técnico (opcional)' },
      code: { type: 'string', example: 'DB_DOWN' }
    }
  },
  Ok: {
    type: 'object',
    properties: { ok: { type: 'boolean', example: true } }
  },
  Health: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      service: { type: 'string', example: 'dualledger-api' },
      version: { type: 'integer', example: 1 },
      db: { type: 'string', enum: ['ok', 'error', 'deshabilitado'] },
      hora: { type: 'string', format: 'date-time' }
    }
  },
  Cuenta: {
    type: 'object',
    properties: {
      codigo: { type: 'string', example: '110101' },
      nombre: { type: 'string' },
      nivel: { type: 'integer' },
      codigo_padre: { type: 'string' },
      grupo: { type: 'string' },
      grupo_nombre: { type: 'string' },
      es_movimiento: { type: 'boolean' },
      saldo_inicial: { type: 'number' },
      debe: { type: 'number' },
      haber: { type: 'number' },
      saldo_final: { type: 'number' }
    }
  },
  ConceptoISLR: {
    type: 'object',
    properties: {
      codigo: { type: 'string', example: 'S1' },
      nombre: { type: 'string' },
      porcentaje: { type: 'number' },
      sustraendoUt: { type: 'number' },
      baseMinimaUt: { type: 'number' },
      activo: { type: 'boolean' }
    }
  },
  Proveedor: {
    type: 'object',
    properties: {
      rif: { type: 'string', example: 'J000077029' },
      nombre: { type: 'string' },
      direccion: { type: 'string' },
      direccionFiscal: { type: 'string' },
      telefono: { type: 'string' },
      porcentajeRetIva: { type: 'number', example: 75 },
      conceptoIslr: { type: 'string', nullable: true },
      codigoCuenta: { type: 'string', nullable: true },
      creditoFiscalNoDeducible: { type: 'boolean' },
      condicion: { type: 'string' },
      codigoValidacion: { type: 'string' },
      clasificacion: { type: 'string' },
      extranjero: { type: 'boolean' },
      diasCredito: { type: 'integer' }
    }
  },
  DocumentoNoFiscal: {
    type: 'object',
    properties: {
      uid: { type: 'string' },
      numero: { type: 'string' },
      fecha: { type: 'string', example: '2026-11-19' },
      tipo: { type: 'string', example: 'Recibo' },
      rif: { type: 'string' },
      proveedor: { type: 'string' },
      concepto: { type: 'string' },
      monto: { type: 'number' },
      codigoCuenta: { type: 'string' },
      noDeducible: { type: 'boolean' },
      notas: { type: 'string' },
      archivoNombre: { type: 'string' }
    }
  },
  Articulo: {
    type: 'object',
    properties: {
      uid: { type: 'string' },
      codigo: { type: 'string' },
      descripcion: { type: 'string' },
      nombre: { type: 'string' },
      tipo: { type: 'string', example: 'Servicio' },
      paraVenta: { type: 'boolean' },
      iva: { type: 'string', example: 'No aplica' },
      grupoArticulos: { type: 'string' },
      presentacionModelo: { type: 'string' },
      almacenInicial: { type: 'string' },
      medida: { type: 'string' },
      factorConversion: { type: 'number' },
      marca: { type: 'string' },
      precioVenta: { type: 'number' },
      stockMaximo: { type: 'number' },
      stockMinimo: { type: 'number' },
      existencia: { type: 'number' },
      centroCostoVenta: { type: 'string' },
      centroCostoCompra: { type: 'string' }
    }
  },
  ActivoFijo: {
    type: 'object',
    properties: {
      uid: { type: 'string' },
      codigo: { type: 'string' },
      descripcion: { type: 'string' },
      categoria: { type: 'string' },
      fechaAdquisicion: { type: 'string' },
      fechaPuestaEnServicio: { type: 'string' },
      rifProveedor: { type: 'string' },
      proveedor: { type: 'string' },
      numeroFactura: { type: 'string' },
      costoAdquisicion: { type: 'number' },
      gastosCapitalizables: { type: 'number' },
      valorResidual: { type: 'number' },
      vidaUtilAnos: { type: 'number' },
      metodoDepreciacion: { type: 'string', example: 'Linea recta' },
      tasaDepreciacionAnual: { type: 'number' },
      cuentaActivo: { type: 'string' },
      cuentaDepreciacionAcumulada: { type: 'string' },
      cuentaGastoDepreciacion: { type: 'string' },
      centroCosto: { type: 'string' },
      ubicacion: { type: 'string' },
      responsable: { type: 'string' },
      estado: { type: 'string', example: 'Activo' },
      observaciones: { type: 'string' }
    }
  },
  DocumentoCompra: {
    type: 'object',
    properties: {
      uid: { type: 'string' },
      nro: { type: 'integer', nullable: true },
      tipoDocumento: { type: 'string', example: 'factura' },
      fecha: { type: 'string', example: '19/11/2026' },
      fechaIso: { type: 'string', example: '2026-11-19' },
      rif: { type: 'string' },
      nombreRazon: { type: 'string' },
      porcentajeContribucion: { type: 'number', nullable: true, example: 75 },
      condicion: { type: 'string' },
      nroFactura: { type: 'string' },
      nroControl: { type: 'string' },
      numeroMaquinaFiscal: { type: 'string' },
      nroNotaDebito: { type: 'string' },
      nroNotaCredito: { type: 'string' },
      tipoTransaccion: { type: 'string', example: '01 -Reg' },
      nroFacturaAfectada: { type: 'string' },
      totalComprasIVA: { type: 'number' },
      noGravadas: { type: 'number' },
      baseNacional: { type: 'number' },
      alicuotaNac: { type: 'number', example: 16 },
      creditoFiscalNac: { type: 'number' },
      baseImportacion: { type: 'number' },
      alicuotaImp: { type: 'number', example: 16 },
      creditoFiscalImp: { type: 'number' },
      numExpediente: { type: 'string' },
      numPlanilla: { type: 'string' },
      fechaPlanilla: { type: 'string' },
      retIVA: { type: 'number' },
      comprobanteIVA: { type: 'string' },
      fechaIVA: { type: 'string' },
      igtf: { type: 'number' },
      proveedorRif: { type: 'string' },
      codigoCuenta: { type: 'string' },
      diasCredito: { type: 'integer' },
      conceptoIslr: { type: 'string' },
      estado: { type: 'string', example: 'BORRADOR' },
      origen: { type: 'string', example: 'ocr' },
      origenArchivo: { type: 'string' },
      motorOcr: { type: 'string' },
      notas: { type: 'string' },
      documentoPadreUid: { type: 'string' },
      payload: { type: 'object', description: 'Ficha de Compras diarias (totales, líneas, retenciones)' },
      validacion: {
        type: 'array',
        description: 'Avisos de validación fiscal calculados al leer',
        items: {
          type: 'object',
          properties: {
            nivel: { type: 'string', enum: ['error', 'aviso'] },
            campo: { type: 'string' },
            mensaje: { type: 'string' }
          }
        }
      },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' }
    }
  },
  ResumenCompras: {
    type: 'object',
    properties: {
      documentos: { type: 'integer' },
      filasFactura: { type: 'integer' },
      filasRetencion: { type: 'integer' },
      proveedores: { type: 'integer' },
      totalComprasIVA: { type: 'number' },
      noGravadas: { type: 'number' },
      baseNacional: { type: 'number' },
      creditoFiscalNac: { type: 'number' },
      baseImportacion: { type: 'number' },
      creditoFiscalImp: { type: 'number' },
      retIVA: { type: 'number' },
      igtf: { type: 'number' }
    }
  },
  TableInfo: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'proveedores' },
      columns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            dataType: { type: 'string', example: 'character varying' },
            udtName: { type: 'string' },
            isNullable: { type: 'boolean' },
            isPk: { type: 'boolean' }
          }
        }
      },
      pk: { type: 'array', items: { type: 'string' } }
    }
  },
  TableList: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      tables: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            rows: { type: 'integer', description: 'Cantidad de filas' }
          }
        }
      }
    }
  },
  RowSet: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      table: { $ref: '#/components/schemas/TableInfo' },
      total: { type: 'integer' },
      limit: { type: 'integer' },
      offset: { type: 'integer' },
      rows: { type: 'array', items: { type: 'object', additionalProperties: true } }
    }
  },
  SyncResult: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      inserted: { type: 'integer' },
      updated: { type: 'integer' }
    }
  },
  CaptchaResp: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      imageBase64: { type: 'string', description: 'Imagen JPEG en base64 (sin el prefijo data:)' },
      cookies: { type: 'array', items: { type: 'string' } }
    }
  },
  VerifyResp: {
    type: 'object',
    properties: {
      ok: { type: 'boolean' },
      rif: { type: 'string' },
      nombreRazon: { type: 'string' },
      porcentajeContribucion: { type: 'number', nullable: true },
      condicion: { type: 'string' },
      fromCache: { type: 'boolean' },
      captchaError: { type: 'boolean' },
      notFound: { type: 'boolean' }
    }
  }
}

// --- Helpers para no repetir boilerplate ---

const jsonOk = (desc, schema) => ({
  description: desc,
  content: { 'application/json': { schema } }
})

const badRequest = { description: 'Solicitud inválida', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
const serverError = { description: 'Error interno', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
const dbDown = { description: 'Base de datos no disponible (503/409)', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
const notFound = { description: 'No encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }

const body = (schema, example) => ({
  required: true,
  content: { 'application/json': { schema, ...(example ? { example } : {}) } }
})

const str = (d) => ({ type: 'string', description: d })
const num = (d) => ({ type: 'number', description: d })

// Lista de RIFs/UIDs aceptada tanto como array directo como envuelta
const listaDe = (campo, itemSchema) => ({
  oneOf: [
    { type: 'array', items: itemSchema },
    { type: 'object', properties: { [campo]: { type: 'array', items: itemSchema } }, required: [campo] }
  ],
  description: `Array directo o wrapper { "${campo}": [...] }`
})

const paths = {
  // ---------- General ----------
  '/health': {
    get: {
      tags: ['General'],
      summary: 'Salud de la API',
      description: 'Usado por el frontend para saber si la API está viva. `db: "ok"` confirma que respondió PostgreSQL.',
      responses: { 200: jsonOk('OK', { $ref: '#/components/schemas/Health' }) }
    }
  },
  '/': {
    get: {
      tags: ['General'],
      summary: 'Identidad del servicio',
      responses: { 200: jsonOk('OK', { $ref: '#/components/schemas/Ok' }) }
    }
  },

  // ---------- SENIAT ----------
  '/captcha': {
    post: {
      tags: ['SENIAT'],
      summary: 'Obtener captcha del SENIAT',
      description: 'Descarga el formulario BuscaRif y su captcha. Devuelve la imagen en base64 y las cookies que hay que reenviar en `/verify`.',
      responses: {
        200: jsonOk('Captcha listo', { $ref: '#/components/schemas/CaptchaResp' }),
        502: { description: 'SENIAT no respondió', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
      }
    }
  },
  '/lookup': {
    post: {
      tags: ['SENIAT'],
      summary: 'Buscar RIF en caché local',
      description: 'Solo consulta `rif_cache` (PostgreSQL). No toca el SENIAT.',
      requestBody: body({ type: 'object', properties: { rif: str('RIF a buscar') }, required: ['rif'] }, { rif: 'J000077029' }),
      responses: {
        200: jsonOk('Resultado', { $ref: '#/components/schemas/VerifyResp' }),
        400: badRequest
      }
    }
  },
  '/verify': {
    post: {
      tags: ['SENIAT'],
      summary: 'Verificar RIF contra el SENIAT',
      description: 'Envía el captcha al SENIAT, guarda el resultado en `rif_cache` y devuelve los datos. Usa `forceRefresh: true` para ignorar la caché.',
      requestBody: body({
        type: 'object',
        required: ['rif', 'codigo'],
        properties: {
          rif: str('RIF sin guiones'),
          codigo: str('Texto del captcha'),
          cookies: { type: 'array', items: { type: 'string' }, description: 'Cookies devueltas por /captcha' },
          forceRefresh: { type: 'boolean' }
        }
      }, { rif: 'J000077029', codigo: 'ABCD', cookies: [], forceRefresh: false }),
      responses: {
        200: jsonOk('Datos del contribuyente', { $ref: '#/components/schemas/VerifyResp' }),
        400: badRequest,
        502: { description: 'Fallo la consulta al SENIAT', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
      }
    }
  },

  // ---------- Maestros ----------
  '/accounts': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar plan de cuentas contables',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, cuentas: { type: 'array', items: { $ref: '#/components/schemas/Cuenta' } } } }),
        503: dbDown
      }
    }
  },
  '/accounts/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Importar plan de cuentas (upsert por codigo)',
      requestBody: body(listaDe('cuentas', { $ref: '#/components/schemas/Cuenta' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/conceptos_islr': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar conceptos de retención ISLR',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, conceptos: { type: 'array', items: { $ref: '#/components/schemas/ConceptoISLR' } } } }),
        503: dbDown
      }
    }
  },
  '/conceptos_islr/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Importar conceptos ISLR (upsert por codigo)',
      requestBody: body(listaDe('conceptos', { $ref: '#/components/schemas/ConceptoISLR' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/proveedores': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar proveedores',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, proveedores: { type: 'array', items: { $ref: '#/components/schemas/Proveedor' } } } }),
        503: dbDown
      }
    }
  },
  '/proveedores/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Importar proveedores (upsert por rif)',
      requestBody: body(listaDe('proveedores', { $ref: '#/components/schemas/Proveedor' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/proveedores/delete': {
    post: {
      tags: ['Maestros'],
      summary: 'Eliminar proveedores por RIF',
      requestBody: body(listaDe('rif', { type: 'string' })),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, eliminados: { type: 'integer' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/articulos': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar artículos',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, articulos: { type: 'array', items: { $ref: '#/components/schemas/Articulo' } } } }),
        503: dbDown
      }
    }
  },
  '/articulos/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Importar artículos (upsert por codigo)',
      requestBody: body(listaDe('articulos', { $ref: '#/components/schemas/Articulo' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/articulos/delete': {
    post: {
      tags: ['Maestros'],
      summary: 'Eliminar artículos por uid',
      requestBody: body(listaDe('uid', { type: 'string' })),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, eliminados: { type: 'integer' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/activos-fijos': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar activos fijos',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, activos: { type: 'array', items: { $ref: '#/components/schemas/ActivoFijo' } } } }),
        503: dbDown
      }
    }
  },
  '/activos-fijos/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Importar activos fijos (upsert por codigo)',
      requestBody: body(listaDe('activos', { $ref: '#/components/schemas/ActivoFijo' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/activos-fijos/delete': {
    post: {
      tags: ['Maestros'],
      summary: 'Eliminar activos fijos por uid',
      requestBody: body(listaDe('uid', { type: 'string' })),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, eliminados: { type: 'integer' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/parametros': {
    get: {
      tags: ['Maestros'],
      summary: 'Listar parámetros (empresa, UT, tasas)',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, parametros: { type: 'array', items: { type: 'object', properties: { clave: { type: 'string' }, valor: { type: 'object', additionalProperties: true } } } } } }),
        503: dbDown
      }
    }
  },
  '/parametros/sync': {
    post: {
      tags: ['Maestros'],
      summary: 'Guardar parámetros (upsert por clave)',
      requestBody: body(listaDe('parametros', { type: 'object', properties: { clave: str('Clave única'), valor: { type: 'object', additionalProperties: true } }, required: ['clave'] })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },

  // ---------- Documentos no fiscales ----------
  '/documentos-no-fiscales': {
    get: {
      tags: ['Documentos no fiscales'],
      summary: 'Listar documentos no fiscales',
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, documentos: { type: 'array', items: { $ref: '#/components/schemas/DocumentoNoFiscal' } } } }),
        503: dbDown
      }
    }
  },
  '/documentos-no-fiscales/sync': {
    post: {
      tags: ['Documentos no fiscales'],
      summary: 'Importar documentos no fiscales (upsert por uid)',
      requestBody: body(listaDe('documentos', { $ref: '#/components/schemas/DocumentoNoFiscal' })),
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/SyncResult' }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/documentos-no-fiscales/delete': {
    post: {
      tags: ['Documentos no fiscales'],
      summary: 'Eliminar documentos no fiscales por uid',
      requestBody: body(listaDe('uid', { type: 'string' })),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, eliminados: { type: 'integer' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },

  // ---------- Libro de Compras ----------
  '/compras/documentos': {
    get: {
      tags: ['Compras'],
      summary: 'Listar documentos del Libro de Compras',
      description: 'Con filtros por fecha, RIF, estado y texto libre. Cada documento trae su `validacion` (avisos fiscales).',
      parameters: [
        { name: 'desde', in: 'query', schema: { type: 'string' }, description: 'Fecha inicio (AAAA-MM-DD o serial de Excel)' },
        { name: 'hasta', in: 'query', schema: { type: 'string' }, description: 'Fecha fin' },
        { name: 'rif', in: 'query', schema: { type: 'string' }, description: 'RIF del proveedor (parcial)' },
        { name: 'proveedor', in: 'query', schema: { type: 'string' } },
        { name: 'estado', in: 'query', schema: { type: 'string' }, example: 'BORRADOR' },
        { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Búsqueda libre (nombre, RIF, facturas, comprobante)' },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 500, maximum: 5000 } },
        { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } }
      ],
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, documentos: { type: 'array', items: { $ref: '#/components/schemas/DocumentoCompra' } }, total: { type: 'integer' }, limit: { type: 'integer' }, offset: { type: 'integer' } } }),
        503: dbDown, 500: serverError
      }
    },
    post: {
      tags: ['Compras'],
      summary: 'Crear o editar un documento (upsert por uid)',
      requestBody: body({ type: 'object', properties: { documento: { $ref: '#/components/schemas/DocumentoCompra' } }, description: 'Acepta también el documento directamente en la raíz' }),
      responses: {
        200: jsonOk('Guardado', { type: 'object', properties: { ok: { type: 'boolean' }, documento: { $ref: '#/components/schemas/DocumentoCompra' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },
  '/compras/documentos/resumen': {
    get: {
      tags: ['Compras'],
      summary: 'Totales del Libro de Compras',
      description: 'Agrega documentos, bases, créditos fiscales, retenciones e IGTF. Acepta los mismos filtros de fecha que el listado.',
      parameters: [
        { name: 'desde', in: 'query', schema: { type: 'string' } },
        { name: 'hasta', in: 'query', schema: { type: 'string' } }
      ],
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, resumen: { $ref: '#/components/schemas/ResumenCompras' } } }),
        503: dbDown, 500: serverError
      }
    }
  },
  '/compras/documentos/{uid}': {
    get: {
      tags: ['Compras'],
      summary: 'Detalle de un documento',
      parameters: [{ name: 'uid', in: 'path', required: true, schema: { type: 'string' } }],
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, documento: { $ref: '#/components/schemas/DocumentoCompra' } } }),
        404: notFound, 503: dbDown, 500: serverError
      }
    },
    put: {
      tags: ['Compras'],
      summary: 'Editar un documento existente',
      parameters: [{ name: 'uid', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: body({ type: 'object', properties: { documento: { $ref: '#/components/schemas/DocumentoCompra' } } }),
      responses: {
        200: jsonOk('Guardado', { type: 'object', properties: { ok: { type: 'boolean' }, documento: { $ref: '#/components/schemas/DocumentoCompra' } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    },
    delete: {
      tags: ['Compras'],
      summary: 'Eliminar un documento',
      parameters: [{ name: 'uid', in: 'path', required: true, schema: { type: 'string' } }],
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, eliminado: { type: 'integer' } } }),
        404: notFound, 503: dbDown, 500: serverError
      }
    }
  },
  '/compras/documentos/sync': {
    post: {
      tags: ['Compras'],
      summary: 'Sincronizar documentos en lote',
      description: 'Recorre la lista, hace upsert de cada uno y reporta los que fallaron sin abortar el resto.',
      requestBody: body({ oneOf: [{ type: 'array', items: { $ref: '#/components/schemas/DocumentoCompra' } }, { type: 'object', properties: { documentos: { type: 'array', items: { $ref: '#/components/schemas/DocumentoCompra' } } } }] }),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, guardados: { type: 'integer' }, errores: { type: 'array', items: { type: 'object' } } } }),
        400: badRequest, 503: dbDown, 500: serverError
      }
    }
  },

  // ---------- Admin: base de datos ----------
  '/admin/status': {
    get: {
      tags: ['Admin - Base de datos'],
      summary: 'Estado del pool, Docker y listado de tablas',
      responses: { 200: jsonOk('OK', { type: 'object', additionalProperties: true }) }
    }
  },
  '/admin/db/up': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Levantar PostgreSQL con Docker',
      description: 'Requiere Docker Desktop en el PATH. Si ya hay pool activo responde `{ ok: true, already: true }`.',
      responses: {
        200: jsonOk('OK', { type: 'object', additionalProperties: true }),
        500: serverError
      }
    }
  },
  '/admin/db/down': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Detener PostgreSQL (Docker)',
      responses: { 200: jsonOk('OK', { $ref: '#/components/schemas/Ok' }), 500: serverError }
    }
  },
  '/admin/db/connect': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Conectar una DATABASE_URL manual',
      description: 'Valida la conexión, la escribe en el .env de la raíz, reconstruye el pool y aplica el esquema.',
      requestBody: body({ type: 'object', required: ['url'], properties: { url: str('postgres://usuario:clave@host:puerto/base') } }),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, url: str('URL enmascarada') } }),
        400: badRequest, 500: serverError
      }
    }
  },
  '/admin/tables': {
    get: {
      tags: ['Admin - Base de datos'],
      summary: 'Listar tablas con su cantidad de filas',
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/TableList' }),
        409: dbDown, 500: serverError
      }
    }
  },
  '/admin/tables/{name}': {
    get: {
      tags: ['Admin - Base de datos'],
      summary: 'Columnas, claves primarias y filas de una tabla',
      parameters: [
        { name: 'name', in: 'path', required: true, schema: { type: 'string' }, description: 'Nombre de tabla (solo minúsculas, dígitos y guion bajo)' },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 100, maximum: 500 } },
        { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
        { name: 'order', in: 'query', schema: { type: 'string' }, description: 'Columna por la que ordenar' }
      ],
      responses: {
        200: jsonOk('OK', { $ref: '#/components/schemas/RowSet' }),
        400: badRequest, 404: notFound, 409: dbDown, 500: serverError
      }
    }
  },
  '/admin/tables/{name}/rows': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Insertar una fila',
      parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: body({ type: 'object', additionalProperties: true, description: 'Objeto con nombres de columna de la tabla destino' }),
      responses: {
        201: jsonOk('Creada', { type: 'object', properties: { ok: { type: 'boolean' }, row: { type: 'object', additionalProperties: true } } }),
        400: badRequest, 409: dbDown, 500: serverError
      }
    },
    put: {
      tags: ['Admin - Base de datos'],
      summary: 'Actualizar una fila por su clave primaria',
      parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: body({ type: 'object', required: ['key', 'row'], properties: { key: { type: 'object', additionalProperties: true, description: 'Valores de la PK' }, row: { type: 'object', additionalProperties: true } } }),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, row: { type: 'object', additionalProperties: true } } }),
        400: badRequest, 404: notFound, 409: dbDown, 500: serverError
      }
    },
    delete: {
      tags: ['Admin - Base de datos'],
      summary: 'Eliminar filas por clave primaria',
      parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: {
        required: true,
        description: 'Array de claves, o { keys: [...] }, o { key: {...} }',
        content: {
          'application/json': {
            schema: {
              oneOf: [
                { type: 'array', items: { type: 'object', additionalProperties: true } },
                {
                  type: 'object',
                  properties: {
                    keys: { type: 'array', items: { type: 'object', additionalProperties: true } },
                    key: { type: 'object', additionalProperties: true }
                  }
                }
              ]
            }
          }
        }
      },
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, deleted: { type: 'integer' } } }),
        400: badRequest, 409: dbDown, 500: serverError
      }
    }
  },
  '/admin/export/all': {
    get: {
      tags: ['Admin - Base de datos'],
      summary: 'Exportar toda la base de datos',
      parameters: [{ name: 'fmt', in: 'query', schema: { type: 'string', enum: ['sql', 'json'], default: 'sql' } }],
      responses: {
        200: { description: 'Archivo descargable', content: { 'application/sql': { schema: { type: 'string' } }, 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
        400: badRequest, 409: dbDown, 500: serverError
      }
    }
  },
  '/admin/export/{name}': {
    get: {
      tags: ['Admin - Base de datos'],
      summary: 'Exportar una tabla',
      parameters: [
        { name: 'name', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'fmt', in: 'query', schema: { type: 'string', enum: ['csv', 'json', 'sql'], default: 'csv' } }
      ],
      responses: {
        200: { description: 'Archivo descargable', content: { 'text/csv': { schema: { type: 'string' } }, 'application/json': { schema: { type: 'object', additionalProperties: true } }, 'application/sql': { schema: { type: 'string' } } } },
        400: badRequest, 409: dbDown, 500: serverError
      }
    }
  },
  '/admin/import/sql': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Ejecutar un script SQL',
      description: 'Ejecuta el contenido tal cual. Máximo 50 MB.',
      requestBody: body({ type: 'object', required: ['content'], properties: { content: str('Script SQL') } }),
      responses: { 200: jsonOk('OK', { $ref: '#/components/schemas/Ok' }), 400: badRequest, 409: dbDown, 500: serverError }
    }
  },
  '/admin/import/{name}': {
    post: {
      tags: ['Admin - Base de datos'],
      summary: 'Importar filas en una tabla (upsert por PK)',
      parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }],
      requestBody: body({ type: 'object', required: ['fmt', 'content'], properties: { fmt: { type: 'string', enum: ['csv', 'json'] }, content: str('Contenido del archivo') } }),
      responses: {
        200: jsonOk('OK', { type: 'object', properties: { ok: { type: 'boolean' }, imported: { type: 'integer' } } }),
        400: badRequest, 409: dbDown, 500: serverError
      }
    }
  }
}

export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'DualLedger API',
    version: '1.0.0',
    description: [
      'API independiente del frontend DualLedger: consulta de RIF (SENIAT), maestros contables,',
      'Libro de Compras y administración de la base de datos PostgreSQL.',
      '',
      '**Base URL local:** `http://127.0.0.1:8787/api`',
      '',
      '### Autenticación',
      'Hoy no hay autenticación: las rutas `/admin/*` quedan abiertas (solo para uso local/desarrollo).',
      'En producción hay que protegerlas o desactivarlas.'
    ].join('\n')
  },
  servers: [
    { url: 'http://127.0.0.1:8787/api', description: 'Desarrollo local' }
  ],
  tags: TAGS,
  paths,
  components: { schemas }
}

export default spec
