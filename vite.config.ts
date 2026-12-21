import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' — build działa z dowolnego podkatalogu GitHub Pages
// (https://uzytkownik.github.io/repo/) bez przepisywania ścieżek.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
