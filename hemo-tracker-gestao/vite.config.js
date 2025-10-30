import path from "path" // Importe o módulo 'path' do Node.js
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Adicione esta linha: mapeia '@' para a pasta 'src'
      "@": path.resolve(__dirname, "./src"), 
    },
  },
})