import js from '@eslint/js'
import globals from 'globals'
import pluginVue from 'eslint-plugin-vue'

// ============================================================
// DualLedger - Configuración ESLint (flat config, ESLint 10)
// ============================================================
// Ejecutar con:  npm run lint        (solo reporta)
//                npm run lint:fix    (corrige lo automático)
//
// Niveles:
//   - JS: recomendación oficial de ESLint (errores reales).
//   - Vue: flat/essential de eslint-plugin-vue (solo reglas de
//     corrección, sin estilo: no reescribe el formato del equipo).
// ============================================================

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'server/node_modules/**',
      'worker/node_modules/**',
      'coverage/**',
      '**/*.d.ts',
      // Scripts de depuración locales (no se commitean)
      'debug_*.mjs',
      // Herramientas/docs locales (fuera del app)
      'docs/**'
    ]
  },

  // Reglas base de ESLint para todos los archivos.
  js.configs.recommended,

  // Vue 3 (.vue): solo reglas de corrección (no de estilo).
  ...pluginVue.configs['flat/essential'],

  // Navegador + Node para el código del front (Vite inyecta
  // import.meta.env; algunos bundled usan process en cliente).
  {
    files: ['src/**/*.{js,mjs,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node }
    }
  },

  // Módulo compartido server+worker (shared/seniat.mjs): corre
  // tanto en Node como en workerd → globals de ambos entornos.
  {
    files: ['shared/**/*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node }
    }
  },

  // Entorno Node para tests, scripts, API y Worker.
  {
    files: [
      'tests/**/*.{js,mjs}',
      'scripts/**/*.{js,mjs}',
      // Utilidades de escritorio (capturas del manual, etc.)
      'tools/**/*.{js,mjs}',
      'server/**/*.{js,mjs}',
      'worker/**/*.{js,mjs}',
      '*.js',
      '*.mjs'
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node }
    }
  }
]
