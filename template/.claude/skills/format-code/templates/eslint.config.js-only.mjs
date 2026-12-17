// ESLint 9+ flat config for a plain JavaScript (ESM) Node.js project. Rename to eslint.config.mjs.
// deps: eslint @eslint/js eslint-config-prettier globals
import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

export default defineConfig([
  globalIgnores(['dist/**', 'coverage/**', 'node_modules/**', 'public/vendor/**', '.claude/**']),
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
    rules: {
      'no-console': 'warn',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'require-await': 'error',
      'no-promise-executor-return': 'error',
      'no-throw-literal': 'error',
    },
  },
  {
    files: ['**/*.spec.js', '**/*.test.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
  prettier,
]);
