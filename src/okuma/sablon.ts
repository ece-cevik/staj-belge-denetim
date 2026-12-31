import type { AlanId } from '../denetim/turler';
import type { Es, Kutu, Sozcuk } from './geometri';
import ham from './sablon.json';

/** Şablon koordinatları PDF puntosu cinsindendir (A4, 595 x 842). */
export const SAYFA = { w: 595.32, h: 841.92 };

const k = (x0: number, y0: number, x1: number, y1: number): Kutu => ({ x0, y0, x1, y1 });

/** Alanın değer hücresi ve hücreyi bulmaya yarayan etiketin satır ortası. */
export const HUCRELER: Partial<Record<AlanId, Kutu>> = {
  baslik: k(109, 73, 396, 88),
  dokumanNo: k(468, 18, 554, 36), ilkYayin: k(468, 36, 554, 51), revizyonTarihi: k(468, 51, 554, 66),
  revizyonNo: k(468, 66, 554, 81), sayfaNo: k(468, 81, 554, 99),
  tc: k(158, 219, 278, 233), ogrenciAd: k(158, 233, 278, 249), dogumTarihi: k(158, 249, 278, 272), ogrenciNo: k(158, 272, 278, 286),
  oncekiStaj: k(397, 219, 560, 272), ogrenciIletisim: k(397, 272, 560, 286),
  firmaAd: k(142, 299, 261, 318), faaliyet: k(142, 318, 261, 332), firmaTel: k(142, 332, 261, 347), faks: k(142, 347, 261, 362),
  firmaEposta: k(142, 362, 261, 377), calisan: k(142, 377, 261, 391), muhendis: k(142, 391, 261, 415),
  yurtdisi: k(432, 299, 560, 318), baslama: k(432, 318, 560, 332), bitis: k(432, 332, 560, 347), stajTuru: k(432, 347, 560, 377),
  cumartesi: k(432, 377, 560, 391), ucret: k(432, 391, 560, 415),
  // Hücre 560'a kadar uzanır, ama sağ ucuna çoğu zaman alttaki kutunun kaşesi taşar.
  yetkiliAd: k(120, 427, 383, 442), unvan: k(120, 442, 383, 456), yetkiliEposta: k(120, 456, 383, 471), yetkiliTel: k(120, 471, 383, 485),
};

export const KASE_KUTUSU = k(383, 442, 560, 485);
export const FIRMA_BOLUMU = k(142, 299, 261, 415);
/** Öğrenci onayı kutusunun alt şeridi: "Tarih:" ve "İmza:" */
export const ONAY_TARIHI = k(69, 607, 140, 633);
export const OGRENCI_IMZASI = k(167, 603, 291, 633);
export const EK_BOLGESI = k(440, 104, 560, 146);

export const duz = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/[^a-zçğıöşü0-9]/g, '');

/** Şablonda yalnızca bir kez geçen sözcükler. */
const TEK = new Map((ham as [string, number, number, number, number][]).map((w) => [w[0], w]));

/** Belgedeki sözcükleri şablondakilerle eşleştirir. Belgede birden çok geçen sözcük kullanılmaz. */
export function eslestir(sozcukler: Sozcuk[]): Es[] {
  const g = new Map<string, Sozcuk | null>();
  for (const s of sozcukler) {
    const d = duz(s.metin);
    if (TEK.has(d)) g.set(d, g.has(d) ? null : s);
  }
  const es: Es[] = [];
  for (const [d, s] of g) {
    if (!s) continue;
    const t = TEK.get(d)!;
    // Sol kenar ve düşey orta: sözcük genişliği yazı tipine göre değişebilir.
    es.push([t[1], (t[2] + t[4]) / 2, s.x0, (s.y0 + s.y1) / 2]);
  }
  return es;
}
