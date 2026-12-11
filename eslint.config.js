import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default defineConfig(
  { ignores: ['dist/', 'coverage/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      // Regla 3 de arquitectura: toda la aleatoriedad pasa por el RNG con semilla.
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usa src/core/rng.ts (RNG con semilla).' },
      ],
    },
  },
  prettier,
);
