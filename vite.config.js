import process from 'node:process'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/picsocioracatalogue/' : '/',
  plugins: [
    tailwindcss(),
  ],
})