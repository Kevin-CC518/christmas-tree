import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const isDev = mode === 'development';
    return {
      base: isDev ? '/' : './',
      server: {
        port: 3010,
        host: '0.0.0.0',
      },
      build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: mode === 'development',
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
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});