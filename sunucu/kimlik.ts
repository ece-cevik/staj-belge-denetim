import { createHash, randomBytes, scrypt as s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { calistir, kisi, tek } from './veri';
import type { Kullanici } from '../src/ortak/tipler';

const scrypt = promisify(s) as (p: string, t: Buffer, n: number, o: object) => Promise<Buffer>;
const AYAR = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function parolaOzetle(p: string): Promise<string> {
  const tuz = randomBytes(16);
  return `${tuz.toString('base64')}.${(await scrypt(p.normalize('NFKC'), tuz, 32, AYAR)).toString('base64')}`;
}
export async function parolaDogru(p: string, ozet: string): Promise<boolean> {
  const [t, h] = ozet.split('.');
  if (!t || !h) return false;
  const y = await scrypt(p.normalize('NFKC'), Buffer.from(t, 'base64'), 32, AYAR);
  const x = Buffer.from(h, 'base64');
  return x.length === y.length && timingSafeEqual(x, y);
}
/** Hesap yokken de aynı süre harcansın diye kullanılan boş özet. */
export const SAHTE_OZET = await parolaOzetle(randomBytes(12).toString('hex'));

const ozet = (t: string) => createHash('sha256').update(t).digest('hex');
export const OTURUM_SURESI = 12 * 3600;

export async function oturumAc(kullanici: number): Promise<string> {
  const t = randomBytes(32).toString('base64url');
  await calistir('DELETE FROM oturum WHERE son < ?', Date.now());
  await calistir('INSERT INTO oturum VALUES (?, ?, ?)', ozet(t), kullanici, Date.now() + OTURUM_SURESI * 1000);
  return t;
}
export const oturumKapat = (t: string) => calistir('DELETE FROM oturum WHERE ozet = ?', ozet(t));
export async function oturumdaki(t: string | undefined): Promise<Kullanici | null> {
  if (!t) return null;
  const k = await tek('SELECT k.* FROM oturum o JOIN kullanici k ON k.id = o.kullanici WHERE o.ozet = ? AND o.son > ?', ozet(t), Date.now());
  return k ? kisi(k) : null;
}

/** Kayan pencere sınırı. Veritabanında tutulur, bütün sunucu kopyaları aynı sayıyı görür. Sorgu adresi düz saklanmaz. */
export async function sinirAsildi(anahtar: string, enCok: number, saniye: number): Promise<boolean> {
  const a = ozet(anahtar), t = Date.now();
  await calistir('DELETE FROM deneme WHERE son < ?', t);
  // Önce yazıp sonra sayar: aynı anda gelen istekler sınırı birlikte aşamaz.
  await calistir('INSERT INTO deneme VALUES (?, ?)', a, t + saniye * 1000);
  return (await tek('SELECT COUNT(*)::int AS n FROM deneme WHERE anahtar = ?', a))!.n > enCok;
}
