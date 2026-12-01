import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Load .env, .env.production, etc. from the project root.
  // The empty prefix '' loads ALL vars; we filter to VITE_* below.
  const env = loadEnv(mode, process.cwd(), '');

  // Wire VITE_* vars as plain globals so Rollup substitutes them directly,
  // bypassing Vite's internal import.meta.env override which can swallow
  // values from .env.production in certain Docker/CI environments.
  // constants.ts reads __VITE_xxx__ globals; all other files still use
  // import.meta.env.VITE_xxx which Vite handles normally in dev mode.
  const define: Record<string, string> = {
    __VITE_API_BASE_URL__:    JSON.stringify(env.VITE_API_BASE_URL    ?? ''),
    __VITE_APP_NAME__:        JSON.stringify(env.VITE_APP_NAME        ?? 'Fixit Blue Technology'),
    __VITE_PAYMENTS_API_URL__:JSON.stringify(env.VITE_PAYMENTS_API_URL ?? ''),
    __VITE_PAYMENTS_API_KEY__:JSON.stringify(env.VITE_PAYMENTS_API_KEY ?? ''),
    __VITE_MPESA_PAYBILL__:   JSON.stringify(env.VITE_MPESA_PAYBILL   ?? ''),
  };

  return {
    define,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            ui: ['lucide-react', 'react-hot-toast'],
          },
        },
      },
      chunkSizeWarningLimit: 600,
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
