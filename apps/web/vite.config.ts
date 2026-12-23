import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export function createBffProxy(target = process.env.VITE_BFF_ORIGIN ?? 'http://localhost:4100') {
  return {
    '/api': {
      target,
      changeOrigin: true,
      ws: true,
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: '../../static',
  server: {
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: ['localhost', '127.0.0.1', 'web'],
    proxy: createBffProxy(),
  },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } },
  build: {
    // noVNC usa await en el nivel superior.
    target: 'es2022',
    outDir: '../../.artifacts/v2-web',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          router: ['@tanstack/react-router', '@tanstack/react-query'],
        },
      },
    },
  },
});
