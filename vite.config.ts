import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * Content-Security-Policy for the built app. The API keys live in this page, so a script that got in somehow must
 * neither run nor send anything out: scripts only from the app itself (and the theme script, by its hash), requests
 * only to the four providers and to Ollama on this computer. Build only: the dev server needs inline scripts and its socket.
 */
const PROVIDERS = ['https://api.anthropic.com', 'https://api.openai.com', 'https://api.x.ai', 'https://generativelanguage.googleapis.com'];
const OLLAMA = ['http://localhost:*', 'http://127.0.0.1:*', 'http://[::1]:*'];
function csp(): Plugin {
  return {
    name: 'callback-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
      const policy = [
        "default-src 'self'",
        `script-src 'self' ${hashes.join(' ')}`,
        "worker-src 'self' blob:",
        `connect-src 'self' ${[...PROVIDERS, ...OLLAMA].join(' ')}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'none'",
      ].join('; ');
      return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

// base './': the build works from any folder, including an artifact or GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react(), csp()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // A fixed port, so the «Отладка в браузере» configuration in WebStorm opens the right address.
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
