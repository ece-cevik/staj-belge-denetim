import { type Gun, gunEkle, haftaGunu, gun } from './tarih';

export interface Donem { bas: Gun; bit: Gun | null }
export interface Tatil { bas: Gun; bit: Gun; ad: string }

/** Yaz stajı yapılabilecek dönem: bahar bütünlemesinin ertesi günü ile güz yarıyılından önceki gün arası. Yönetici panelinden güncellenebilir. */
export let YAZ_DONEMI: Record<number, Donem> = {
  2023: { bas: gun(2023, 7, 8), bit: gun(2023, 10, 1) },
  2024: { bas: gun(2024, 6, 15), bit: gun(2024, 9, 8) },
  2025: { bas: gun(2025, 6, 21), bit: gun(2025, 9, 21) },
  2026: { bas: gun(2026, 7, 15), bit: gun(2026, 9, 13) },
  2027: { bas: gun(2027, 7, 3), bit: null },
};

/** Yıla göre değişen dinî bayramlar (kural dosyasındaki tablo, arifeler dahil). */
let OZEL: Tatil[] = ([
  [gun(2023, 6, 27), gun(2023, 7, 1)],
  [gun(2024, 6, 15), gun(2024, 6, 19)],
  [gun(2025, 6, 5), gun(2025, 6, 9)],
  [gun(2026, 5, 26), gun(2026, 5, 30)],
  [gun(2027, 5, 15), gun(2027, 5, 19)],
] as [Gun, Gun][]).map(([bas, bit]) => ({ bas, bit, ad: 'Kurban Bayramı' }));

export const ozelTatiller = () => OZEL;

/** Veritabanındaki takvimi devreye alır. */
export function takvimAyarla(donemler: Record<number, Donem>, tatiller: Tatil[]) {
  YAZ_DONEMI = donemler;
  OZEL = tatiller;
}

const RESMI: Record<string, string> = {
  '1-1': 'Yılbaşı',
  '4-23': '23 Nisan',
  '5-1': '1 Mayıs',
  '5-19': '19 Mayıs',
  '7-15': '15 Temmuz',
  '8-30': '30 Ağustos',
  '10-29': '29 Ekim',
};

export function tatilAdi(g: Gun): string | null {
  const d = new Date(g * 86400000);
  const r = RESMI[`${d.getUTCMonth() + 1}-${d.getUTCDate()}`];
  if (r) return r;
  return OZEL.find((t) => g >= t.bas && g <= t.bit)?.ad ?? null;
}

export function isGunu(g: Gun, cumartesi: boolean): boolean {
  const h = haftaGunu(g);
  if (h === 0 || (h === 6 && !cumartesi)) return false;
  return tatilAdi(g) === null;
}

export function isGunuSay(bas: Gun, bit: Gun, cumartesi: boolean): number {
  let n = 0;
  for (let g = bas; g <= bit; g = gunEkle(g, 1)) if (isGunu(g, cumartesi)) n++;
  return n;
}

/** Başlangıçtan itibaren n. iş gününün tarihi. */
export function bitisBul(bas: Gun, n: number, cumartesi: boolean): Gun {
  let g = bas;
  let kalan = n;
  for (;;) {
    if (isGunu(g, cumartesi) && --kalan === 0) return g;
    g = gunEkle(g, 1);
  }
}

/** Mühendislik Fakültesi akademik takviminde yaz stajını sınırlayan tarihler (kural dosyasındaki tablo). */
export const AKADEMIK: { yil: number; ad: string; bas: Gun; bit: Gun }[] = [
  { yil: 2026, ad: 'Bahar yarıyıl sonu sınavları', bas: gun(2026, 6, 17), bit: gun(2026, 6, 30) },
  { yil: 2026, ad: 'Bahar bütünleme sınavları', bas: gun(2026, 7, 8), bit: gun(2026, 7, 14) },
  { yil: 2026, ad: 'Yaz öğretimi', bas: gun(2026, 7, 27), bit: gun(2026, 8, 28) },
  { yil: 2026, ad: 'Yaz öğretimi sınavları', bas: gun(2026, 8, 31), bit: gun(2026, 9, 2) },
  { yil: 2027, ad: 'Bahar yarıyıl sonu sınavları', bas: gun(2027, 6, 10), bit: gun(2027, 6, 18) },
  { yil: 2027, ad: 'Bahar bütünleme sınavları', bas: gun(2027, 6, 28), bit: gun(2027, 7, 2) },
  { yil: 2027, ad: 'Yaz öğretimi', bas: gun(2027, 7, 19), bit: gun(2027, 8, 20) },
];
