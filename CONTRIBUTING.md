# Contributing — DualLedger

Guía para trabajar en DualLedger sin romper nada. Si es tu primera vez
aquí, léela completa antes de hacer el primer push.

## Los repositorios

| Repo | Qué es | Stack |
|---|---|---|
| **DualLedger** (este) | Interfaz de usuario | Vue 3 + Vite |
| **DualLedger-API** | API y base de datos | Cloudflare Workers + PostgreSQL (Neon) |

Los dos se desarrollan en paralelo y se publican juntos.

## Entorno local

```bash
npm install        # dependencias
npm run dev        # frontend en http://127.0.0.1:3000
```

- La API local corre en el **puerto 8787** (`npm run dev`; el 8888
  quedó retirado) y se conecta a la misma base de datos que producción
  (Neon). El apuntador vive en `.env` (no se commitea: está en
  `.gitignore`).
- **Credenciales**: se piden por el canal del equipo. Nunca se escriben
  en el repo, en commits ni en informes.

## Reglas de calidad (obligatorio antes de cada push)

```bash
npm run lint     # debe cerrar en 0 errores
npm test         # todos los tests en verde
npm run build    # debe compilar sin errores
```

Si alguno falla, no se sube. El CI ("Lint, tests y build") repite estas
tres verificaciones en cada push y **bloquea el despliegue** si falla.

## Flujo de ramas

- **Ambos colaboradores suben sin pedir autorización.** No hay
  protecciones de rama ni aprobaciones pendientes: quien trabaja pushea
  cuando quiere, directo a `develop`:
  ```bash
  git push origin develop
  ```
- Todo el trabajo se hace sobre **`develop`**.
- **`main` es productivo.** Es el único paso con acuerdo entre ambos:
  solo se actualiza con **luz verde** del responsable del proyecto:
  ```bash
  git push origin develop main
  ```
- Nunca se commitea directo a `main` (se publica siempre desde
  `develop` y solo cuando haya luz verde).

## Commits

Formato: `tipo: descripción corta en minúsculas` (el cuerpo explica el
qué y el porqué, en lenguaje humano).

```
feat(libros): libro de ventas agrupado por cuenta del plan
fix(ocr): corrige la detección del RIF en facturas
chore(env): .env.production apunta a la API correcta
```

Tipos: `feat` · `fix` · `refactor` · `chore` · `docs` · `test` · `style`

## CI y despliegue

- **ci.yml** — "Lint, tests y build": corre en cada push a `develop`
  y `main`.
- **deploy.yml** — "Deploy produccion (front)": compila con
  `VITE_API_URL` de producción y despliega a Cloudflare. Se dispara al
  llegar algo a `main` (o manual desde la pestaña Actions).

Producción: <https://dualledger.munii.workers.dev> (API:
<https://dualledger-api.munii.workers.dev/api>).

## Reglas de seguridad

- **Ningún secreto en el código**: tokens, claves API, contraseñas ni
  cadenas de conexión van en variables de entorno, no en el repo.
- Los informes y documentos para el cliente van en lenguaje humano.
- El usuario `consultor` (cuenta de prueba) está desactivado en
  producción a propósito; no se reactiva sin autorización.

## Checklist para enviar un cambio

1. `npm run lint` → 0 · `npm test` → verde · `npm run build` → OK
2. Commit con el formato de arriba
3. Push a `develop` y esperar el CI en verde
4. Revisar el cambio en local (`npm run dev`) antes de pedir luz verde
5. Pasar a `main` solo cuando el responsable diga luz verde
