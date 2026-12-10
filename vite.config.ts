import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const isDev = mode === 'development';
    const productionCsp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      "connect-src 'self' data: blob: https://cdn.jsdelivr.net https://storage.googleapis.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'none'",
    ].join('; ');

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
        chunkSizeWarningLimit: 600
      },
      plugins: [
        react(),
        tailwindcss(),
        {
          name: 'inject-production-csp',
          transformIndexHtml(html) {
            if (isDev) return html;
            return html.replace(
              '<head>',
              `<head>\n    <meta http-equiv="Content-Security-Policy" content="${productionCsp}" />`
            );
          },
        },
      ],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});