import { Hono, type Context } from 'hono';
import { getConnInfo } from '@hono/node-server/conninfo';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { KURALLAR } from '../src/denetim/kurallar';
import { isGunuSay } from '../src/denetim/takvim';
import { isodan, tarihCoz, isoYaz, yaz } from '../src/denetim/tarih';
import { evetHayir } from '../src/denetim/bicim';
import type { Alan, AlanId, Belge, Iz } from '../src/denetim/turler';
import { alanDegeri, degerlendir, ozetle } from '../src/ortak/hesap';
import { sorunsuz, tamamlandi, type Basvuru, type Denetim, type ObsSatiri, type Rol, type TakvimKaydi } from '../src/ortak/tipler';
import { bildir, epostaGonder, kanallar } from './bildir';
import { yanitla } from './bot';
import { excelYap, XLSX } from './excel';
import { OTURUM_SURESI, oturumAc, oturumdaki, oturumKapat, parolaDogru, parolaOzetle, SAHTE_OZET, sinirAsildi } from './kimlik';
import { tohumla, sifirla } from './tohum';
import { ayarlar, ayarYaz, basvuru, basvurular, bugun, calistir, DEMO, ekle, hepsi, islem, kisi, simdi, takvim, takvimUygula, tek } from './veri';
import { randomBytes } from 'node:crypto';

const dur = (kod: 400 | 401 | 403 | 404 | 409 | 413 | 429, mesaj: string): never => { throw new HTTPException(kod, { message: mesaj }); };
const CEREZ = 'oturum';
const guvenli = process.env.NODE_ENV === 'production';
const ENB = 30 * 1024 * 1024;

type Ort = { Variables: { k: ReturnType<typeof oturumdaki> } };
export const api = new Hono<Ort>().basePath('/api');

const adres = (c: Context) => getConnInfo(c).remote.address ?? '-';
const sinirla = (c: Context, ad: string, n: number, sn: number) => { if (sinirAsildi(`${ad}:${adres(c)}`, n, sn)) dur(429, 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.'); };

api.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ hata: e.message }, e.status);
  console.error(e);
  return c.json({ hata: 'Sunucuda bir sorun oluştu. Yeniden dene.' }, 500);
});
api.use(async (c, next) => {
  c.header('Cache-Control', 'no-store');
  // Başka siteden gelen istek bu başlığı ekleyemez.
  if (c.req.method !== 'GET' && c.req.header('x-staj') !== '1') dur(403, 'İstek reddedildi.');
  c.set('k', oturumdaki(getCookie(c, CEREZ)));
  await next();
});
api.use(bodyLimit({ maxSize: ENB + 4 * 1024 * 1024, onError: () => dur(413, 'Dosya çok büyük. En fazla 30 MB yükleyebilirsin.') }));

function ben(c: Context<Ort>, ...roller: Rol[]) {
  const k = c.get('k') ?? dur(401, 'Önce giriş yapmalısın.');
  if (roller.length && !roller.includes(k.rol)) dur(403, 'Bu işlem için yetkin yok.');
  return k;
}
const govde = async (c: Context): Promise<Record<string, any>> => {
  const g = await c.req.json().catch(() => null);
  return g && typeof g === 'object' && !Array.isArray(g) ? g : dur(400, 'Geçersiz istek.');
};
const metin = (v: unknown, ad: string, enCok = 500, zorunlu = true): string => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (zorunlu && !s) dur(400, `${ad} boş bırakılamaz.`);
  if (s.length > enCok) dur(400, `${ad} çok uzun.`);
  return s;
};
const no = (v: unknown): number => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : dur(400, 'Geçersiz kayıt.'); };
const nolar = (v: unknown): number[] => { const l = Array.isArray(v) ? [...new Set(v.map(no))] : []; return l.length && l.length <= 500 ? l : dur(400, 'Kayıt seçilmedi.'); };
const EPOSTA = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i;
const eposta = (v: unknown) => { const s = metin(v, 'E-posta', 200); return EPOSTA.test(s) ? s.toLowerCase() : dur(400, 'E-posta adresi geçersiz.'); };
const parola = (v: unknown) => (typeof v === 'string' && v.length >= 10 && v.length <= 200 ? v : dur(400, 'Parola en az 10 karakter olmalı.'));
const tarih = (v: unknown, ad: string) => (typeof v === 'string' && isodan(v) !== null ? v : dur(400, `${ad} geçersiz.`));
const bul = (id: unknown): Basvuru => basvuru(no(id)) ?? dur(404, 'Başvuru bulunamadı.');
const yoneticiler = () => hepsi("SELECT id FROM kullanici WHERE rol = 'yonetici'").map((x) => x.id as number);

async function dosyaAl(f: unknown, sahip: number, sadecePdf = false): Promise<number> {
  if (!(f instanceof File) || !f.size) return dur(400, 'Dosya eksik.');
  if (f.size > ENB) dur(413, 'Dosya 30 MB sınırını aşıyor.');
  const v = Buffer.from(await f.arrayBuffer());
  const tur = v.subarray(0, 1024).includes('%PDF-') ? 'application/pdf' : v[0] === 0xff && v[1] === 0xd8 ? 'image/jpeg' : v.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'image/png' : v.subarray(0, 4).toString() === 'RIFF' && v.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : dur(400, 'Yalnızca PDF, JPG, PNG ya da WEBP yüklenebilir.');
  if (sadecePdf && tur !== 'application/pdf') dur(400, 'Defter tek bir PDF olmalı.');
  return ekle('INSERT INTO dosya (sahip, ad, tur, veri) VALUES (?, ?, ?, ?)', sahip, f.name.replace(/[\r\n"\\/]/g, '_').slice(0, 150), tur, v);
}
const dosyaSil = (...idler: (number | null | undefined)[]) => { for (const i of idler) if (i) calistir('DELETE FROM dosya WHERE id = ?', i); };

const ALANLAR = new Set<string>(KURALLAR.flatMap((k) => k.alanlar));
const nesne = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});
/** Tarayıcıdan gelen okumayı tanınan alanlarla sınırlar. */
function denetimAl(v: unknown, elle: boolean): Denetim {
  const g = nesne(v), b = nesne(g.belge);
  const alanlar: Belge['alanlar'] = {};
  for (const [k, a] of Object.entries(nesne(b.alanlar))) {
    if (!/^[a-zA-Z]{2,20}$/.test(k)) continue;
    const x = nesne(a);
    alanlar[k as AlanId] = { deger: String(x.deger ?? '').slice(0, 600), guven: Math.min(1, Math.max(0, Number(x.guven) || 0)), kaynak: (['metin', 'ocr', 'model', 'elle'].includes(x.kaynak) ? x.kaynak : 'yok') as Alan['kaynak'], ...(x.dolu ? { dolu: true } : {}) };
  }
  const iz = (q: unknown): Iz => { const x = nesne(q); return { var: !!x.var, islak: !!x.islak, yapistirma: !!x.yapistirma, emin: !!x.emin, aciklama: String(x.aciklama ?? '').slice(0, 600) }; };
  const ozet = (q: unknown) => (Array.isArray(q) ? q : []).filter((x): x is string => typeof x === 'string' && /^[\w-]{3,40}$/.test(x)).slice(0, 10);
  const duzeltmeler: Record<string, string> = {};
  for (const [k, d] of Object.entries(nesne(g.duzeltmeler))) if (ALANLAR.has(k) && typeof d === 'string') duzeltmeler[k] = d.slice(0, 600);
  const kararlar: Denetim['kararlar'] = {};
  if (elle) for (const [k, d] of Object.entries(nesne(g.kararlar))) if (KURALLAR.some((r) => r.no === +k) && (d === 'dogru' || d === 'yanlis')) kararlar[+k] = d;
  if (!Object.keys(alanlar).length) dur(400, 'Belge çözümlemesi eksik.');
  return { belge: { alanlar, firmaKasesi: !!b.firmaKasesi, kase: iz(b.kase), yetkiliImza: iz(b.yetkiliImza), ogrenciImza: iz(b.ogrenciImza) }, duzeltmeler, kararlar, ozetler: { kase: ozet(nesne(g.ozetler).kase), ogrenciImza: ozet(nesne(g.ozetler).ogrenciImza) } };
}

/** Kararları, özeti ve hesapla uyuşmazlıkları sunucuda yeniden üretir. */
export function hesapla(d: Denetim, ogrenci: { id: number; no: string }, yukleme: string, staj: 1 | 2) {
  const tekrar = (alan: 'kase' | 'ogrenciImza') => {
    if (!d.ozetler[alan].length) return [];
    return hepsi('SELECT b.denetim, k.ad FROM basvuru b JOIN kullanici k ON k.id = b.ogrenci WHERE b.ogrenci <> ?', ogrenci.id).filter((x) => (JSON.parse(x.denetim) as Denetim).ozetler[alan].some((h) => d.ozetler[alan].includes(h))).map((x) => `${x.ad} adlı öğrencinin formu`);
  };
  const s = degerlendir(d, ayarlar().teslimGunu, yukleme, { kase: tekrar('kase'), ogrenciImza: tekrar('ogrenciImza') });
  const uyarilar: string[] = [];
  const n = alanDegeri(d, 'ogrenciNo').replace(/\s/g, '');
  if (n !== ogrenci.no) uyarilar.push(`Formdaki öğrenci numarası (${n || 'okunamadı'}) hesaptaki numarayla (${ogrenci.no}) aynı değil.`);
  const tur = /staj\s*[-:]?\s*(i{1,2}|[12])\b/i.exec(alanDegeri(d, 'stajTuru'));
  if (tur && (tur[1].length === 2 || tur[1] === '2' ? 2 : 1) !== staj) uyarilar.push(`Formda Staj ${staj === 1 ? 'II' : 'I'} yazıyor, başvuru Staj ${staj === 1 ? 'I' : 'II'} için yapılmış.`);
  const t = (id: AlanId) => { const g = tarihCoz(alanDegeri(d, id)); return g === null ? null : isoYaz(g); };
  return { ozet: ozetle(s), uyarilar, firma: alanDegeri(d, 'firmaAd').slice(0, 200), baslama: t('baslama'), bitis: t('bitis') };
}

/* ---------- Oturum ---------- */
api.get('/durum', (c) => c.json({ kullanici: c.get('k'), bugun: bugun(), demo: DEMO, takvim: takvim(), teslimGunu: ayarlar().teslimGunu, basvuruAcik: ayarlar().basvuruAcik, kanallar }));
const oturumla = (c: Context, id: number) => setCookie(c, CEREZ, oturumAc(id), { httpOnly: true, sameSite: 'Lax', secure: guvenli, path: '/', maxAge: OTURUM_SURESI });
api.post('/giris', async (c) => {
  sinirla(c, 'giris', 20, 600);
  const g = await govde(c);
  const e = String(g.eposta ?? '').trim().slice(0, 200), p = String(g.parola ?? '').slice(0, 200);
  if (sinirAsildi(`hesap:${e.toLowerCase()}`, 8, 600)) dur(429, 'Bu hesap için çok fazla deneme yapıldı. 10 dakika sonra yeniden dene.');
  const k = tek('SELECT * FROM kullanici WHERE eposta = ? OR ogrenci_no = ?', e, e);
  if (!(await parolaDogru(p, k?.parola ?? SAHTE_OZET)) || !k) dur(401, 'E-posta ya da parola yanlış.');
  oturumla(c, k!.id);
  return c.json(kisi(k!));
});
api.post('/demo-giris', async (c) => {
  if (!DEMO) dur(404, 'Bulunamadı.');
  sinirla(c, 'demo', 60, 600);
  const k = tek('SELECT * FROM kullanici WHERE demo = 1 AND rol = ? ORDER BY id LIMIT 1', String((await govde(c)).rol)) ?? dur(404, 'Deneme hesabı bulunamadı.');
  oturumla(c, k.id);
  return c.json(kisi(k as any));
});
api.post('/cikis', (c) => {
  const t = getCookie(c, CEREZ);
  if (t) oturumKapat(t);
  deleteCookie(c, CEREZ, { path: '/' });
  return c.json({});
});
api.put('/profil', async (c) => {
  const k = ben(c), g = await govde(c);
  const tg = metin(g.telegram, 'Telegram', 20, false);
  if (tg && !/^-?\d{4,20}$/.test(tg)) dur(400, 'Telegram sohbet numarası yalnızca rakamlardan oluşur.');
  calistir('UPDATE kullanici SET telegram = ?, eposta_bildirim = ? WHERE id = ?', tg || null, g.epostaBildirim ? 1 : 0, k.id);
  return c.json({});
});
api.post('/parola', async (c) => {
  const k = ben(c), g = await govde(c);
  sinirla(c, 'parola', 10, 600);
  const s = tek('SELECT parola, demo FROM kullanici WHERE id = ?', k.id)!;
  if (s.demo) dur(403, 'Deneme hesaplarının parolası değiştirilemez.');
  const yeni = parola(g.yeni);
  if (!(await parolaDogru(String(g.eski ?? ''), s.parola))) dur(400, 'Şimdiki parola yanlış.');
  calistir('UPDATE kullanici SET parola = ? WHERE id = ?', await parolaOzetle(yeni), k.id);
  calistir('DELETE FROM oturum WHERE kullanici = ?', k.id);
  oturumla(c, k.id);
  return c.json({});
});

/* ---------- Dosya ---------- */
api.get('/dosya/:id', (c) => {
  const k = ben(c, 'ogrenci', 'yonetici');
  const d = tek('SELECT * FROM dosya WHERE id = ?', no(c.req.param('id')));
  if (!d || (k.rol === 'ogrenci' && d.sahip !== k.id)) return dur(404, 'Dosya bulunamadı.');
  // Sicil fişi kapalı zarfla gelir, öğrenciye açılmaz.
  if (k.rol === 'ogrenci' && tek('SELECT 1 FROM sicil WHERE dosya = ?', d.id)) dur(404, 'Dosya bulunamadı.');
  return new Response(d.veri as BodyInit, { headers: { 'Content-Type': d.tur, 'Content-Disposition': `${c.req.query('indir') ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(d.ad)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
});

/* ---------- Başvuru ---------- */
api.get('/basvurular', (c) => {
  const k = ben(c, 'ogrenci', 'yonetici');
  if (k.rol === 'yonetici') return c.json(basvurular());
  return c.json(basvurular(k.id).map((b) => (b.sicil ? { ...b, sicil: { ...b.sicil, raf: '', notlar: '', dosya: 0 } } : b)));
});
api.post('/basvurular', async (c) => {
  const k = ben(c, 'ogrenci');
  sinirla(c, 'yukle', 60, 3600);
  if (!ayarlar().basvuruAcik) dur(409, 'Başvurular şu an kapalı.');
  const f = await c.req.formData();
  const staj = f.get('staj') === '2' ? 2 : 1;
  if (DEMO && f.get('sahte') !== '1') dur(400, 'Deneme sürümüne yalnızca sahte evrak yüklenebilir.');
  let ham: unknown;
  try { ham = JSON.parse(String(f.get('denetim'))); } catch { dur(400, 'Belge çözümlemesi eksik.'); }
  const d = denetimAl(ham, false);
  const eski = tek('SELECT id, durum, dosya FROM basvuru WHERE ogrenci = ? AND staj = ?', k.id, staj);
  if (eski?.durum === 'onaylandi') dur(409, 'Bu stajın başvurusu zaten onaylandı.');
  const h = hesapla(d, { id: k.id, no: k.ogrenciNo ?? '' }, bugun(), staj);
  if (h.ozet.disi) dur(400, 'Bu belge EK-1 yaz stajı formu değil. Güncel EK-1 formunu yükle.');
  const dosya = await dosyaAl(f.get('dosya'), k.id);
  const id = islem(() => {
    if (eski) {
      calistir("UPDATE basvuru SET durum = 'inceleniyor', dosya = ?, firma = ?, baslama = ?, bitis = ?, denetim = ?, ozet = ?, uyarilar = ?, yukleme = ?, gonderildi = ?, dogrulandi = 0, aciklama = '' WHERE id = ?", dosya, h.firma, h.baslama, h.bitis, JSON.stringify(d), JSON.stringify(h.ozet), JSON.stringify(h.uyarilar), bugun(), simdi(), eski.id);
      dosyaSil(eski.dosya);
      return eski.id as number;
    }
    return ekle("INSERT INTO basvuru (ogrenci, staj, durum, dosya, firma, baslama, bitis, denetim, ozet, uyarilar, yukleme, gonderildi) VALUES (?, ?, 'inceleniyor', ?, ?, ?, ?, ?, ?, ?, ?, ?)", k.id, staj, dosya, h.firma, h.baslama, h.bitis, JSON.stringify(d), JSON.stringify(h.ozet), JSON.stringify(h.uyarilar), bugun(), simdi());
  });
  bildir(k.id, 'Başvurun alındı', `Staj ${staj === 1 ? 'I' : 'II'} başvurun komisyona iletildi.${h.ozet.yanlis ? ` Ön denetimde ${h.ozet.yanlis} yanlış madde var, düzeltip yeniden gönderebilirsin.` : ''}`, 'stajlarim');
  return c.json(basvuru(id));
});
api.put('/basvurular/:id/denetim', async (c) => {
  ben(c, 'yonetici');
  const b = bul(c.req.param('id'));
  const d = denetimAl(await govde(c), true);
  const h = hesapla(d, b.ogrenci, b.yuklemeTarihi, b.staj);
  calistir('UPDATE basvuru SET denetim = ?, ozet = ?, uyarilar = ?, firma = ?, baslama = ?, bitis = ?, dogrulandi = 1 WHERE id = ?', JSON.stringify(d), JSON.stringify(h.ozet), JSON.stringify(h.uyarilar), h.firma, h.baslama, h.bitis, b.id);
  return c.json(basvuru(b.id));
});
api.post('/basvurular/karar', async (c) => {
  ben(c, 'yonetici');
  const g = await govde(c);
  const l = nolar(g.idler).map(bul);
  const karar = ['onaylandi', 'duzeltme', 'reddedildi'].includes(g.karar) ? (g.karar as 'onaylandi' | 'duzeltme' | 'reddedildi') : dur(400, 'Geçersiz karar.');
  const not = metin(g.not, 'Açıklama', 3000, karar !== 'onaylandi');
  if (l.some((b) => b.durum === 'onaylandi' && (karar === 'onaylandi' || b.defter || b.buroya))) dur(409, 'Seçilenler arasında sonuçlanmış başvuru var.');
  if (karar === 'onaylandi' && (l.length > 1 || g.toplu) && !l.every(sorunsuz)) dur(409, 'Toplu onay yalnızca yeniden denetlenmiş ve sorunsuz başvurular için yapılabilir.');
  islem(() => { for (const b of l) calistir('UPDATE basvuru SET durum = ?, aciklama = ? WHERE id = ?', karar, not, b.id); });
  for (const b of l)
    bildir(b.ogrenci.id, { onaylandi: 'Staj başvurun onaylandı', duzeltme: 'Başvurunda düzeltme gerekiyor', reddedildi: 'Staj başvurun reddedildi' }[karar], karar === 'onaylandi' ? `Staj ${b.staj === 1 ? 'I' : 'II'} başvurun onaylandı. Onay kaydını indirebilirsin.${not ? ` Not: ${not}` : ''}` : not, 'stajlarim');
  return c.json({ adet: l.length });
});

/* ---------- Büro ---------- */
const EVET = (d: Denetim, id: AlanId) => evetHayir(alanDegeri(d, id)) ?? '';
const gosterTarih = (s: string | null) => (s ? yaz(isodan(s)!) : '');
const gunSay = (b: Basvuru) => (b.baslama && b.bitis && b.baslama <= b.bitis ? isGunuSay(isodan(b.baslama)!, isodan(b.bitis)!, EVET(b.denetim, 'cumartesi') === 'E') : null);
function buroExcel(l: Basvuru[]) {
  const a = (b: Basvuru, id: AlanId) => alanDegeri(b.denetim, id).replace(/\s+/g, ' ').trim();
  return excelYap('Staj başvuruları', [
    ['Sıra', 'Öğrenci No', 'Adı Soyadı', 'T.C. Kimlik No', 'E-posta / Telefon', 'Staj', 'Başlama', 'Bitiş', 'İş Günü', 'Firma', 'Faaliyet Alanı', 'Firma Telefonu', 'Firma E-postası', 'Yetkili', 'Yetkili Unvanı', 'Cumartesi', 'Ücret', 'Yurt Dışı'],
    ...l.map((b, i) => [String(i + 1), b.ogrenci.no, b.ogrenci.ad, /\d{11}/.exec(a(b, 'tc').replace(/\s/g, ''))?.[0] ?? a(b, 'tc'), a(b, 'ogrenciIletisim'), b.staj === 1 ? 'Staj I' : 'Staj II', gosterTarih(b.baslama), gosterTarih(b.bitis), String(gunSay(b) ?? ''), a(b, 'firmaAd'), a(b, 'faaliyet'), a(b, 'firmaTel'), a(b, 'firmaEposta'), a(b, 'yetkiliAd'), a(b, 'unvan'), EVET(b.denetim, 'cumartesi'), EVET(b.denetim, 'ucret'), EVET(b.denetim, 'yurtdisi')]),
  ]);
}
api.get('/gonderimler', (c) => { ben(c, 'yonetici'); return c.json(hepsi('SELECT * FROM gonderim ORDER BY id DESC LIMIT 100')); });
api.post('/buro', async (c) => {
  const k = ben(c, 'yonetici'), g = await govde(c);
  const l = nolar(g.idler).map(bul);
  if (l.some((b) => b.durum !== 'onaylandi')) dur(409, 'Büroya yalnızca onaylanan başvurular gönderilir.');
  const kime = eposta(g.kime);
  const ad = `staj-basvurulari-${bugun()}.xlsx`, veri = buroExcel(l);
  const durum = await epostaGonder(kime, `Staj başvuruları (${l.length} öğrenci)`, `${l.length} öğrencinin onaylanan staj başvurusu ekteki Excel dosyasındadır.`, { ad, veri });
  const id = islem(() => {
    const dosya = ekle('INSERT INTO dosya (sahip, ad, tur, veri) VALUES (?, ?, ?, ?)', k.id, ad, XLSX, veri);
    if (durum !== 'Gönderilemedi') for (const b of l) calistir('UPDATE basvuru SET buroya = ? WHERE id = ?', simdi(), b.id);
    return ekle('INSERT INTO gonderim (kime, adet, durum, dosya, tarih) VALUES (?, ?, ?, ?, ?)', kime, l.length, durum, dosya, simdi());
  });
  return c.json(tek('SELECT * FROM gonderim WHERE id = ?', id));
});

/* ---------- Defter ---------- */
function analizAl(v: unknown): { sayfalar: string; ozet: string; n: number } {
  let g: Record<string, any> = {};
  try { g = nesne(typeof v === 'string' ? JSON.parse(v) : v); } catch { dur(400, 'Defter çözümlemesi eksik.'); }
  const s = Array.isArray(g.sayfalar) ? g.sayfalar.slice(0, 300) : [];
  if (!s.length) dur(400, 'Defter çözümlemesi eksik.');
  const sayfalar = s.map((x, i) => { const q = nesne(x); return { no: i + 1, kelime: Math.max(0, Math.floor(Number(q.kelime) || 0)), tarih: typeof q.tarih === 'string' && isodan(q.tarih) !== null ? q.tarih : null, konu: String(q.konu ?? '').slice(0, 200), sorunlar: (Array.isArray(q.sorunlar) ? q.sorunlar : []).slice(0, 8).map((z) => String(z).slice(0, 200)) }; });
  const o = nesne(g.ozet);
  const ozet = { cumleler: (Array.isArray(o.cumleler) ? o.cumleler : []).slice(0, 12).map((x) => ({ sayfa: Math.floor(Number(nesne(x).sayfa) || 1), metin: String(nesne(x).metin ?? '').slice(0, 500) })), terimler: (Array.isArray(o.terimler) ? o.terimler : []).slice(0, 15).map((x) => String(x).slice(0, 60)) };
  return { sayfalar: JSON.stringify(sayfalar), ozet: JSON.stringify(ozet), n: sayfalar.length };
}
const defterli = (id: unknown) => { const b = bul(id); return b.defter ? { b, d: b.defter } : dur(404, 'Defter henüz yüklenmedi.'); };
api.post('/basvurular/:id/defter', async (c) => {
  const k = ben(c, 'ogrenci'), b = bul(c.req.param('id'));
  if (b.ogrenci.id !== k.id) dur(404, 'Başvuru bulunamadı.');
  if (b.durum !== 'onaylandi') dur(409, 'Defter, başvurun onaylandıktan sonra yüklenir.');
  if (b.defter?.durum === 'kabul') dur(409, 'Defterin zaten kabul edildi.');
  sinirla(c, 'yukle', 60, 3600);
  const f = await c.req.formData();
  if (DEMO && f.get('sahte') !== '1') dur(400, 'Deneme sürümüne yalnızca sahte evrak yüklenebilir.');
  const a = analizAl(f.get('analiz'));
  const dosya = await dosyaAl(f.get('dosya'), k.id, true);
  islem(() => {
    const e = b.defter;
    if (e) { calistir('DELETE FROM defter WHERE id = ?', e.id); dosyaSil(e.dosya, ...e.istekler.map((i) => i.dosya)); }
    ekle("INSERT INTO defter (basvuru, dosya, durum, sayfalar, ozet, yuklendi) VALUES (?, ?, 'incelemede', ?, ?, ?)", b.id, dosya, a.sayfalar, a.ozet, simdi());
  });
  for (const y of yoneticiler()) bildir(y, 'Yeni staj defteri', `${b.ogrenci.ad} ${a.n} sayfalık defterini yükledi.`, 'defterler');
  return c.json(basvuru(b.id));
});
api.put('/basvurular/:id/defter/analiz', async (c) => {
  ben(c, 'yonetici');
  const { d, b } = defterli(c.req.param('id')), a = analizAl(await govde(c));
  calistir('UPDATE defter SET sayfalar = ?, ozet = ? WHERE id = ?', a.sayfalar, a.ozet, d.id);
  return c.json(basvuru(b.id));
});
api.post('/basvurular/:id/defter/istek', async (c) => {
  ben(c, 'yonetici');
  const { b, d } = defterli(c.req.param('id')), g = await govde(c);
  if (d.durum === 'kabul') dur(409, 'Bu defter kabul edilmiş.');
  const s = (Array.isArray(g.sayfalar) ? g.sayfalar : []).map((x: unknown) => ({ sayfa: no(nesne(x).sayfa), not: metin(nesne(x).not, 'Sayfa notu', 300) }));
  if (!s.length || s.some((x) => x.sayfa > d.sayfalar.length)) dur(400, 'Sayfa seçilmedi.');
  islem(() => {
    for (const x of s) {
      dosyaSilIstek(d.id, x.sayfa);
      calistir('INSERT INTO sayfa_istegi (defter, sayfa, aciklama) VALUES (?, ?, ?)', d.id, x.sayfa, x.not);
    }
    calistir("UPDATE defter SET durum = 'duzeltme' WHERE id = ?", d.id);
  });
  bildir(b.ogrenci.id, 'Defterinde yeniden yüklenecek sayfa var', s.map((x) => `Sayfa ${x.sayfa}: ${x.not}`).join('\n'), 'stajlarim');
  return c.json(basvuru(b.id));
});
function dosyaSilIstek(defter: number, sayfa: number) {
  const e = tek('SELECT dosya FROM sayfa_istegi WHERE defter = ? AND sayfa = ?', defter, sayfa);
  calistir('DELETE FROM sayfa_istegi WHERE defter = ? AND sayfa = ?', defter, sayfa);
  dosyaSil(e?.dosya);
}
api.post('/basvurular/:id/defter/sayfa/:sayfa', async (c) => {
  const k = ben(c, 'ogrenci'), { b, d } = defterli(c.req.param('id')), s = no(c.req.param('sayfa'));
  if (b.ogrenci.id !== k.id) dur(404, 'Başvuru bulunamadı.');
  const i = d.istekler.find((x) => x.sayfa === s);
  if (!i || d.durum === 'kabul') return dur(409, 'Bu sayfa için yeniden yükleme istenmedi.');
  sinirla(c, 'yukle', 60, 3600);
  const f = await c.req.formData();
  if (DEMO && f.get('sahte') !== '1') dur(400, 'Deneme sürümüne yalnızca sahte evrak yüklenebilir.');
  const dosya = await dosyaAl(f.get('dosya'), k.id);
  const bitti = islem(() => {
    calistir('UPDATE sayfa_istegi SET dosya = ? WHERE defter = ? AND sayfa = ?', dosya, d.id, s);
    dosyaSil(i.dosya);
    const kalan = tek('SELECT COUNT(*) AS n FROM sayfa_istegi WHERE defter = ? AND dosya IS NULL', d.id)!.n === 0;
    if (kalan) calistir("UPDATE defter SET durum = 'incelemede' WHERE id = ?", d.id);
    return kalan && d.durum === 'duzeltme';
  });
  if (bitti) for (const y of yoneticiler()) bildir(y, 'Defter sayfaları yenilendi', `${b.ogrenci.ad} istenen bütün sayfaları yükledi.`, 'defterler');
  return c.json(basvuru(b.id));
});
const bitisBildir = (id: number) => {
  const b = basvuru(id)!;
  if (tamamlandi(b)) bildir(b.ogrenci.id, 'Stajın tamamlandı', `Staj ${b.staj === 1 ? 'I' : 'II'} belgelerin tamam. Notun danışmanın tarafından OBS'ye girilecek.`, 'stajlarim');
};
api.post('/basvurular/:id/defter/kabul', (c) => {
  ben(c, 'yonetici');
  const { b, d } = defterli(c.req.param('id'));
  if (d.durum !== 'incelemede') dur(409, 'Defter kabul edilmeye hazır değil.');
  calistir("UPDATE defter SET durum = 'kabul' WHERE id = ?", d.id);
  bildir(b.ogrenci.id, 'Staj defterin kabul edildi', b.sicil ? 'Defter incelemen bitti.' : 'Sıradaki adım: kapalı zarftaki sicil fişini bölüme elden teslim et.', 'stajlarim');
  bitisBildir(b.id);
  return c.json(basvuru(b.id));
});

/* ---------- Sicil fişi ---------- */
api.post('/basvurular/:id/sicil', async (c) => {
  const k = ben(c, 'yonetici'), b = bul(c.req.param('id'));
  if (!b.defter) dur(409, 'Sicil fişi, defter yüklendikten sonra kabul edilir.');
  const f = await c.req.formData();
  const raf = metin(f.get('raf'), 'Arşiv yeri', 60), notlar = metin(f.get('notlar'), 'Notlar', 1000, false);
  const dosya = await dosyaAl(f.get('dosya'), k.id);
  islem(() => {
    const e = b.sicil;
    if (e) { calistir('DELETE FROM sicil WHERE id = ?', e.id); dosyaSil(e.dosya); }
    ekle('INSERT INTO sicil (basvuru, dosya, raf, notlar, yuklendi) VALUES (?, ?, ?, ?, ?)', b.id, dosya, raf, notlar, simdi());
  });
  if (!b.sicil) { bildir(b.ogrenci.id, 'Sicil fişin teslim alındı', 'Kapalı zarftaki sicil fişin arşive kaydedildi.', 'stajlarim'); bitisBildir(b.id); }
  return c.json(basvuru(b.id));
});

/* ---------- OBS ---------- */
const obsListe = (): ObsSatiri[] => basvurular().filter(tamamlandi).map((b) => ({ id: b.id, no: b.ogrenci.no, ad: b.ogrenci.ad, staj: b.staj, firma: b.firma, baslama: b.baslama, bitis: b.bitis, isGunu: gunSay(b), obs: b.obs }));
api.get('/obs', (c) => { ben(c, 'yonetici', 'danisman'); return c.json(obsListe()); });
api.get('/obs.xlsx', (c) => {
  ben(c, 'yonetici', 'danisman');
  const v = excelYap('OBS listesi', [['Öğrenci No', 'Adı Soyadı', 'Staj', 'Firma', 'Başlama', 'Bitiş', 'İş Günü', 'Sonuç', 'OBS'], ...obsListe().map((x) => [x.no, x.ad, x.staj === 1 ? 'Staj I' : 'Staj II', x.firma, gosterTarih(x.baslama), gosterTarih(x.bitis), String(x.isGunu ?? ''), 'Başarılı', x.obs ? `Girildi ${gosterTarih(x.obs.slice(0, 10))}` : 'Bekliyor'])]);
  return new Response(v as unknown as BodyInit, { headers: { 'Content-Type': XLSX, 'Content-Disposition': `attachment; filename="obs-listesi-${bugun()}.xlsx"` } });
});
api.post('/obs', async (c) => {
  ben(c, 'yonetici', 'danisman');
  const g = await govde(c), l = nolar(g.idler).map(bul);
  if (!l.every(tamamlandi)) dur(409, 'Belgeleri tamamlanmamış staj işaretlenemez.');
  for (const b of l) {
    calistir('UPDATE basvuru SET obs = ? WHERE id = ?', g.girildi ? simdi() : null, b.id);
    if (g.girildi && !b.obs) bildir(b.ogrenci.id, 'Staj notun OBS\'ye girildi', `Staj ${b.staj === 1 ? 'I' : 'II'} sonucunu OBS'den görebilirsin.`, 'stajlarim');
  }
  return c.json({});
});

/* ---------- Bildirim ---------- */
api.get('/bildirimler', (c) => c.json(hepsi('SELECT id, baslik, metin, baglanti, okundu, tarih FROM bildirim WHERE kullanici = ? ORDER BY id DESC LIMIT 50', ben(c).id).map((x) => ({ ...x, okundu: !!x.okundu }))));
api.post('/bildirimler/okundu', (c) => { calistir('UPDATE bildirim SET okundu = 1 WHERE kullanici = ?', ben(c).id); return c.json({}); });

/* ---------- Bot ---------- */
api.post('/sor', async (c) => {
  sinirla(c, 'sor', 40, 600);
  const k = c.get('k'), m = metin((await govde(c)).metin, 'Soru', 500);
  const y = yanitla(m, hepsi('SELECT * FROM bilgi') as any, bugun(), ayarlar().teslimGunu);
  const kayit = y.durum === 'bekliyor';
  ekle('INSERT INTO soru (kullanici, metin, yanit, durum, kaynak, tarih) VALUES (?, ?, ?, ?, ?, ?)', k?.id ?? null, m, kayit ? '' : y.metin, y.durum, y.kaynak, simdi());
  calistir('DELETE FROM soru WHERE durum <> ? AND id NOT IN (SELECT id FROM soru ORDER BY id DESC LIMIT 2000)', 'bekliyor');
  if (kayit) {
    y.metin += k ? ' Soruyu staj komisyonuna ilettim, yanıtlanınca bildirim alacaksın.' : ' Soruyu staj komisyonuna ilettim. Yanıtı bildirim olarak almak için giriş yapıp sorabilirsin.';
    for (const a of yoneticiler()) bildir(a, 'Botun yanıtlayamadığı soru', m, 'sorular');
  }
  return c.json(y);
});
api.get('/sorular', (c) => { ben(c, 'yonetici'); return c.json(hepsi("SELECT s.id, k.ad AS kisi, s.metin, s.yanit, s.durum, s.kaynak, s.tarih, s.duzeltildi FROM soru s LEFT JOIN kullanici k ON k.id = s.kullanici ORDER BY s.durum = 'bekliyor' DESC, s.id DESC LIMIT 200").map((x) => ({ ...x, duzeltildi: !!x.duzeltildi }))); });
api.post('/sorular/:id', async (c) => {
  ben(c, 'yonetici');
  const s = tek('SELECT * FROM soru WHERE id = ?', no(c.req.param('id'))) ?? dur(404, 'Soru bulunamadı.');
  const g = await govde(c), y = metin(g.yanit, 'Yanıt', 2000);
  islem(() => {
    calistir("UPDATE soru SET yanit = ?, durum = 'yanitlandi', kaynak = 'Staj komisyonu', duzeltildi = 1 WHERE id = ?", y, s.id);
    if (g.kaydet) {
      calistir('DELETE FROM bilgi WHERE soru = ?', s.metin);
      ekle("INSERT INTO bilgi (soru, yanit, kaynak) VALUES (?, ?, 'Staj komisyonu')", s.metin, y);
    }
  });
  if (s.kullanici) bildir(s.kullanici, 'Sorun yanıtlandı', `${s.metin}\n${y}`, 'stajlarim');
  return c.json({});
});
api.delete('/sorular/:id', (c) => { ben(c, 'yonetici'); calistir('DELETE FROM soru WHERE id = ?', no(c.req.param('id'))); return c.json({}); });
api.get('/bilgiler', (c) => { ben(c, 'yonetici'); return c.json(hepsi('SELECT * FROM bilgi ORDER BY id DESC')); });
api.put('/bilgiler/:id', async (c) => {
  ben(c, 'yonetici');
  const g = await govde(c);
  calistir('UPDATE bilgi SET soru = ?, yanit = ?, kaynak = ? WHERE id = ?', metin(g.soru, 'Soru'), metin(g.yanit, 'Yanıt', 2000), 'Staj komisyonu', no(c.req.param('id')));
  return c.json({});
});
api.post('/bilgiler', async (c) => { ben(c, 'yonetici'); const g = await govde(c); ekle("INSERT INTO bilgi (soru, yanit, kaynak) VALUES (?, ?, 'Staj komisyonu')", metin(g.soru, 'Soru'), metin(g.yanit, 'Yanıt', 2000)); return c.json({}); });
api.delete('/bilgiler/:id', (c) => { ben(c, 'yonetici'); calistir('DELETE FROM bilgi WHERE id = ?', no(c.req.param('id'))); return c.json({}); });

/* ---------- Ayarlar ---------- */
api.get('/ayarlar', (c) => { ben(c, 'yonetici'); return c.json(ayarlar()); });
api.put('/ayarlar', async (c) => {
  ben(c, 'yonetici');
  const g = await govde(c), e = ayarlar();
  const y = { buroEposta: eposta(g.buroEposta), teslimGunu: g.teslimGunu === 10 ? 10 : 20, basvuruAcik: !!g.basvuruAcik, demoTarih: DEMO && g.demoTarih ? tarih(g.demoTarih, 'Deneme tarihi') : '' };
  ayarYaz('genel', y);
  if (y.teslimGunu !== e.teslimGunu) yenidenHesapla();
  return c.json(y);
});
function yenidenHesapla() {
  for (const b of basvurular().filter((x) => x.durum === 'inceleniyor')) {
    const h = hesapla(b.denetim, b.ogrenci, b.yuklemeTarihi, b.staj);
    calistir('UPDATE basvuru SET ozet = ?, uyarilar = ? WHERE id = ?', JSON.stringify(h.ozet), JSON.stringify(h.uyarilar), b.id);
  }
}
api.put('/takvim', async (c) => {
  ben(c, 'yonetici');
  const g = await govde(c);
  const dizi = (v: unknown, n: number) => (Array.isArray(v) && v.length <= n ? v.map(nesne) : dur(400, 'Takvim geçersiz.'));
  const t: TakvimKaydi = {
    donemler: dizi(g.donemler, 30).map((d) => {
      const y = no(d.yil), bas = tarih(d.bas, 'Başlangıç'), bit = d.bit ? tarih(d.bit, 'Bitiş') : null;
      if (+bas.slice(0, 4) !== y || (bit && bit <= bas)) dur(400, `${y} dönemi tarihleri tutarsız.`);
      return { yil: y, bas, bit };
    }).sort((a, b) => a.yil - b.yil),
    tatiller: dizi(g.tatiller, 60).map((d) => {
      const x = { bas: tarih(d.bas, 'Tatil başlangıcı'), bit: tarih(d.bit, 'Tatil bitişi'), ad: metin(d.ad, 'Tatil adı', 80) };
      return x.bit < x.bas || isodan(x.bit)! - isodan(x.bas)! > 30 ? dur(400, `${x.ad} tarihleri tutarsız.`) : x;
    }).sort((a, b) => a.bas.localeCompare(b.bas)),
  };
  if (new Set(t.donemler.map((d) => d.yil)).size !== t.donemler.length) dur(400, 'Aynı yıl iki kez yazılmış.');
  ayarYaz('takvim', t);
  takvimUygula();
  yenidenHesapla();
  return c.json(t);
});

/* ---------- Kullanıcılar ---------- */
api.get('/kullanicilar', (c) => { ben(c, 'yonetici'); return c.json(hepsi('SELECT * FROM kullanici ORDER BY rol, ad').map((x) => kisi(x as any))); });
api.post('/kullanicilar', async (c) => {
  ben(c, 'yonetici');
  const g = await govde(c);
  const rol = (['ogrenci', 'yonetici', 'danisman'] as const).find((r) => r === g.rol) ?? dur(400, 'Rol geçersiz.');
  const l = (Array.isArray(g.kisiler) ? g.kisiler : []).map(nesne);
  if (!l.length || l.length > 100) dur(400, 'Tek seferde 1 ile 100 arası kişi eklenebilir.');
  const sonuc: { ad: string; eposta: string; no: string | null; parola: string }[] = [];
  for (const x of l) {
    const ad = metin(x.ad, 'Ad soyad', 120), e = eposta(x.eposta), n = rol === 'ogrenci' ? metin(x.no, 'Öğrenci numarası', 20) : null;
    if (n && !/^\d{6,15}$/.test(n)) dur(400, `${ad} için öğrenci numarası geçersiz.`);
    sonuc.push({ ad, eposta: e, no: n, parola: randomBytes(9).toString('base64url') });
  }
  const ozetler: string[] = [];
  for (const x of sonuc) ozetler.push(await parolaOzetle(x.parola));
  try {
    islem(() => sonuc.forEach((x, i) => ekle('INSERT INTO kullanici (rol, ad, eposta, ogrenci_no, parola) VALUES (?, ?, ?, ?, ?)', rol, x.ad, x.eposta, x.no, ozetler[i])));
  } catch (e) {
    if (/UNIQUE/.test((e as Error).message)) dur(409, 'Bu e-posta ya da öğrenci numarası zaten kayıtlı.');
    throw e;
  }
  return c.json(sonuc);
});
api.delete('/kullanicilar/:id', (c) => {
  const k = ben(c, 'yonetici'), id = no(c.req.param('id'));
  if (id === k.id) dur(409, 'Kendi hesabını silemezsin.');
  const x = tek('SELECT demo FROM kullanici WHERE id = ?', id) ?? dur(404, 'Kullanıcı bulunamadı.');
  if (x.demo) dur(403, 'Deneme hesapları silinemez.');
  if (tek('SELECT 1 FROM basvuru WHERE ogrenci = ?', id)) dur(409, 'Başvurusu olan öğrenci silinemez.');
  calistir('DELETE FROM kullanici WHERE id = ?', id);
  return c.json({});
});
api.post('/sifirla', async (c) => {
  if (!DEMO) dur(404, 'Bulunamadı.');
  ben(c, 'yonetici');
  sifirla();
  await tohumla();
  return c.json({});
});
api.all('*', (c) => c.json({ hata: 'Bulunamadı.' }, 404));
