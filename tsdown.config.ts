import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/browser.ts'],
  platform: 'neutral',
  dts: true,
})
