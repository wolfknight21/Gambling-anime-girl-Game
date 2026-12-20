import { defineConfig } from 'vite';

// base relativa para que el build funcione en cualquier carpeta o servidor.
// three.js pesa ~500 KB, así que subimos el aviso de tamaño.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 800 } });
