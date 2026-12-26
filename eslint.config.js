import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'dev-dist', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['scripts/**'], languageOptions: { globals: { console: 'readonly', process: 'readonly', Buffer: 'readonly' } } },
  {
    // Architecture rule: game logic stays engine-free so it can be tested without a browser.
    files: ['src/core/**', 'src/input/router.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['three', 'three/*', '**/render/*', '**/ui/*'] }],
      'no-restricted-globals': ['error', 'window', 'document'],
    },
  },
);
