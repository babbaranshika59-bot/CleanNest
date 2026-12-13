import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Our context / router files export a Provider component AND its hook (useAuth, useRouter...).
      // That is a normal React pattern; the rule only affects dev hot-reload, so we allow these names.
      'react-refresh/only-export-components': [
        'error',
        {
          allowExportNames: ['useAuth', 'useBookings', 'useFavorites', 'useNotifications', 'useRouter'],
        },
      ],
    },
  },
  {
    // Test helpers are never hot-reloaded in the browser, so this dev-only rule does not apply.
    files: ['src/test/**'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
])
