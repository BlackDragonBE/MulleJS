import js from '@eslint/js'
import globals from 'globals'

// Only checks for mistakes; no formatting rules
export default [
  {
    files: ['src/**/*.js', 'tests/**/*.{js,mjs}', '*.mjs'],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // game and dbg: the window globals of the game, used in the page code of the tests
      globals: { ...globals.browser, ...globals.node, game: 'readonly', dbg: 'readonly' }
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }]
    }
  }
]
