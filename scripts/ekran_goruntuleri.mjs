// README'deki ekran görüntülerini yerel sunucuda, yalnızca uydurma kayıtlarla üretir. Önce: npm run build
// Kullanım: node scripts/ekran_goruntuleri.mjs <png klasörü>
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const cikti = process.argv[2] ?? 'docs/ekranlar';
mkdirSync(cikti, { recursive: true });
const klasor = mkdtempSync(join(tmpdir(), 'staj-'));
const PORT = 4331, U = `http://localhost:${PORT}`;
const sunucu = spawn('node', ['dist-sunucu/ana.js'], { env: { ...process.env, DATABASE_URL: '', DEMO: '1', PORT, VERITABANI: join(klasor, 'd') }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => sunucu.stdout.once('data', r));
const t = await chromium.launch();
try {
  const p = await (await t.newContext({ viewport: { width: 1360, height: 850 }, deviceScaleFactor: 2, locale: 'tr-TR' })).newPage();
  p.setDefaultTimeout(15000);
  const cek = async (ad) => { await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => !document.querySelector('.mesaj')); await p.waitForTimeout(500); await p.screenshot({ path: join(cikti, `${ad}.png`) }); };
  const git = async (y) => { await p.goto(`${U}/#/${y}`); await p.waitForLoadState('networkidle'); };
  const gir = async (ad) => { await git('giris'); await p.click(`.demo-giris >> text=${ad}`); await p.waitForSelector('.hesap'); await p.waitForLoadState('networkidle'); };
  const cik = async () => { await p.click('text=Çıkış'); await p.waitForSelector('.acilis'); };
  const mesaj = (m) => p.waitForSelector(`.mesaj:has-text("${m}")`);

  await git(''); await cek('ana-sayfa');
  await git('rehber/belgeler'); await cek('belgeler');
  await git('takvim'); await cek('takvim');
  await git('sor');
  await p.fill('main input', '3 ağustosta başlarsam ne zaman biter?'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('main .ileti').length >= 3);
  await cek('soru-sor');
  await git('denetle'); await p.click('text=Hatalı tarihler'); await p.waitForSelector('.hukum', { timeout: 60000 }); await cek('hizli-denetim');

  const basvur = async (ornek) => { await p.click(`text=${ornek}`); await p.waitForSelector('.hukum', { timeout: 60000 }); await p.check('.beyan input'); await p.click('.gonder-serit .dugme.ana'); await mesaj('gönderildi'); };
  await gir('Öğrenci');
  await p.click('section:has(h2:text-is("Staj I")) >> a.dugme');
  await basvur('Hatalı form');
  await cik();
  await gir('Komisyon'); await cek('komisyon-basvurular');
  await p.click('[aria-label="Deniz Örnek başvurusunu aç"]'); await p.waitForSelector('.hukum', { timeout: 60000 }); await p.waitForTimeout(1500); await cek('komisyon-inceleme');
  await p.click('text=Düzeltme iste'); await p.click('text=Düzeltme isteğini gönder'); await mesaj('öğrenciye gönderildi');
  await cik();
  await gir('Öğrenci'); await cek('ogrenci-geri-bildirim');
  await p.click('text=Yeni form gönder'); await basvur('Sorunsuz form');
  await cik();
  await gir('Komisyon'); await git('basvurular');
  await p.click('text=/Bekleyenleri yeniden denetle/'); await p.waitForSelector('.mesaj:has-text("yeniden denetlendi")', { timeout: 90000 });
  await p.click('text=/Sorunsuzları seç/'); await cek('komisyon-toplu-onay');
  await p.click('text=/Seçilenleri onayla/'); await mesaj('onaylandı');
  await cik();
  await gir('Öğrenci'); await p.click('text=Örnek defterle dene'); await p.waitForSelector('.defter-yukle .sorun-listesi'); await p.check('.beyan input'); await p.click('button:text-is("Defteri gönder")'); await mesaj('Defterin gönderildi');
  await cik();
  await gir('Komisyon'); await git('defterler'); await p.click('[aria-label="Deniz Örnek defterini aç"]'); await p.waitForSelector('.ozet li'); await p.waitForTimeout(1500); await cek('komisyon-defter');
  await git('sicil'); await cek('komisyon-sicil');
  await git('sorular'); await cek('komisyon-sorular');
  await git('ayarlar'); await cek('komisyon-ayarlar');
  await cik();
  await gir('Danışman'); await cek('danisman-obs');
} finally {
  await t.close();
  sunucu.kill();
  rmSync(klasor, { recursive: true, force: true });
}
