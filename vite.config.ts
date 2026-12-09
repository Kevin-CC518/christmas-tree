import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: '/',
      server: {
        port: 3010,
        host: '0.0.0.0',
      },
      build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false,
        minify: 'esbuild',
        chunkSizeWarningLimit: 600,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('@mediapipe')) {
                  return 'mediapipe-vendor';
                }
                if (id.includes('@react-three/postprocessing') || id.includes('postprocessing')) {
                  return 'postprocessing-vendor';
                }
                if (id.includes('@react-three')) {
                  return 'r3f-vendor';
                }
                if (id.includes('three')) {
                  return 'three-vendor';
                }
                if (id.includes('react') || id.includes('scheduler')) {
                  return 'react-vendor';
                }
                return 'other-vendor';
              }
            }
          }
        }
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});