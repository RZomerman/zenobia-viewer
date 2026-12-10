import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        tankTop: fileURLToPath(new URL('./tank-top.html', import.meta.url)),
      },
    },
  },
});
