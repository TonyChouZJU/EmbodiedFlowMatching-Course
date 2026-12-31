import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'katex', test: /node_modules\/katex\/dist\/katex.*js$/ },
            { name: 'three-core', test: /three\.core\.js$/ },
          ],
        },
      },
    },
  },
})
