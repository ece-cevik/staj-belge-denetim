// Bütün staj akışını gerçek tarayıcıda dener: başvuru, düzeltme, onay, büro, defter, sicil, OBS, bot. Yalnızca uydurma evrak kullanır.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
const { chromium } = createRequire(import.meta.url)('playwright');

const klasor = mkdtempSync(join(tmpdir(), 'staj-'));
// UZAK=https://... ile yayındaki deneme sitesi sınanır; kayıt ekler, sonunda Ayarlar'dan sıfırlanmalıdır.
const PORT = 4330, UZAK = process.env.UZAK, U = UZAK ?? `http://localhost:${PORT}`;
// SUNUCU_KOMUTU ile Vercel işlevi de aynı senaryodan geçirilir.
const sunucu = UZAK ? null : spawn('node', [process.env.SUNUCU_KOMUTU ?? 'dist-sunucu/ana.js'], { env: { ...process.env, DEMO: '1', PORT, VERITABANI: join(klasor, 'd') }, stdio: ['ignore', 'pipe', 'inherit'] });
if (sunucu) await new Promise((r) => sunucu.stdout.once('data', r));
let kaldi = 0;
const bak = (ad, ok, ek = '') => { if (!ok) kaldi++; console.log(`${ok ? 'GEÇTİ' : 'KALDI'} ${ad}${ok ? '' : ` ${ek}`}`); };
const istek = (yol, { cerez = '', yontem = 'GET', govde, baslik = {} } = {}) => fetch(U + '/api' + yol, { method: yontem, headers: { 'x-staj': '1', cookie: cerez, ...(typeof govde === 'string' ? { 'Content-Type': 'application/json' } : {}), ...baslik }, body: govde });
const oturum = async (rol) => (await istek('/demo-giris', { yontem: 'POST', govde: JSON.stringify({ rol }) })).headers.get('set-cookie').split(';')[0];

async function yetkiler() {
  const [o, y, d] = await Promise.all(['ogrenci', 'yonetici', 'danisman'].map(oturum));
  const kod = async (ad, bek, ...a) => { const r = await istek(...a); bak(`yetki: ${ad}`, r.status === bek, `${r.status} beklenen ${bek}`); };
  const J = (yontem, cerez, g = {}) => ({ yontem, cerez, govde: JSON.stringify(g) });
  await kod('girişsiz başvurular', 401, '/basvurular');
  await kod('öğrenci onaylayamaz', 403, '/basvurular/karar', J('POST', o, { idler: [1], karar: 'onaylandi' }));
  await kod('öğrenci başkasının dosyasını açamaz', 404, '/dosya/1', { cerez: o });
  await kod('danışman dosya açamaz', 403, '/dosya/1', { cerez: d });
  await kod('danışman başvuruları göremez', 403, '/basvurular', { cerez: d });
  await kod('öğrenci günlüğü göremez', 403, '/gunluk', { cerez: o });
  await kod('sık sorulanlar herkese açık', 200, '/sss');
  await kod('danışman OBS görür', 200, '/obs', { cerez: d });
  await kod('öğrenci ayar değiştiremez', 403, '/ayarlar', J('PUT', o));
  await kod('özel başlık olmadan işlem yok', 403, '/cikis', { yontem: 'POST', cerez: y, baslik: { 'x-staj': '' } });
  await kod('sorunlu başvuru toplu onaylanamaz', 409, '/basvurular/karar', J('POST', y, { idler: [1, 7], karar: 'onaylandi', toplu: true }));
  await kod('doğrulanmamış başvuru toplu onaylanamaz', 409, '/basvurular/karar', J('POST', y, { idler: [5, 6], karar: 'onaylandi' }));
  await kod('onaysız başvuru büroya gitmez', 409, '/buro', J('POST', y, { idler: [1], kime: 'a@example.com' }));
  await kod('yanlış parola', 401, '/giris', J('POST', '', { eposta: 'komisyon@example.com', parola: 'x' }));
  const yukle = async (cerez, icerik, sira = 0, id = '') => (await istek(`/parca?sira=${sira}&id=${id}`, { yontem: 'POST', cerez, govde: new Blob([icerik]) })).json();
  const sahteDosya = await yukle(y, '<script>1</script>');
  await kod('PDF olmayan dosya reddedilir', 400, '/basvurular/9/sicil', J('POST', y, { raf: 'x', dosya: { yukleme: sahteDosya.id, ad: 'a.pdf' } }));
  await kod('girişsiz dosya yüklenemez', 401, '/parca?sira=0', { yontem: 'POST', govde: new Blob(['x']) });
  await kod('başkasının yüklemesi kullanılamaz', 404, `/parca?sira=1&id=${sahteDosya.id}`, { yontem: 'POST', cerez: o, govde: new Blob(['x']) });
  // 9 MB dosya üç parçada gider, akışla bozulmadan döner
  const buyuk = Buffer.concat([Buffer.from('%PDF-1.7\n'), randomBytes(9 * 1024 * 1024)]), M4 = 4 * 1024 * 1024;
  const b0 = await yukle(y, buyuk.subarray(0, M4)); await yukle(y, buyuk.subarray(M4, 2 * M4), 1, b0.id);
  const sicil = (id) => istek('/basvurular/9/sicil', J('POST', y, { raf: 'Deneme', dosya: { yukleme: id, ad: 'büyük.pdf' } }));
  await yukle(y, buyuk.subarray(2 * M4), 2, b0.id);
  const kayit = await (await sicil(b0.id)).json();
  const geri = Buffer.from(await (await istek(`/dosya/${kayit.sicil.dosya}`, { cerez: y })).arrayBuffer());
  bak('büyük dosya parçalı yüklenir ve aynen iner', geri.equals(buyuk), String(geri.length));
  const eksik = await yukle(y, buyuk.subarray(0, M4)); await yukle(y, buyuk.subarray(2 * M4), 2, eksik.id);
  bak('parçası eksik dosya reddedilir', (await sicil(eksik.id)).status === 400);
  // Hata veren istek yarım kayıt bırakmaz, aynı anda gelen kararlar çakışmaz
  const ayni = await Promise.all([1, 2, 3].map(() => istek('/basvurular/karar', J('POST', y, { idler: [2], karar: 'onaylandi' }))));
  bak('aynı anda üç onaydan yalnızca biri geçer', ayni.map((r) => r.status).sort().join() === '200,409,409', ayni.map((r) => r.status).join());
  const p = await (await istek('/obs', { cerez: d })).json();
  bak('danışman listesinde kimlik bilgisi yok', !JSON.stringify(p).includes('10000000146') && p[0].isGunu === 20);
  // Hesap açma ve parola ile giriş
  const h = await (await istek('/kullanicilar', J('POST', y, { rol: 'ogrenci', kisiler: [{ ad: 'Test Kişi', eposta: 'test@example.com', no: '202313709988' }] }))).json();
  await kod('yeni hesap girişi', 200, '/giris', J('POST', '', { eposta: '202313709988', parola: h[0].parola }));
}

const t = await chromium.launch(UZAK && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
async function akis() {
  const c = await t.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
  const p = await c.newPage();
  p.setDefaultTimeout(UZAK ? 25000 : 9000);
  p.on('pageerror', (e) => bak('sayfa hatası', false, e.message));
  p.on('request', (r) => { if (!r.url().startsWith(U) && !/^(blob|data):/.test(r.url())) bak('dış istek', false, r.url()); });
  const gir = async (ad) => { await p.goto(`${U}/#/giris`); await p.click(`.demo-giris >> text=${ad}`); await p.waitForSelector('.hesap'); };
  const cik = async () => { await p.click('text=Çıkış'); await p.waitForSelector('.acilis'); };
  const mesaj = (m) => p.waitForSelector(`.mesaj:has-text("${m}")`);
  const basvur = async (ornek) => {
    await p.click(`text=${ornek}`);
    await p.waitForSelector('.hukum', { timeout: 60000 });
    if (ornek === 'Hatalı form') {
      await p.click('text=/Komisyona açıklama yaz/');
      await p.fill('dialog textarea', 'E-posta kutusu firmada yok.');
      await p.click('dialog .dugme.ana');
    }
    await p.check('.beyan input');
    await p.click('.gonder-serit .dugme.ana');
    await mesaj('gönderildi');
  };

  await gir('Öğrenci');
  await p.click('section:has(h2:text-is("Staj I")) >> a.dugme');
  await basvur('Hatalı form');
  bak('hatalı başvuru gönderildi, ön denetim uyarıyor', /yanlış madde var/.test(await p.textContent('.adimlar')));
  await cik();

  await gir('Komisyon');
  const ac = () => p.click('[aria-label="Deniz Örnek başvurusunu aç"]');
  await ac();
  await p.waitForSelector('.hukum', { timeout: 60000 });
  bak('komisyon öğrencinin açıklamasını görüyor', (await p.textContent('.itiraz')).includes('firmada yok'));
  await p.click('text=Düzeltme iste');
  const not = await p.inputValue('dialog textarea');
  bak('düzeltme notu maddelerden doldu', not.split('\n').length >= 5, not);
  await p.click('text=Düzeltme isteğini gönder');
  await mesaj('öğrenciye gönderildi');
  await cik();

  await gir('Öğrenci');
  bak('öğrenci geri bildirimi görüyor', (await p.textContent('.geri-bildirim')).includes('Komisyonun istediği'));
  await p.click('text=Yeni form gönder');
  await basvur('Sorunsuz form');
  await cik();

  await gir('Komisyon');
  await p.goto(`${U}/#/basvurular`);
  await p.click('text=/Bekleyenleri yeniden denetle/');
  await p.waitForSelector('.mesaj:has-text("yeniden denetlendi")', { timeout: 90000 });
  await p.click('text=/Sorunsuzları seç/');
  const n = await p.locator('tr.secili').count();
  await p.click('text=/Seçilenleri onayla/');
  await mesaj('onaylandı');
  bak('toplu denetim ve onay', n === 5, `${n} seçildi`);
  await p.click('text=/Büroya gidecek/');
  await p.click('text=/Tümünü seç/');
  await p.click('text=/Tek Excel ile büroya gönder/');
  await p.click('dialog >> text=Excel\'i hazırla');
  await mesaj('Excel hazır');
  const [ind] = await Promise.all([p.waitForEvent('download'), p.click('text=Excel\'i indir')]);
  const x = strFromU8(unzipSync(readFileSync(await ind.path()))['xl/worksheets/sheet1.xml']);
  bak('Excel içeriği', x.includes('Deniz Örnek') && x.includes('10000000146') && (x.match(/<row/g) ?? []).length === n + 2);
  await p.keyboard.press('Escape');
  await cik();

  await gir('Öğrenci');
  await p.click('text=Örnek defterle dene');
  await p.waitForSelector('.defter-yukle .sorun-listesi');
  bak('defterde üç sorunlu sayfa bulundu', (await p.locator('.defter-yukle .sorun-listesi li').count()) === 4, String(await p.locator('.defter-yukle .sorun-listesi').textContent()));
  await p.check('.beyan input');
  await p.click('button:text-is("Defteri gönder")');
  await mesaj('Defterin gönderildi');
  await cik();

  await gir('Komisyon');
  await p.click('nav >> text=Defterler');
  await p.click('[aria-label="Deniz Örnek defterini aç"]');
  await p.waitForSelector('.ozet li');
  bak('defter özeti', (await p.locator('.ozet li').count()) >= 5);
  await p.check('[aria-label="Sayfa 10 için yeniden yükleme iste"]');
  await p.click('text=Seçilen sayfaları yeniden iste');
  await mesaj('Sayfa isteği');
  await cik();
  await gir('Öğrenci');
  await p.check('.beyan input');
  await p.setInputFiles('.sorun-listesi input[type=file]', 'public/ornekler/ornek-sicil-fisi.pdf');
  await mesaj('Sayfa 10 yenilendi');
  await cik();

  await gir('Komisyon');
  await p.goto(`${U}/#/defterler`);
  await p.click('[aria-label="Deniz Örnek defterini aç"]');
  await p.click('button:text-is("Defteri kabul et")');
  await mesaj('kabul edildi');
  await p.click('nav >> text=Sicil fişleri');
  await p.click('[aria-label="Deniz Örnek için sicil fişi ekle"]');
  await p.click('text=Örnek fişi kullan');
  await p.fill('dialog input[maxlength="60"]', '2026-B-1');
  await p.check('dialog .beyan input');
  await p.click('dialog >> text=Arşive ekle');
  await mesaj('arşive eklendi');
  await p.fill('[aria-label="Sicil fişlerinde ara"]', '2026-b-1');
  bak('sicil arşivinde arama', (await p.locator('.kayitlar tbody tr').count()) === 1);
  await cik();

  await gir('Danışman');
  await p.click('[aria-label="Deniz Örnek: OBS\'ye girildi"]');
  await mesaj('işaretlendi');
  await cik();
  await gir('Öğrenci');
  await p.waitForSelector('section.kart .adim');
  bak('staj tamamlandı', (await p.locator('section.kart').first().locator('.adim.bitti').count()) === 5);
  await p.click('.bildirim-kok button');
  bak('her aşamada bildirim', (await p.locator('.bildirimler li').count()) >= 9, String(await p.locator('.bildirimler li').count()));
  await p.keyboard.press('Escape');

  await p.click('.bot-dugme');
  const sor = async (s) => { const n = await p.locator('.ileti').count(); await p.fill('.bot input', s); await p.keyboard.press('Enter'); await p.waitForFunction((n) => document.querySelectorAll('.ileti').length >= n + 2, n); return p.locator('.ileti').last().textContent(); };
  bak('bot takvimi hesaplıyor', (await sor('3 ağustosta başlarsam ne zaman biter')).includes('28.08.2026'));
  bak('bot konu dışını reddediyor', (await sor('e-posta şifremi unuttum')).includes('yalnızca stajla'));
  bak('bot bilmediğini iletiyor', (await sor('stajda öğle yemeği verilir mi')).includes('komisyonuna ilettim'));
  await p.click('.bot-dugme');
  await cik();
  await gir('Komisyon');
  const gun = await p.evaluate(() => fetch('./api/gunluk').then((r) => r.json()));
  bak('işlem günlüğü', ['Onayladı', 'Düzeltme istedi', 'Belge açtı', 'Defteri kabul etti', 'Sicil fişi ekledi', 'OBS'].every((x) => gun.some((g) => g.islem.startsWith(x))));
  await p.click('nav >> text=Sorular');
  await p.click('li:has-text("öğle yemeği") >> text=Yanıtla');
  await p.fill('dialog textarea', 'Yemek işyerinin uygulamasına bağlıdır.');
  await p.click('dialog >> text=Kaydet');
  await mesaj('Yanıt öğrenciye gönderildi');
  await p.click('.bot-dugme');
  bak('bot düzeltilen yanıtı öğrendi', (await sor('staj sırasında öğle yemeği veriliyor mu')).includes('uygulamasına bağlıdır'));
}
try {
  await yetkiler();
  await akis();
} catch (e) {
  bak('akış', false, e.message);
  for (const c of t.contexts()) for (const p of c.pages()) await p.screenshot({ path: join(tmpdir(), 'sistem-hata.png') });
} finally {
  await t.close();
  sunucu?.kill();
  rmSync(klasor, { recursive: true, force: true });
}
process.exit(kaldi ? 1 : 0);
