// Uydurma evrakları sitenin kendi okuyucusuyla çözüp deneme verisinin çözümlemelerini yazar: sunucu/ornek/cozum.json
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const K = new URL('../sunucu/ornek/', import.meta.url).pathname;
const s = await createServer({ server: { port: 4321 }, logLevel: 'error' });
await s.listen();
const t = await chromium.launch();
// Dosya adı verilirse yalnızca onlar yeniden çözülür.
const sec = process.argv.slice(2);
const cozum = sec.length ? JSON.parse(readFileSync(K + 'cozum.json', 'utf8')) : {};
const dosyalar = readdirSync(K).filter((f) => /^(basvuru|defter)-.*pdf$/.test(f) && (!sec.length || sec.some((x) => f.includes(x))));
try {
  await Promise.all([0, 1, 2].map(async () => {
    const p = await t.newPage();
    p.on('pageerror', (e) => console.log(e.message));
    await p.goto('http://localhost:4321/');
    while (dosyalar.length) {
      const f = dosyalar.shift();
      cozum[f] = await p.evaluate(async ([b, defter]) => {
        const d = new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], 'x.pdf');
        if (defter) {
          const { defterOku } = await import('/src/okuma/defter.ts');
          const { sayfalar, ozet } = await defterOku(d, { baslama: '2025-07-07', bitis: '2025-08-04', cumartesi: false });
          return { sayfalar, ozet };
        }
        const { belgeOku } = await import('/src/okuma/oku.ts');
        const o = await belgeOku(d);
        return { belge: o.belge, ozetler: o.ozetler, duzeltmeler: {}, kararlar: {} };
      }, [readFileSync(K + f).toString('base64'), f.startsWith('defter')]);
      console.log(f);
    }
  }));
  writeFileSync(K + 'cozum.json', JSON.stringify(cozum));
} finally {
  await t.close();
  await s.close();
}
process.exit(0);
