import { defineConfig } from 'vite';

/** Sunucuyu tek dosyada toplar; kural kodu tarayıcıyla ortaktır. `--mode vercel`, bütün bağımlılıkları içeren Vercel işlevini üretir. */
export default defineConfig(({ mode }) => {
  const vercel = mode === 'vercel';
  return {
    publicDir: false,
    build: {
      ssr: vercel ? 'sunucu/vercel.ts' : 'sunucu/ana.ts', outDir: vercel ? '.vercel/output/functions/api.func' : 'dist-sunucu', target: 'node22',
      rollupOptions: { external: [/^node:/, '@electric-sql/pglite', 'pg-native'], output: { entryFileNames: vercel ? 'index.js' : 'ana.js', chunkFileNames: '[name]-[hash].js' } },
    },
    ssr: { noExternal: vercel ? true : ['hono', '@hono/node-server', 'fflate'] },
  };
});
