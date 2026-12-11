import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importX from 'eslint-plugin-import-x';
import prettier from 'eslint-config-prettier';

/**
 * ESLint — same policy as the practice framework's root eslint.config.mjs,
 * scoped to this independent project:
 *  - no `any` (error)
 *  - downward dependency direction: src/ never imports steps/ or features/
 *  - no circular imports
 *  - locator policy: raw CSS / XPath locators are forbidden in steps.
 */

const importSettings = {
  'import-x/resolver': {
    typescript: { alwaysTryTypes: true, project: ['./tsconfig.json'] },
  },
};

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '.features-gen/**', 'test-results/**', 'reports/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'steps/**/*.ts', 'verification/**/*.ts', 'playwright.config.ts', 'playwright.verify.config.ts'],
    settings: importSettings,
    plugins: { 'import-x': importX },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-empty-pattern': 'off',
      'import-x/no-cycle': 'error',
      'import-x/no-unresolved': 'off',
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src',
              from: ['./steps', './features'],
              message:
                'Dependency direction is downward: src/ must not import from steps/ or features/.',
            },
            {
              target: ['./src/pages', './src/components'],
              from: ['./steps', './features'],
              message:
                'Page/component objects must not import from steps/ or features/ — steps consume them, not the other way round.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['dashboard/**/*.mjs', 'scripts/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
  {
    files: ['steps/**/*.ts'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name='locator'] Literal[value=/^(\\/\\/|xpath=)/]",
          message: 'XPath locators are forbidden. Use getByTestId/getByRole.',
        },
        {
          selector: "CallExpression[callee.property.name='locator'] > Literal:first-child",
          message: 'Raw CSS locators are forbidden in steps. Use getByTestId/getByRole.',
        },
      ],
    },
  },
  prettier,
);
