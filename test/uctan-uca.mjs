// Derlenmiş siteyi gerçek tarayıcıda açar, örnek belgeleri yükler ve kararları beklenenlerle karşılaştırır.
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const BEKLENEN = {
  'public/ornekler/ornek-1-sorunsuz.pdf': [],
  'public/ornekler/ornek-2-yapistirma-kase.pdf': [4, 7, 10, 11, 19, 20, 22],
  'public/ornekler/ornek-3-tarih-hatali.pdf': [1, 3, 8, 20, 21, 22, 25, 26],
  'public/ornekler/ornek-4-donem-ici.pdf': 'kapsam dışı',
  'public/ornekler/ornek-5-el-yazisi.pdf': [],
  'test/belgeler/telefon-foto.jpg': [],
  'test/belgeler/buyumus-satir.pdf': [],
  // Başlık tablosu şablondan basık: satırlar bir aşağı kaymamalı.
  'test/belgeler/basik-baslik.jpg': [],
  'test/belgeler/duzlesmis-yapistirma.pdf': [19, 20, 22],
  'test/belgeler/imzasiz-dijital.pdf': [19, 20, 22],
};
const sec = process.argv.slice(2);
const s = await preview({ preview: { port: 4319 } });
const t = await chromium.launch();
let hata = 0;
try {
  const isler = Object.entries(BEKLENEN).filter(([y]) => !sec.length || sec.some((x) => y.includes(x)));
  const calis = async ([yol, bek]) => {
    const p = await t.newPage({ viewport: { width: 1500, height: 950 } });
    const dis = [];
    p.on('request', (r) => { if (!/^(http:\/\/localhost:4319|blob:|data:)/.test(r.url())) dis.push(r.url()); });
    p.on('pageerror', (e) => console.log('  sayfa hatası', e.message));
    // Sunucusuz çalışırken /api/durum isteğinin başarısız olması beklenir.
    p.on('console', (m) => m.type() === 'error' && !/404|502|JSON/.test(m.text()) && console.log('  konsol', m.text()));
    await p.goto('http://localhost:4319/#/denetle');
    const b = Date.now();
    await p.setInputFiles('input[type=file]', yol);
    await p.waitForSelector('.hukum, .bos p:text("okunamadı")', { timeout: 180000 });
    await p.fill('input[type=date]', '2026-07-10');
    const r = await p.$$eval('.madde', (l) => l.map((m) => ({ no: +m.querySelector('.no').textContent, k: { dogru: 'Doğru', yanlis: 'Yanlış', kapsamdisi: 'Kapsam dışı' }[m.dataset.karar], e: m.dataset.emin === 'true', g: m.querySelector('.gerekce').textContent })));
    const y = r.filter((x) => x.k === 'Yanlış').map((x) => x.no);
    const ok = bek === 'kapsam dışı' ? r.length === 1 && r[0].k === 'Kapsam dışı' : r.length === 25 && JSON.stringify(y) === JSON.stringify(bek);
    if (!ok || dis.length) hata++;
    console.log(`${ok && !dis.length ? 'GEÇTİ' : 'KALDI'} ${yol} (${((Date.now() - b) / 1000).toFixed(1)} sn) yanlış: ${y.join(',') || '-'} | kontrol: ${r.filter((x) => !x.e).map((x) => x.no).join(',') || '-'}${dis.length ? ` | DIŞ İSTEK ${dis}` : ''}`);
    if (!ok || process.env.AYRINTI) for (const x of r) if (process.env.AYRINTI || x.k !== 'Doğru') console.log(`   ${x.no} ${x.k}${x.e ? '' : ' (kontrol)'}: ${x.g}`);
    if (process.env.RESIM) await p.screenshot({ path: `${process.env.RESIM}/${yol.split('/').pop()}.png` });
    await p.close();
  };
  // Üç belge aynı anda denenir.
  await Promise.all([0, 1, 2].map(async () => { while (isler.length) await calis(isler.shift()); }));
} finally {
  await t.close();
  await s.close();
}
process.exit(hata ? 1 : 0);
