import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          recharts: ['recharts'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Optional local Node/Vercel API dev server on port 3001 if running `vercel dev` or local server
      '/api': {
        target: process.env.VITE_DEV_API_ORIGIN || 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
