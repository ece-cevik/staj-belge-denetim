import { defineConfig } from 'vite';

/** Sunucuyu tek dosyada toplar; kural kodu tarayıcıyla ortaktır. */
export default defineConfig({
  publicDir: false,
  build: { ssr: 'sunucu/ana.ts', outDir: 'dist-sunucu', target: 'node22', rollupOptions: { external: [/^node:/], output: { entryFileNames: 'ana.js' } } },
  ssr: { noExternal: ['hono', '@hono/node-server', 'fflate'] },
});
