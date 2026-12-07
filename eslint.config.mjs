import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  stylistic.configs.customize(),
  {
    rules: {
      '@stylistic/max-len': ['error', { code: 95, ignoreUrls: true }],
      'no-console': 'error',
    },
  },
)
