import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: '/115Christmas/',
  plugins: [{
    name: 'shared-event-program',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const marker = '<!-- event-program-content -->';
        if (!html.includes(marker)) return html;
        const file = new URL('./src/integrations/event-program-content.html', import.meta.url);
        return html.replace(marker, () => readFileSync(file, 'utf8'));
      },
    },
  }],
  build: { rollupOptions: { input: {
    program: fileURLToPath(new URL('./program.html', import.meta.url)),
    invitation: fileURLToPath(new URL('./index.html', import.meta.url)),
    ar: fileURLToPath(new URL('./ar.html', import.meta.url)),
  } } },
  // The model library is first imported inside a lazy worker. Prebundle it so
  // the first camera activation does not trigger a dev-server page reload.
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
});
