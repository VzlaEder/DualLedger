# Empresa Matriz (plantilla) y herencia de configuración

**Especificación para el equipo de Backend** · DualLedger · 2026-12
**Estado:** propuesta de diseño · requiere aprobación antes de implementar
**Relacionado:** `INSTRUCCIONES-API-MULTIEMPRESA.md`, migración `0007_multiempresa.sql`

---

## 1. Resumen

Hoy cada empresa es un tenant completamente independiente: al crear una empresa
nueva arranca **vacía** y el usuario debe configurar a mano parámetros, plan de
cuentas, conceptos ISLR y alícuotas de IVA. Con varios clientes eso se vuelve
repetitivo y propenso a inconsistencias.

Se propone una **empresa matriz**: una empresa normal marcada como plantilla.
Al crear una empresa hija se puede **generar un snapshot** de los datos de la
matriz, y cuando la matriz **publica** un cambio (porcentajes, cuentas,
conceptos, atribuciones...), las hijas lo reciben:

- **Modo automático** (por defecto): el cambio se aplica en cuanto se publica.
- **Modo con confirmación**: cada hija ve los cambios como pendientes y los
  aplica cuando un administrador de esa empresa confirma (es el requisito de
  "exigir confirmación manual por empresa antes de aplicar actualizaciones
  masivas").

El aislamiento entre empresas sigue intacto: una hija nunca lee datos de otra
hija; solo hereda de la matriz a la que pertenece, y únicamente los módulos
marcados como heredables (§4).

---

## 2. Terminología

| Término | Significado |
|---|---|
| **Matriz** | Empresa marcada como plantilla (`empresas.es_matriz = true`). Puede tener 0..N hijas. |
| **Hija** | Empresa con `empresas.matriz_id = <id de la matriz>`. |
| **Snapshot** | Copia inicial de los datos heredables de la matriz, al crear la hija. |
| **Publicación** | Un cambio de la matriz que se difunde a las hijas (`matriz_publicaciones.version`). |
| **Herencia** | Valor de una tabla de la hija que proviene de la matriz (`origen = 'matriz'`). |
| **Override** | El usuario de la hija editó un valor heredado: pasa a `origen = 'local'` y la matriz deja de sobrescribirlo. |
| **Modo** | `auto` (aplica al publicar) o `confirmar` (queda pendiente hasta que la hija confirme). |

---

## 3. Modelo de datos

### 3.1 Tabla `empresas` (nueva)

Hoy la lista de empresas vive **solo en `localStorage` del front**
(`dualledger.empresas.v1`), mientras sus datos viven en IndexedDB y en
PostgreSQL. Eso hace que un borrado de `localStorage` "pierda" clientes. Esta
migración mueve la lista al servidor (la fuente de verdad pasa a ser la BD).

```sql
CREATE TABLE IF NOT EXISTS empresas (
  id            TEXT PRIMARY KEY,              -- 'emp-1', 'emp-030d9809', ...
  nombre        TEXT NOT NULL,
  rif           TEXT NOT NULL,
  es_matriz     BOOLEAN NOT NULL DEFAULT FALSE,
  matriz_id     TEXT REFERENCES empresas(id) ON DELETE SET NULL,
  modo_herencia TEXT NOT NULL DEFAULT 'auto'
                 CHECK (modo_herencia IN ('auto', 'confirmar')),
  version_aplicada INTEGER NOT NULL DEFAULT 0, -- última publicación aplicada
  activa        BOOLEAN NOT NULL DEFAULT TRUE, -- baja lógica
  creada_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_empresas_rif ON empresas (UPPER(rif));
-- Una empresa no puede ser matriz de sí misma (se valida en la API, CHECK simple):
ALTER TABLE empresas ADD CONSTRAINT chk_empresas_no_self CHECK (matriz_id IS DISTINCT FROM id);
-- Semilla: la empresa que ya usa todo el mundo.
INSERT INTO empresas (id, nombre, rif) VALUES ('emp-1', 'GRUPO HIERROCA', 'J-500821484')
ON CONFLICT (id) DO NOTHING;
```

### 3.2 Versionado y publicaciones

```sql
-- Cada "publicación" es un cambio confirmado de la matriz.
CREATE TABLE IF NOT EXISTS matriz_publicaciones (
  id          SERIAL PRIMARY KEY,
  matriz_id   TEXT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  version     INTEGER NOT NULL,               -- 1, 2, 3... por matriz
  autor       TEXT NOT NULL,                  -- usuario que publicó
  fecha       TIMESTAMPTZ NOT NULL DEFAULT now(),
  resumen     JSONB NOT NULL DEFAULT '{}'::jsonb, -- {modulos: {...}, cambios: N}
  UNIQUE (matriz_id, version)
);

-- Cambios pendientes por hija (solo modo 'confirmar').
CREATE TABLE IF NOT EXISTS matriz_pendientes (
  empresa_id  TEXT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  publicacion_id INTEGER NOT NULL REFERENCES matriz_publicaciones(id) ON DELETE CASCADE,
  estado      TEXT NOT NULL DEFAULT 'pendiente'
               CHECK (estado IN ('pendiente', 'aplicado', 'descartado')),
  resuelto_en TIMESTAMPTZ,
  PRIMARY KEY (empresa_id, publicacion_id)
);
```

### 3.3 Marca de origen en las tablas heredables

Para saber qué filas de la hija vienen de la matriz y detectar overrides:

```sql
ALTER TABLE parametros       ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'local';
ALTER TABLE cuentas_contables ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'local';
ALTER TABLE cuentas_contables ADD COLUMN IF NOT EXISTS actualizada_en TIMESTAMPTZ;
ALTER TABLE conceptos_islr   ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'local';
ALTER TABLE alicuotas_iva    ADD COLUMN IF NOT EXISTS origen TEXT NOT NULL DEFAULT 'local';
-- origen: 'local' (propio o editado) | 'matriz' (heredado, la matriz manda)
```

> Si una tabla no tiene `actualizada_en`, la detección de overrides se hace
> únicamente con `origen`: al editar desde la API un valor heredado se pone
> `origen = 'local'` (ver §5.3).

### 3.4 Migración completa

Archivo: `server/migrations/0011_empresa_matriz.sql` (idempotente, mismo estilo
que las anteriores). Incluye todo lo de 3.1–3.3 y deja `origen = 'matriz'`
solo cuando corresponda (al crear el snapshot).

---

## 4. Qué se hereda y qué no

| Módulo / tabla | ¿Hereda? | Política |
|---|---|---|
| `parametros` (tasas IVA/IGTF, UT, datos de empresa...) | ✅ SÍ | Overwrite si `origen != 'local'` |
| `cuentas_contables` (plan de cuentas) | ✅ SÍ | Upsert; no se borran cuentas usadas localmente |
| `conceptos_islr` | ✅ SÍ | Upsert por `(empresa_id, codigo)` |
| `alicuotas_iva` | ✅ SÍ | Upsert por `(empresa_id, tipo)` |
| `reglas_cuentas` (aprendizaje del motor) | ❌ NO | Es aprendizaje local de la empresa |
| `proveedores` / `articulos` / `activos_fijos` | ❌ NO | Datos operativos propios |
| `compras_documentos` / `documentos_no_fiscales` | ❌ NO | Datos operativos propios |
| `numeradores_serie` | ❌ NO | Secuencias operativas |
| `rif_cache` | ❌ NO | Público y global (SENIAT) |
| `usuarios` | ❌ NO | Archivo JSON por instalación |
| Nómina, retenciones a trabajadores, estados contables (hoy **solo IndexedDB**) | ⚠️ Después | Ver §13 (decisión abierta) |

---

## 5. Política de propagación

### 5.1 Publicar (matriz)

`POST /matriz/publicar` (solo administrador de la matriz):

1. Lee el estado actual de la matriz de las tablas heredables.
2. Compara con la última publicación (`resumen` guardado) y calcula el diff.
   Si no hay cambios → `409 { error: 'No hay cambios nuevos' }`.
3. `version = version_actual + 1` e inserta en `matriz_publicaciones`.
4. Para cada hija con `modo_herencia = 'auto'`: aplica el diff **en su propia
   transacción** (nunca una transacción gigante para todas: si una falla, las
   demás siguen) y actualiza su `version_aplicada`.
5. Para cada hija con `modo_herencia = 'confirmar'`: inserta filas
   `pendiente` en `matriz_pendientes`.
6. Devuelve `{ version, aplicadas: N, pendientes: M, resumen }`.

### 5.2 Aplicar (hija)

Reglas por fila, en este orden:

1. **Override**: si la fila de la hija tiene `origen = 'local'`, **no se toca**
   (el usuario la personalizó a propósito).
2. **Existencia**: si la fila no existe en la hija, se inserta con
   `origen = 'matriz'`.
3. **Actualización**: si existe con `origen = 'matriz'`, se actualiza.

Los **borrados** de la matriz **no se propagan** por defecto (una cuenta pudo
ser usada en documentos de la hija). Si se quiere soportar, será con una
publicación especial "desactivar cuenta" que la hija confirme siempre.

Todo se aplica dentro de una transacción por hija:

```sql
BEGIN;
  -- upserts con origen = 'matriz' ...
  UPDATE empresas SET version_aplicada = $v WHERE id = $empresa;
COMMIT;
```

### 5.3 Override (hijo edita algo heredado)

En los endpoints de escritura (`/parametros/sync`, `/accounts/sync`, etc.):

- Si el payload trae `origen = 'matriz'` (o no trae y existe la fila heredada),
  la API **conserva** el valor de la matriz salvo que el usuario marque
  explícitamente `override: true`.
- Con `override: true` se escribe el valor y `origen = 'local'`.
- `POST /empresas/:id/parametros/:clave/restablecer` vuelve a copiar el valor
  de la matriz y `origen = 'matriz'`.

### 5.4 Idempotencia

Aplicar dos veces la misma publicación no debe duplicar nada: los upserts usan
las PK existentes y `version_aplicada` evita reaplicar (salvo `force: true`).

---

## 6. API REST

Todas las rutas requieren JWT salvo indicación. El contexto de empresa sigue
viniendo en `X-Empresa-Id` para las rutas de negocio; las rutas de empresas y
matriz lo validan además contra el usuario (§8).

### 6.1 Empresas

```
GET /empresas
→ 200 { empresas: [{ id, nombre, rif, esMatriz, matrizId, modoHerencia,
                     versionAplicada, pendientes: 2 }] }

POST /empresas
 body: { nombre, rif, esMatriz?, matrizId?, generarDesdeMatriz?: boolean,
         modoHerencia?: 'auto'|'confirmar' }
→ 201 { empresa: {...}, snapshot: { parametros: 8, cuentas: 185, conceptos: 55,
        alicuotas: 3 } | null }
 errores: 400 { error: '...' } | 409 { error: 'Ya existe una empresa con ese RIF' }

PUT /empresas/:id
 body: { nombre?, rif?, matrizId?, modoHerencia?, esMatriz? }
→ 200 { empresa } | 400 | 404

DELETE /empresas/:id          (baja lógica: activa = false)
→ 200 | 400 { error: 'No puedes eliminar la empresa activa' }
      | 409 { error: 'La matriz tiene empresas hijas: desvincúlalas primero' }
```

### 6.2 Matriz

```
GET  /matriz/estado
→ 200 { matriz: { id, nombre, version },
        hijas: [{ id, nombre, modoHerencia, versionAplicada, pendientes }] }

POST /matriz/publicar          (rol Administrador)
 body: { modulos?: ['parametros','cuentas','conceptos','alicuotas'] }
→ 200 { version, aplicadas, pendientes, resumen }
→ 409 si no hay cambios

POST /empresas/:id/confirmar-matriz     (rol Administrador de la hija)
→ 200 { aplicadas: N, versionAplicada } | 404 | 409

GET  /empresas/:id/cambios-pendientes
→ 200 { pendientes: [{ publicacionId, version, fecha, resumen }] }

POST /empresas/:id/descartar-pendientes
→ 200 { descartados: N }

POST /empresas/:id/desvincular          (deja de heredar; los datos quedan)
→ 200 { empresa }
```

### 6.3 Compatibilidad con lo existente

- `GET /parametros` añade `origen` por clave (el front pinta el candado).
- `POST /parametros/sync` acepta `override` (§5.3).
- El resto de endpoints no cambian.

---

## 7. Reglas de negocio

1. **Un solo nivel** de herencia: una hija no puede ser matriz de otra
   (`400: 'Una empresa hija no puede ser matriz'`). Evita ciclos y mantiene
   la propagación simple. (Si se necesitara árbol, verificar ciclos con
   `WITH RECURSIVE` antes de aceptar.)
2. `es_matriz = true` ⇒ `matriz_id = NULL`.
3. No se puede **borrar** una matriz con hijas activas; primero se las
   desvincula o se borran las hijas.
4. Al borrar/desvincular una matriz, las hijas **conservan sus datos** (los
   heredados pasan a `origen = 'local'`) y quedan sin herencia.
5. Una hija **no puede cambiar de matriz** si tiene overrides... en realidad sí,
   pero la nueva matriz solo aplica a filas con `origen != 'local'`; documentar
   en la UI.
6. Solo un **administrador** puede crear/editar matrices y publicar.
7. La propagación **nunca** toca tablas no heredables (§4).
8. `empresas.rif` normalizado en mayúsculas; único (un RIF = un tenant).

---

## 8. Seguridad

- Hoy el back **confía** en `X-Empresa-Id`. Con varias empresas por base de
  datos eso es aceptable si cada instalación es de un solo cliente
  (administrador que maneja todos sus clientes). Si hay varios usuarios con
  acceso a subconjuntos distintos de empresas, debe añadirse una tabla
  `usuarios_empresas (usuario, empresa_id)` y un middleware que valide que el
  header pertenece al usuario:
  `403 { error: 'No tiene acceso a esa empresa' }`.
- Las rutas `/matriz/*` y `POST /empresas` exigen rol Administrador (se
  valida igual que hoy se valida `empresa_crear` en el front: el back es el
  que manda).
- No exponer datos de la matriz a las hijas más allá de lo heredable
  (documentos, proveedores, etc. de la matriz son privados de la matriz).

---

## 9. Compatibilidad y datos existentes

1. Ejecutar la migración: crea `empresas` con la semilla `emp-1`.
2. El front debe **migrar su lista de localStorage** a la BD: al iniciar,
   enviar sus empresas locales (`POST /empresas/migrar` o upserts idempotentes)
   la primera vez, y luego leer siempre de `GET /empresas` (localStorage queda
   como caché offline).
3. Empresas con datos en IndexedDB pero que ya no estén en localStorage: el
   front puede detectarlas por nombre de base (`dualledger-maestros__<id>`) y
   ofrecer "recuperar empresa" con nombre genérico (los datos no se pierden).
4. Las filas existentes quedan con `origen = 'local'` por el DEFAULT: nadie
   hereda nada hasta que se cree la primera matriz.

---

## 10. Impacto en el frontend (resumen)

- `src/utils/empresa.js` pasa a leer/escribir contra la API (con caché en
  localStorage para offline). Mantiene la misma interfaz (`empresaActiva`,
  `setEmpresaActiva`, `subscribeEmpresas`) para no tocar los 20+ consumidores.
- `EmpresaSwitcher.vue`: checkbox **"Generar datos desde matriz"** al crear,
  badge "Hija de <matriz>", indicador de pendientes y botón **Confirmar**.
- `SeniatSetup`/`MaestrosTab`: candado en parámetros heredados + botón
  "restablecer de la matriz".
- `X-Empresa-Id` sigue igual en `utils/api.js`.
- IndexedDB sigue una base por empresa: al confirmar cambios de matriz el front
  debe **recargar** la vista (o el usuario, al volver a entrar).

---

## 11. Criterios de aceptación (pruebas)

1. Crear una hija desde la matriz copia exactamente los datos heredables y
   **ninguno** de los no heredables (proveedores, documentos, reglas).
2. Cambiar un porcentaje en la matriz y publicar: la hija en modo `auto` lo ve
   al instante; la hija en `confirmar` sigue igual hasta confirmar.
3. Una hija que editó un parámetro (override) **no** se sobrescribe en la
   siguiente publicación, y `origen = 'local'` lo refleja.
4. "Restablecer de la matriz" vuelve a heredar.
5. Dos hijas distintas nunca ven datos de la otra (test de aislamiento
   existente sigue pasando).
6. No se puede crear un ciclo matriz→hija→matriz.
7. No se puede borrar una matriz con hijas.
8. Un usuario sin rol administrador recibe 403 en `/matriz/publicar`.
9. Aplicar la misma publicación dos veces no cambia nada la segunda vez.
10. Si una hija falla al aplicar, las demás aplican igual (transacciones
    independientes) y la fallida queda pendiente con error registrado.
11. `GET /empresas` devuelve `pendientes` correcto por hija.
12. El login y el aislamiento por `empresa_id` de la migración 0007 siguen
    funcionando sin cambios.

---

## 12. Plan por fases

| Fase | Alcance | Depende de |
|---|---|---|
| **F1** | Migración 0011 + tabla `empresas` + CRUD + migración del front | — |
| **F2** | Snapshot al crear hija (`generarDesdeMatriz`) | F1 |
| **F3** | Publicación + propagación en modo `auto` + versionado | F2 |
| **F4** | Modo `confirmar` + pendientes + overrides/restablecer | F3 |
| **F5** | Front: selector, badges, candados, confirmación | F4 |
| **F6** | (Opcional) Heredar módulos que hoy viven solo en IndexedDB (nómina, retenciones trabajadores) tras moverlos al servidor | §13 |

---

## 13. Decisiones abiertas

1. **Módulos solo-IndexedDB**: nómina, retenciones a trabajadores y estados
   contables no están en el servidor, así que la matriz no puede heredarlos
   hasta llevarlos a PostgreSQL. ¿Se hace ahora o después?
2. **Borrados**: ¿se propaga "desactivar cuenta" de la matriz? (recomendado:
   sí, pero como publicación que la hija siempre confirma).
3. **Modo por defecto**: `auto` (lo que pidió el cliente) o `confirmar`
   (más seguro). Recomendado: `auto` para parámetros y `confirmar` para plan
   de cuentas.
4. **Permisos**: ¿solo Administrador publica, o también un rol "Contador de
   la matriz"?
5. **Multi-base**: si cada cliente va a tener SU PROPIA base de datos (como
   pide el requisito original), la matriz solo aplica dentro de cada base.
   ¿La matriz será la empresa principal de cada base?
