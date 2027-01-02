import type { Alan, AlanId, Belge } from '../denetim/turler';
import { type Es, type Kutu, type Sozcuk, type Izdusum, saglamIzdusum, tersi, uygula, izdusumBul } from './geometri';
import { cizgiSatirlari, duzlestir, hucreTemizle, murekkepBul, satirBol, type Resim } from './goruntu';
import { ayir, izYap, type KutuGirdisi } from './imza';
import { epostaBul, epostaGecerli, evetHayir, tcGecerli, telefonGecerli, telefonlar } from '../denetim/bicim';
import { tarihCoz } from '../denetim/tarih';
import { motorHazirla } from './hazirla';
import { ocr } from './ocr';
import { tani } from './tanima';
import { cizim, type GomuluResim, OLCEK, pdfOku, resimOku, type Sayfa, tuvalYap } from './pdf';
import { duz, EK_BOLGESI, eslestir, FIRMA_BOLUMU, HUCRELER, KASE_KUTUSU, OGRENCI_IMZASI, ONAY_TARIHI, SAYFA } from './sablon';

export interface Okuma {
  belge: Belge;
  /** Düzleştirilmiş sayfa; arayüzde ve yerel modelde kullanılır. */
  tuval: HTMLCanvasElement;
  kutular: Partial<Record<AlanId | 'kase' | 'ogrenciImza', Kutu>>;
  tarama: boolean;
  uyarilar: string[];
  /** Kaşe/imza kutularına yapıştırılmış görsellerin parmak izleri. */
  ozetler: { kase: string[]; ogrenciImza: string[] };
}

export type Ilerleme = (oran: number, adim: string) => void;

const K = (k: Kutu, s = OLCEK): Kutu => ({ x0: k.x0 * s, y0: k.y0 * s, x1: k.x1 * s, y1: k.y1 * s });
const orta = (s: Kutu) => [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2] as const;
const icinde = (s: Kutu, k: Kutu) => {
  const [x, y] = orta(s);
  return x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1;
};
const kesisim = (a: Kutu, b: Kutu) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const alani = (k: Kutu) => (k.x1 - k.x0) * (k.y1 - k.y0);

function kes(t: HTMLCanvasElement, k: Kutu, buyut = 1, pay = 0): HTMLCanvasElement {
  const w = k.x1 - k.x0, h = k.y1 - k.y0;
  const c = tuvalYap(w * buyut + pay * 2, h * buyut + pay * 2);
  const g = cizim(c);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(t, k.x0, k.y0, w, h, pay, pay, w * buyut, h * buyut);
  return c;
}

/** Sözcükleri satırlara dizip okuma sırasında birleştirir. */
export function birlestir(s: Sozcuk[]): string {
  const satirlar: Sozcuk[][] = [];
  for (const x of [...s].sort((a, b) => orta(a)[1] - orta(b)[1])) {
    const son = satirlar.at(-1);
    if (son && Math.abs(orta(son[0])[1] - orta(x)[1]) < (x.y1 - x.y0) * 0.6) son.push(x);
    else satirlar.push([x]);
  }
  return satirlar
    .map((l) => {
      l.sort((a, b) => a.x0 - b.x0);
      return l.reduce((t, x, i) => t + (i && x.x0 - l[i - 1].x1 > (x.y1 - x.y0) * 0.12 ? ' ' : '') + x.metin, '');
    })
    .join('\n');
}

function dondur(t: HTMLCanvasElement, ceyrek: number): HTMLCanvasElement {
  const yan = ceyrek % 2 === 1;
  const c = tuvalYap(yan ? t.height : t.width, yan ? t.width : t.height);
  const g = cizim(c);
  g.translate(c.width / 2, c.height / 2);
  g.rotate((ceyrek * Math.PI) / 2);
  g.drawImage(t, -t.width / 2, -t.height / 2);
  return c;
}

const pikselEs = (es: Es[]): Es[] => es.map(([x, y, u, v]) => [x * OLCEK, y * OLCEK, u, v]);

interface Hizali { tuval: HTMLCanvasElement; resim: Resim; sozcukler: Sozcuk[]; h: Izdusum; bulundu: boolean }

async function hizala(s: Sayfa, ilerle: Ilerleme): Promise<Hizali> {
  const resimAl = (t: HTMLCanvasElement) => cizim(t).getImageData(0, 0, t.width, t.height);
  if (!s.tarama && s.sozcukler.length > 40) {
    const r = saglamIzdusum(pikselEs(eslestir(s.sozcukler)), 10 * OLCEK);
    return { tuval: s.tuval, resim: resimAl(s.tuval), sozcukler: s.sozcukler, h: r?.h ?? izdusumBul([[0, 0, 0, 0], [1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 1, 1]])!, bulundu: !!r };
  }
  await motorHazirla((o) => ilerle(0.05 + o * 0.08, o < 1 ? `Okuma modeli indiriliyor, %${Math.round(o * 100)} (yalnızca ilk seferde)` : 'Okuma modeli açılıyor'));
  let en: { t: HTMLCanvasElement; soz: Sozcuk[]; es: Es[]; r: ReturnType<typeof saglamIzdusum> } | null = null;
  for (const c of [0, 1, 3, 2]) {
    ilerle(0.15 + (c ? 0.1 : 0), c ? 'Sayfa yönü düzeltiliyor' : 'Yazılar okunuyor');
    const t = c ? dondur(s.tuval, c) : s.tuval;
    const soz = (await ocr(t, 'sayfa')).sozcukler;
    const es = pikselEs(eslestir(soz));
    const r = saglamIzdusum(es, 5 * OLCEK);
    if (!en || (r?.iyi ?? 0) > (en.r?.iyi ?? 0)) en = { t, soz, es, r };
    if ((r?.iyi ?? 0) >= 25) break;
  }
  const { t, soz, r } = en!;
  const W = Math.round(SAYFA.w * OLCEK), H = Math.round(SAYFA.h * OLCEK);
  const birim: Izdusum = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  if (!r || r.iyi < 10) return { tuval: t, resim: resimAl(t), sozcukler: soz, h: birim, bulundu: false };
  ilerle(0.35, 'Sayfa düzleştiriliyor');
  const d = duzlestir(resimAl(t), r.h, W, H);
  const tuval = tuvalYap(W, H);
  cizim(tuval).putImageData(new ImageData(d.data as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
  const ters = tersi(r.h);
  const sozcukler = soz.map((x) => {
    const [cx, cy] = uygula(ters, ...orta(x));
    const [ax] = uygula(ters, x.x0, (x.y0 + x.y1) / 2);
    const [, ay] = uygula(ters, (x.x0 + x.x1) / 2, x.y0);
    return { ...x, x0: ax, x1: 2 * cx - ax, y0: ay, y1: 2 * cy - ay };
  });
  return { tuval, resim: d, sozcukler, h: birim, bulundu: true };
}

/** Beklenen hücreyi belgedeki gerçek tablo çizgilerine oturtur; büyümüş satırlar da böylece bulunur. */
function oturt(r: Resim, k: Kutu): Kutu {
  const w = k.x1 - k.x0, h = k.y1 - k.y0;
  const pay = Math.max(6 * OLCEK, h * 0.45);
  const cx: Kutu = { x0: k.x0 + w * 0.15, x1: k.x1 - w * 0.15, y0: 0, y1: 0 };
  const yakin = (liste: number[], hedef: number) => liste.reduce<number | null>((e, v) => (e === null || Math.abs(v - hedef) < Math.abs(e - hedef) ? v : e), null);
  const ust = yakin(cizgiSatirlari(r, { ...cx, y0: k.y0 - pay, y1: k.y0 + pay }, 'yatay'), k.y0);
  const alt = yakin(cizgiSatirlari(r, { ...cx, y0: k.y1 - pay, y1: k.y1 + pay }, 'yatay'), k.y1);
  const y0 = ust ?? k.y0, y1 = alt !== null && alt - y0 > h * 0.5 ? alt : k.y1;
  const yy = { x0: 0, x1: 0, y0: y0 + (y1 - y0) * 0.2, y1: y1 - (y1 - y0) * 0.2 };
  const px = 5 * OLCEK;
  const sol = yakin(cizgiSatirlari(r, { ...yy, x0: k.x0 - px, x1: k.x0 + px }, 'dusey', 0.9), k.x0);
  const sag = yakin(cizgiSatirlari(r, { ...yy, x0: k.x1 - px, x1: k.x1 + px }, 'dusey', 0.9), k.x1);
  return { x0: sol ?? k.x0, x1: sag ?? k.x1, y0, y1 };
}

const BASLIK_SATIRI: AlanId[] = ['dokumanNo', 'ilkYayin', 'revizyonTarihi', 'revizyonNo', 'sayfaNo'];
/**
 * Sağ üstteki beş satırlık tablo. Satırlar dar ve benzer olduğu için tek tek aranınca bir satır kayabilir;
 * bu yüzden altı yatay çizgisi birlikte bulunur. Tarayıcı ve Word sürümüne göre tablo basık ya da kaymış olabilir.
 */
function baslikTablosu(z: Hizali, esle: (k: Kutu) => Kutu): Partial<Record<AlanId, Kutu>> | null {
  const ilk = esle(HUCRELER.dokumanNo!), son = esle(HUCRELER.sayfaNo!);
  const w = ilk.x1 - ilk.x0, boy = son.y1 - ilk.y0;
  const ust = Math.max(0, ilk.y0 - 25 * OLCEK), alt = son.y1 + 25 * OLCEK;
  const grupla = (l: number[], pay: number) => l.reduce<[number, number][]>((g, y) => {
    const o = g.at(-1);
    if (o && y - o[1] <= pay) o[1] = y; else g.push([y, y]);
    return g;
  }, []);
  const uygun = (c: [number, number][]) => {
    const ara = c.slice(1).map((g, j) => (g[0] + g[1] - c[j][0] - c[j][1]) / 2), t = ara.reduce((x, y) => x + y, 0);
    return t > boy * 0.55 && t < boy * 1.5 && Math.max(...ara) <= Math.min(...ara) * 2.2 ? Math.abs(c[0][1] - ilk.y0) + Math.abs(t - boy) : Infinity;
  };
  // Çift çizgili dış çerçeve tek grupta toplanır; hücre, çizgilerin iç kenarları arasıdır.
  const cizgiler = grupla(cizgiSatirlari(z.resim, { x0: ilk.x0 + w * 0.2, x1: ilk.x1 - w * 0.2, y0: ust, y1: alt }, 'yatay', 0.7), 3.5 * OLCEK);
  let en: [number, number][] | null = null, enIyi = Infinity;
  for (let i = 0; i + 6 <= cizgiler.length; i++) {
    const c = cizgiler.slice(i, i + 6), p = uygun(c);
    if (p < enIyi) { en = c; enIyi = p; }
  }
  if (!en) {
    // Çizgiler silikse satırlar soldaki matbu etiketlerden bulunur.
    const e = grupla(z.sozcukler.filter((x) => x.x1 < ilk.x0 + 4 * OLCEK && x.x0 > ilk.x0 - 90 * OLCEK && x.y0 > ust && x.y1 < alt && /^(dok[uü]man|ilk|yay[iı]n|revizyon|sayfa)$/.test(duz(x.metin))).map((x) => orta(x)[1]).sort((a, b) => a - b), 5 * OLCEK).map(([a, b]) => (a + b) / 2);
    if (e.length !== 5) return null;
    const sinir = [e[0] - (e[1] - e[0]) / 2, ...e.slice(1).map((y, i) => (y + e[i]) / 2), e[4] + (e[4] - e[3]) / 2].map<[number, number]>((y) => [y, y]);
    if (uygun(sinir) === Infinity) return null;
    en = sinir;
  }
  const c = en, x = oturt(z.resim, { ...ilk, y0: c[0][1], y1: c[1][0] });
  return Object.fromEntries(BASLIK_SATIRI.map((id, i) => [id, { x0: x.x0, x1: x.x1, y0: c[i][1], y1: c[i + 1][0] }]));
}

const daralt = (k: Kutu, n: number): Kutu => ({ x0: k.x0 + n, y0: k.y0 + n, x1: k.x1 - n, y1: k.y1 - n });

const HARF_ALANI: AlanId[] = ['yurtdisi', 'cumartesi', 'ucret'];
const TARIH_ALANI: AlanId[] = ['ilkYayin', 'revizyonTarihi', 'dogumTarihi', 'baslama', 'bitis', 'onayTarihi'];
const EPOSTA_ALANI: AlanId[] = ['firmaEposta', 'yetkiliEposta', 'ogrenciIletisim'];
/** Türkçe Tesseract verisi "@" işaretini tanımıyor; ASCII içerikli alanlar İngilizce veriyle okunur. */
const ASCII_ALANI: AlanId[] = [...HARF_ALANI, ...EPOSTA_ALANI, 'tc', 'ogrenciNo', 'revizyonNo', 'dokumanNo', 'sayfaNo', 'ilkYayin', 'revizyonTarihi', 'firmaTel', 'yetkiliTel'];

/** Alanın kendi biçim kuralı varsa okumanın ona uyup uymadığı; kuralı yoksa null. Farklı okumalar arasında seçim yaparken kullanılır. */
export function bicimUygun(id: AlanId, s: string): boolean | null {
  if (id === 'tc') return tcGecerli(/^[\d\s]+/.exec(s)?.[0].replace(/\s/g, '') ?? '');
  if (id === 'ogrenciNo') return /^20\d{2}13709\d{3}$/.test(s.replace(/\s/g, ''));
  if (id === 'dokumanNo') return /^KDYS\.FR\.\d{4}$/.test(s);
  if (id === 'sayfaNo') return /^\d\/\d$/.test(s);
  if (id === 'revizyonNo') return /^\d\d$/.test(s);
  if (TARIH_ALANI.includes(id)) return tarihCoz(s) !== null;
  if (HARF_ALANI.includes(id)) return evetHayir(s) !== null;
  if (id === 'firmaTel') return telefonlar(s).some(telefonGecerli);
  if (id === 'yetkiliTel') return telefonlar(s).some(telefonGecerli) || /^\d{3,6}$/.test(s.trim());
  if (id === 'firmaEposta' || id === 'yetkiliEposta') return epostaGecerli(s);
  if (id === 'ogrenciIletisim') return epostaBul(s).some(epostaGecerli) && (!/\d[\d\s()-]{6,}/.test(s.replace(/\S*@\S*/g, '')) || telefonlar(s.replace(/\S*@\S*/g, '')).some(telefonGecerli));
  return null;
}

/** Okuyucuların bilinen, anlamı değiştirmeyen hatalarını giderir. */
export function duzelt(id: AlanId, ham: string): string {
  let s = ham.replace(/^[|[\]_\s]+|[|[\]_\s]+$/g, '');
  if (TARIH_ALANI.includes(id)) s = s.replace(/^.*?tar[iı]h\w*\s*[:.;]?\s*/i, '').replace(/\s*[:.;]?\s*[iı]mza.*$/i, '').replace(/,/g, '.').replace(/(\d)\s+(?=[\d./-])|([./-])\s+(?=\d)/g, '$1$2').replace(/^[^\d]+(?=\d)/, '');
  // Matbu başlık tarihinde küçük nokta okunmayabilir.
  if (id === 'ilkYayin' || id === 'revizyonTarihi') s = s.replace(/^(\d\d)\.?(\d\d)\.?(\d{4})$/, '$1.$2.$3');
  if (EPOSTA_ALANI.includes(id)) s = s.replace(/[([]+@|@[)\]]+/g, '@').replace(/\s*@\s*/g, '@');
  if (id === 'sayfaNo') s = s.replace(/^[1Il|]\s*[/|Il]\s*[1Il|]$/, '1/1');
  return s.trim();
}

const sadeMetin = (s: string) => s.replace(/\s/g, '').toLocaleLowerCase('tr');

/** İki bağımsız okuma (tanıma modeli ve Tesseract) karşılaştırılır; güven uyuşmaya ve alanın biçim kuralına göre verilir. */
async function hucreOku(z: Hizali, id: AlanId, k: Kutu): Promise<Alan> {
  const bos = (guven: number): Alan => ({ deger: '', guven, kaynak: 'ocr' });
  // Başlık kutusunun dış çerçevesi çift ve kalındır.
  const t = hucreTemizle(z.resim, k, OLCEK, id === 'dokumanNo' || id === 'sayfaNo' ? 4 : 2.4);
  if (!t.kutu || t.parcalar.reduce((n, p) => n + p.n, 0) < 40) return bos(0.95);
  const kh = t.kutu.y1 - t.kutu.y0, kw = t.kutu.x1 - t.kutu.x0;
  if (kh < 2 * OLCEK) return kw > 2 * OLCEK ? { deger: '-', guven: 0.9, kaynak: 'ocr' } : bos(0.8);

  const temiz = tuvalYap(t.resim.width, t.resim.height);
  cizim(temiz).putImageData(new ImageData(t.resim.data as Uint8ClampedArray<ArrayBuffer>, t.resim.width, t.resim.height), 0, 0);
  const satirlar = satirBol(t.parcalar, 6 * OLCEK);
  const p = 1.2 * OLCEK;
  const okunan: { metin: string; guven: number }[] = [];
  for (const s of satirlar.length ? satirlar : [t.kutu]) {
    const q = { x0: Math.max(0, s.x0 - 2 * p), x1: Math.min(temiz.width, s.x1 + 2 * p), y0: Math.max(0, s.y0 - p), y1: Math.min(temiz.height, s.y1 + p) };
    const r = await tani(kes(temiz, q));
    if (r.metin) okunan.push(r);
  }
  const a = { metin: duzelt(id, okunan.map((r) => r.metin).join('\n')), guven: okunan.length ? Math.min(...okunan.map((r) => r.guven)) : 0 };
  if (import.meta.env.DEV) (globalThis as { __kes?: unknown[] }).__kes?.push([id, a.metin, a.guven, temiz.toDataURL(), kes(z.tuval, k).toDataURL()]);
  const au = bicimUygun(id, a.metin);
  if (a.guven > 0.97 && au !== false) return { deger: a.metin, guven: 0.95, kaynak: 'ocr' };

  const izinli = HARF_ALANI.includes(id) && kw < 12 * OLCEK ? 'EHeh-X' : '';
  const o = await ocr(kes(temiz, { x0: Math.max(0, t.kutu.x0 - p), x1: Math.min(temiz.width, t.kutu.x1 + p), y0: Math.max(0, t.kutu.y0 - p), y1: Math.min(temiz.height, t.kutu.y1 + p) }, 1.25, 20), satirlar.length > 1 ? 'blok' : 'satir', izinli, ASCII_ALANI.includes(id) ? 'eng' : 'tur');
  const b = { metin: duzelt(id, o.metin), guven: o.guven };
  if (!a.metin && !b.metin) return { deger: '', guven: 0.1, kaynak: 'ocr', dolu: true };
  if (a.metin && sadeMetin(a.metin) === sadeMetin(b.metin)) return { deger: a.metin, guven: Math.max(a.guven, b.guven, 0.85), kaynak: 'ocr', dolu: true };
  // Yalnızca biri biçim kuralına (kimlik doğrulama hanesi, tarih, e-posta...) uyuyorsa o okuma tercih edilir.
  const bu = bicimUygun(id, b.metin);
  if (au === true) return { deger: a.metin, guven: a.guven > 0.9 ? 0.85 : 0.65, kaynak: 'ocr', dolu: true };
  if (bu === true) return { deger: b.metin, guven: b.guven > 0.9 ? 0.8 : 0.6, kaynak: 'ocr', dolu: true };
  if (!a.metin) return { deger: b.metin, guven: Math.min(b.guven, 0.4), kaynak: 'ocr', dolu: true };
  // Biçime uymayan bir değere "yanlış" demek için iki okumanın aynı olması gerekir (yukarıda döner).
  const g = au === false ? Math.min(a.guven, 0.65) : a.guven > 0.95 ? 0.85 : a.guven > 0.9 ? 0.78 : Math.min(a.guven, 0.6);
  return { deger: a.metin, guven: g, kaynak: 'ocr', dolu: true };
}

export async function belgeOku(dosya: File, ilerle: Ilerleme = () => {}): Promise<Okuma> {
  ilerle(0.05, 'Dosya açılıyor');
  const bas = new Uint8Array(await dosya.slice(0, 1024).arrayBuffer());
  const pdfMi = String.fromCharCode(...bas).includes('%PDF-');
  const sayfa = pdfMi ? await pdfOku(await dosya.arrayBuffer()) : await resimOku(dosya);
  const z = await hizala(sayfa, ilerle);
  const uyarilar: string[] = [];
  if (sayfa.sayfaSayisi > 1) uyarilar.push(`Dosya ${sayfa.sayfaSayisi} sayfa; yalnızca ilk sayfa denetlendi.`);
  if (!z.bulundu) uyarilar.push('Form düzeni tanınamadı. Belge EK-1 olmayabilir, çok bulanık ya da eksik taranmış olabilir.');

  // Uzun değerler satırları büyütüp altındakileri kaydırır; her hücre, yanındaki matbu etiketlerin kayması kadar düzeltilir.
  const sapma = z.bulundu
    ? pikselEs(eslestir(z.sozcukler)).map(([x, y, u, v]) => {
        const [a, b] = uygula(z.h, x, y);
        return { y, dx: u - a, dy: v - b };
      }).filter((q) => Math.abs(q.dx) < 25 * OLCEK && Math.abs(q.dy) < 70 * OLCEK)
    : [];
  const ortanca = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
  const esle = (k: Kutu): Kutu => {
    const p = K(k);
    const cy = (p.y0 + p.y1) / 2;
    const yakin = [...sapma].sort((a, b) => Math.abs(a.y - cy) - Math.abs(b.y - cy)).slice(0, 3).filter((q) => Math.abs(q.y - cy) < 25 * OLCEK);
    // Küçük sapmalar okuma gürültüsüdür, onları tablo çizgilerine oturtma adımı zaten giderir.
    const esik = (v: number) => (Math.abs(v) > 2.5 * OLCEK ? v : 0);
    const dx = esik(ortanca(yakin.map((q) => q.dx))), dy = esik(ortanca(yakin.map((q) => q.dy)));
    const [x0, y0] = uygula(z.h, p.x0, p.y0);
    const [x1, y1] = uygula(z.h, p.x1, p.y1);
    return { x0: x0 + dx, y0: y0 + dy, x1: x1 + dx, y1: y1 + dy };
  };
  const dijital = !sayfa.tarama && z.sozcukler.length > 40;
  const alanlar: Belge['alanlar'] = {};
  const kutular: Okuma['kutular'] = {};

  /** Başlık satırı "KABUL FORMU" sözcüklerinden bulunur; bulunamazsa beklenen yer kullanılır. */
  const baslikBul = (): Kutu => {
    const b = esle(HUCRELER.baslik!);
    const s = z.sozcukler.find((x) => duz(x.metin) === 'kabul' && x.y0 < z.tuval.height * 0.25);
    return s ? { ...b, y0: s.y0 - 6, y1: s.y1 + 6 } : b;
  };

  const baslikKutulari = baslikTablosu(z, esle);
  const girisler = Object.entries(HUCRELER) as [AlanId, Kutu][];
  let i = 0;
  for (const [id, k] of girisler) {
    ilerle(0.4 + (0.45 * i++) / girisler.length, 'Alanlar okunuyor');
    const kutu = id === 'baslik' ? baslikBul() : baslikKutulari?.[id] ?? oturt(z.resim, esle(k));
    kutular[id] = kutu;
    if (dijital) {
      const s = z.sozcukler.filter((x) => icinde(x, kutu));
      const m = s.length ? null : murekkepBul(z.resim, daralt(kutu, 1.2 * OLCEK));
      // Metin yok ama mürekkep var: alan elle, kaşeyle ya da resimle doldurulmuş.
      alanlar[id] = m && m.sayi > 60 ? await hucreOku(z, id, kutu) : { deger: birlestir(s), guven: 1, kaynak: 'metin' };
    } else if (id === 'baslik') {
      const s = z.sozcukler.filter((x) => icinde(x, { ...kutu, y0: kutu.y0 - 12, y1: kutu.y1 + 12 }));
      let metin = birlestir(s);
      if (!/(yaz\s*staj|d[öo]nem\s*i[çc]i)/i.test(metin)) metin = (await tani(kes(z.tuval, kutu))).metin || metin;
      alanlar[id] = { deger: metin, guven: /(yaz\s*staj|d[öo]nem\s*i[çc]i)/i.test(metin) ? 0.95 : 0.4, kaynak: 'ocr' };
    } else alanlar[id] = await hucreOku(z, id, kutu);
  }

  // Sağ üstteki EK ibaresi
  const ekKutu = esle(EK_BOLGESI);
  kutular.ek = ekKutu;
  let ek = birlestir(z.sozcukler.filter((x) => icinde(x, ekKutu)));
  if (!/EK\s*[-–—.]?\s*1/i.test(ek) && !dijital) {
    const t = hucreTemizle(z.resim, ekKutu, OLCEK);
    if (t.kutu) {
      const c = tuvalYap(t.resim.width, t.resim.height);
      cizim(c).putImageData(new ImageData(t.resim.data as Uint8ClampedArray<ArrayBuffer>, t.resim.width, t.resim.height), 0, 0);
      const s = satirBol(t.parcalar, 6 * OLCEK).at(-1) ?? t.kutu;
      ek = (await tani(kes(c, { x0: Math.max(0, s.x0 - 8), x1: Math.min(c.width, s.x1 + 8), y0: Math.max(0, s.y0 - 5), y1: Math.min(c.height, s.y1 + 5) }))).metin;
    }
  }
  // OCR "EK-1" yazısındaki rakamı sık sık harfe çevirir.
  ek = ek.replace(/(E[Kk]\s*[-–—.]?\s*)[Iİl|!]/, '$11').replace(/[–—.]/, '-');
  alanlar.ek = { deger: ek, guven: /EK\s*-?\s*1A?\b/i.test(ek) ? 0.95 : 0.4, kaynak: dijital ? 'metin' : 'ocr' };

  // Öğrenci onayı: konumu "Tarih:" ve "İmza:" etiketlerinden bul.
  ilerle(0.88, 'Kaşe ve imzalar inceleniyor');
  const etiket = (ad: RegExp, k: Kutu) => {
    const q = esle(k);
    return z.sozcukler.find((x) => ad.test(duz(x.metin)) && icinde(x, q));
  };
  const tEt = etiket(/^tarih/, { x0: 34, y0: 610, x1: 80, y1: 650 });
  const iEt = etiket(/^[iı]mza/, { x0: 130, y0: 610, x1: 180, y1: 650 });
  const tarihK = esle(ONAY_TARIHI);
  // Tarih etikete bitişik yazılınca OCR ikisini tek sözcük sayar; bölge etiketin matbu genişliğinden başlatılır.
  const ETIKET_EN = 26 * OLCEK;
  if (tEt) { tarihK.x0 = Math.min(tEt.x1, tEt.x0 + ETIKET_EN) + 2; tarihK.y0 = tEt.y0 - 4 * OLCEK; tarihK.y1 = tEt.y1 + 2 * OLCEK; }
  if (iEt) tarihK.x1 = iEt.x0 - 2;
  kutular.onayTarihi = tarihK;
  const tarihMetni = birlestir(z.sozcukler.filter((x) => icinde(x, tarihK)));
  if (dijital && (tarihMetni || murekkepBul(z.resim, tarihK).sayi < 60)) alanlar.onayTarihi = { deger: tarihMetni, guven: 1, kaynak: 'metin' };
  else alanlar.onayTarihi = await hucreOku(z, 'onayTarihi', { x0: tEt ? tEt.x0 - OLCEK : tarihK.x0, x1: tarihK.x1, y0: tarihK.y0, y1: tarihK.y1 });

  const sayfaAlani = z.tuval.width * z.tuval.height;
  const yapisik = (k: Kutu): GomuluResim[] =>
    sayfa.resimler.filter((r) => {
      const a = alani(r);
      if (a > sayfaAlani * 0.25 || a < 100) return false;
      const c = kesisim(r, k);
      return c > a * 0.4 || c > alani(k) * 0.4;
    });
  // Bazı tarama uygulamaları sayfayı çok sayıda katman ya da şerit olarak kaydeder.
  const katmanli = sayfa.tarama && sayfa.resimler.length > 12;
  const girdi = (kutu: Kutu, yoksay: Kutu[]): KutuGirdisi => ({
    resim: z.resim, kutu, yoksay, olcek: OLCEK, tarama: !dijital,
    yapisik: katmanli ? [] : yapisik(kutu), dijitalEk: sayfa.ekler.some((e) => kesisim(e, kutu) > 0),
  });

  const kk = oturt(z.resim, esle(KASE_KUTUSU));
  kutular.kase = kk;
  const kasePay = daralt(kk, 1.5 * OLCEK);
  const matbu = esle({ x0: 384, y0: 457, x1: 435, y1: 471 });
  const etiketler = z.sozcukler.filter((x) => icinde(x, { x0: matbu.x0 - 20, y0: matbu.y0 - 20, x1: matbu.x1 + 20, y1: matbu.y1 + 20 }) && /^([iı]mza|kaşe|kase)/.test(duz(x.metin)));
  const kaseYoksay = etiketler.length ? etiketler.map((e) => ({ x0: e.x0 - 4, y0: e.y0 - 5, x1: e.x1 + 4, y1: e.y1 + 7 })) : [matbu];
  const kg = girdi(kasePay, dijital ? [...kaseYoksay, ...z.sozcukler.filter((x) => icinde(x, kasePay))] : [...kaseYoksay, matbu]);
  const ki = ayir(kg);
  const kase = izYap(kg, ki, 'Kaşe', ki.kase, ki.kaseEmin);
  const yetkiliImza = izYap(kg, ki, 'İmza', ki.imza, ki.imzaEmin);

  const ik = esle(OGRENCI_IMZASI);
  if (iEt) { ik.x0 = Math.min(iEt.x1, iEt.x0 + 24 * OLCEK) + 3; ik.y0 = iEt.y0 - 21 * OLCEK; ik.y1 = iEt.y1 - 1.5 * OLCEK; }
  kutular.ogrenciImza = ik;
  const og = girdi(ik, dijital ? z.sozcukler.filter((x) => icinde(x, ik)) : []);
  const oi = ayir(og);
  // Öğrenci kutusunda kaşe beklenmez; mürekkep varsa imza sayılır.
  const oVar = oi.imza || oi.kase || oi.m.sayi > alani(ik) * 0.006;
  const ogrenciImza = izYap(og, oi, 'İmza', oVar, oi.imza || !oVar);

  // Firma bölümünde kaşe: tablo çizgilerini aşan renkli mürekkep.
  let firmaKasesi = false;
  if (kase.var && kk) {
    const y = kes(z.tuval, kasePay, 1, 10);
    const o = await ocr(y, 'blok');
    alanlar.yetkiliKaseMetni = { deger: o.metin.replace(/[iİ]mza\s*\/\s*Kaşe/i, '').trim(), guven: 0.8, kaynak: 'ocr' };
  }
  const f = esle(FIRMA_BOLUMU);
  const fm = murekkepBul(z.resim, daralt(f, OLCEK));
  const tasan = fm.parcalar.filter((p) => p.y1 - p.y0 > 18 * OLCEK && p.y1 - p.y0 < fm.h * 0.9 && p.x1 - p.x0 > 12 * OLCEK).length;
  const fResim = yapisik(f).length > 0;
  if (fResim || (fm.renkli > (f.x1 - f.x0) * (f.y1 - f.y0) * 0.02 && tasan > 0)) {
    firmaKasesi = true;
    const o = await ocr(kes(z.tuval, f, 1, 10), 'blok');
    alanlar.firmaKaseMetni = { deger: o.metin, guven: 0.8, kaynak: 'ocr' };
  }

  ilerle(1, 'Tamamlandı');
  const ozetAl = (g: KutuGirdisi) => g.yapisik.map((r) => r.ozet).filter(Boolean);
  return {
    belge: { alanlar, firmaKasesi, kase, yetkiliImza, ogrenciImza },
    tuval: z.tuval, kutular, tarama: !dijital, uyarilar, ozetler: { kase: ozetAl(kg), ogrenciImza: ozetAl(og) },
  };
}
