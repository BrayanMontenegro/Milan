import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const resolve = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [{ find: '@web', replacement: resolve('./src/web') }],
  },
});
