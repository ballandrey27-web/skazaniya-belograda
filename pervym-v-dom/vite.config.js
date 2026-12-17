import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

/** Копирует рантайм-ассеты и контент в dist: они лежат вне public/. */
function runtimeAssets() {
  return {
    name: 'pvd-runtime-assets',
    apply: 'build',
    closeBundle() {
      const root = process.cwd();
      for (const dir of ['assets', 'content']) {
        const from = resolve(root, dir);
        if (!existsSync(from)) continue;
        cpSync(from, resolve(root, 'dist', dir), { recursive: true });
      }
    },
  };
}

export default defineConfig({
  plugins: [runtimeAssets()],
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2400,
  },
});
