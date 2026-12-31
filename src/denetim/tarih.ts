/** 1970'ten bu yana gün sayısı. Saat dilimi karışmasın diye tarihler böyle tutulur. */
export type Gun = number;

export const gun = (y: number, a: number, g: number): Gun => Math.round(Date.UTC(y, a - 1, g) / 86400000);
export const gunEkle = (g: Gun, n: number): Gun => g + n;
export const haftaGunu = (g: Gun): number => new Date(g * 86400000).getUTCDay();
export const yil = (g: Gun): number => new Date(g * 86400000).getUTCFullYear();

export function yaz(g: Gun): string {
  const d = new Date(g * 86400000);
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${iki(d.getUTCDate())}.${iki(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

export function isodan(s: string): Gun | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? kur(+m[3], +m[2], +m[1]) : null;
}

const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const sade = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const AY_SADE = AYLAR.map(sade);

function kur(g: number, a: number, y: number): Gun | null {
  if (a < 1 || a > 12 || g < 1 || y < 1900 || y > 2100) return null;
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCMonth() === a - 1 && d.getUTCDate() === g ? gun(y, a, g) : null;
}

/** Gün-ay-yıl sırasındaki tarihi çözer. Takvimde olmayan ya da biçime uymayan değerde null döner. */
export function tarihCoz(ham: string): Gun | null {
  const s = ham.trim().replace(/\s+/g, ' ');
  let m = /^(\d{1,2})\s?([./-])\s?(\d{1,2})\s?\2\s?(\d{4})\.?$/.exec(s);
  if (m) return kur(+m[1], +m[3], +m[4]);
  m = /^(\d{1,2})[ ./-]([\p{L}]+)[ ./-](\d{4})$/u.exec(s);
  if (m) {
    const ay = AY_SADE.indexOf(sade(m[2]));
    return ay < 0 ? null : kur(+m[1], ay + 1, +m[3]);
  }
  return null;
}

export const isoYaz = (g: Gun): string => new Date(g * 86400000).toISOString().slice(0, 10);
