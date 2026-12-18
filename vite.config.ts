import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so GitHub Pages subpath deployments work cleanly with Hash routing
export default defineConfig({
  base: './',
  plugins: [react()],
});
