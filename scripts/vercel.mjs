// Vercel yayın çıktısı (Build Output API): statik site + tek /api işlevi.
import { execSync } from 'node:child_process';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
const C = '.vercel/output', F = `${C}/functions/api.func`;
const sh = (k) => execSync(k, { stdio: 'inherit' });
rmSync(C, { recursive: true, force: true });
sh('npm run hazirla && npx tsc && npx vite build');
sh('npx vite build --config vite.sunucu.ts --mode vercel');
cpSync('dist', `${C}/static`, { recursive: true });
cpSync('sunucu/ornek', `${F}/ornek`, { recursive: true });
const json = (y, v) => writeFileSync(y, JSON.stringify(v, null, 2));
json(`${F}/package.json`, { type: 'module' });
// fra1 (Frankfurt), Neon'un Avrupa bölgesiyle aynı yerdedir.
json(`${F}/.vc-config.json`, { runtime: 'nodejs22.x', handler: 'index.js', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 60, regions: ['fra1'] });
json(`${C}/config.json`, {
  version: 3,
  routes: [
    { src: '/.*', headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }, continue: true },
    { src: '/assets/.*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '/motor/.*', headers: { 'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000' }, continue: true },
    { src: '/api/.*', dest: '/api' },
    { handle: 'filesystem' },
  ],
});
if (!process.env.DATABASE_URL) console.log('DATABASE_URL yok: rehber, takvim ve hızlı denetim çalışır. Başvuru için projeye Neon bağlayıp yeniden yayınla.');
