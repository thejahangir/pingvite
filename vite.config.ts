import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { vercelApi } from './dev/vercelApi';

export default defineConfig({
  plugins: [react(), vercelApi()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Libraries change less often than our code, so browsers keep them cached across releases.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
});
