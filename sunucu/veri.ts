import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { YAZ_DONEMI, ozelTatiller, takvimAyarla } from '../src/denetim/takvim';
import { isodan, isoYaz } from '../src/denetim/tarih';
import type { Basvuru, Defter, DenetimOzeti, GenelAyar, Kullanici, Sicil, TakvimKaydi } from '../src/ortak/tipler';

const yol = process.env.VERITABANI ?? 'veri/staj.db';
if (yol !== ':memory:') mkdirSync(dirname(yol), { recursive: true });
export const db = new DatabaseSync(yol);
db.exec(`
PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS kullanici (id INTEGER PRIMARY KEY, rol TEXT NOT NULL CHECK (rol IN ('ogrenci','yonetici','danisman')), ad TEXT NOT NULL, eposta TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ogrenci_no TEXT UNIQUE, parola TEXT NOT NULL, telegram TEXT, eposta_bildirim INTEGER NOT NULL DEFAULT 1, demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS oturum (ozet TEXT PRIMARY KEY, kullanici INTEGER NOT NULL REFERENCES kullanici ON DELETE CASCADE, son INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dosya (id INTEGER PRIMARY KEY, sahip INTEGER REFERENCES kullanici ON DELETE CASCADE, ad TEXT NOT NULL, tur TEXT NOT NULL, veri BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS basvuru (id INTEGER PRIMARY KEY, ogrenci INTEGER NOT NULL REFERENCES kullanici ON DELETE CASCADE, staj INTEGER NOT NULL CHECK (staj IN (1,2)), durum TEXT NOT NULL,
  dosya INTEGER NOT NULL REFERENCES dosya, firma TEXT NOT NULL, baslama TEXT, bitis TEXT, denetim TEXT NOT NULL, ozet TEXT NOT NULL, yukleme TEXT NOT NULL, gonderildi TEXT NOT NULL,
  dogrulandi INTEGER NOT NULL DEFAULT 0, uyarilar TEXT NOT NULL DEFAULT '[]', aciklama TEXT NOT NULL DEFAULT '', buroya TEXT, obs TEXT);
CREATE TABLE IF NOT EXISTS defter (id INTEGER PRIMARY KEY, basvuru INTEGER NOT NULL UNIQUE REFERENCES basvuru ON DELETE CASCADE, dosya INTEGER NOT NULL REFERENCES dosya, durum TEXT NOT NULL,
  sayfalar TEXT NOT NULL, ozet TEXT NOT NULL, aciklama TEXT NOT NULL DEFAULT '', yuklendi TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sayfa_istegi (defter INTEGER NOT NULL REFERENCES defter ON DELETE CASCADE, sayfa INTEGER NOT NULL, aciklama TEXT NOT NULL, dosya INTEGER REFERENCES dosya, PRIMARY KEY (defter, sayfa));
CREATE TABLE IF NOT EXISTS sicil (id INTEGER PRIMARY KEY, basvuru INTEGER NOT NULL UNIQUE REFERENCES basvuru ON DELETE CASCADE, dosya INTEGER NOT NULL REFERENCES dosya, raf TEXT NOT NULL, notlar TEXT NOT NULL, yuklendi TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bildirim (id INTEGER PRIMARY KEY, kullanici INTEGER NOT NULL REFERENCES kullanici ON DELETE CASCADE, baslik TEXT NOT NULL, metin TEXT NOT NULL, baglanti TEXT NOT NULL, okundu INTEGER NOT NULL DEFAULT 0, tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS soru (id INTEGER PRIMARY KEY, kullanici INTEGER REFERENCES kullanici ON DELETE CASCADE, metin TEXT NOT NULL, yanit TEXT NOT NULL, durum TEXT NOT NULL, kaynak TEXT NOT NULL, tarih TEXT NOT NULL, duzeltildi INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS bilgi (id INTEGER PRIMARY KEY, soru TEXT NOT NULL, yanit TEXT NOT NULL, kaynak TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gonderim (id INTEGER PRIMARY KEY, kime TEXT NOT NULL, adet INTEGER NOT NULL, durum TEXT NOT NULL, dosya INTEGER NOT NULL REFERENCES dosya, tarih TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ayar (anahtar TEXT PRIMARY KEY, deger TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS b1 ON basvuru (ogrenci); CREATE INDEX IF NOT EXISTS b2 ON bildirim (kullanici, id);
`);

type Satir = Record<string, any>;
export const tek = (sql: string, ...p: any[]): Satir | undefined => db.prepare(sql).get(...p) as Satir | undefined;
export const hepsi = (sql: string, ...p: any[]): Satir[] => db.prepare(sql).all(...p) as Satir[];
export const calistir = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);
export const ekle = (sql: string, ...p: any[]): number => Number(calistir(sql, ...p).lastInsertRowid);

export function islem<T>(f: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = f();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const DEMO = process.env.DEMO === '1';
const VARSAYILAN: GenelAyar = { buroEposta: 'staj-burosu@example.com', teslimGunu: 20, basvuruAcik: true, demoTarih: DEMO ? '2026-07-10' : '' };

export function ayarlar(): GenelAyar {
  const a = tek("SELECT deger FROM ayar WHERE anahtar = 'genel'");
  return { ...VARSAYILAN, ...(a ? JSON.parse(a.deger) : {}) };
}
export const ayarYaz = (anahtar: string, d: unknown) => calistir('INSERT INTO ayar VALUES (?, ?) ON CONFLICT DO UPDATE SET deger = excluded.deger', anahtar, JSON.stringify(d));

/** Deneme sürümünde sistem tarihi sabitlenebilir; örnek formların tarihleri böylece anlamlı kalır. */
export function bugun(): string {
  const d = ayarlar().demoTarih;
  if (DEMO && isodan(d) !== null) return d;
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
}
export const simdi = () => `${bugun()}T${new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', timeStyle: 'medium' }).format(new Date())}`;

export function takvim(): TakvimKaydi {
  const a = tek("SELECT deger FROM ayar WHERE anahtar = 'takvim'");
  if (a) return JSON.parse(a.deger);
  return {
    donemler: Object.entries(YAZ_DONEMI).map(([y, d]) => ({ yil: +y, bas: isoYaz(d.bas), bit: d.bit === null ? null : isoYaz(d.bit) })),
    tatiller: ozelTatiller().map((t) => ({ bas: isoYaz(t.bas), bit: isoYaz(t.bit), ad: t.ad })),
  };
}
export function takvimUygula() {
  const t = takvim();
  takvimAyarla(
    Object.fromEntries(t.donemler.map((d) => [d.yil, { bas: isodan(d.bas)!, bit: d.bit ? isodan(d.bit) : null }])),
    t.tatiller.map((x) => ({ bas: isodan(x.bas)!, bit: isodan(x.bit)!, ad: x.ad })),
  );
}
takvimUygula();

export const kisi = (s: Satir): Kullanici => ({ id: s.id, rol: s.rol, ad: s.ad, eposta: s.eposta, ogrenciNo: s.ogrenci_no, telegram: s.telegram, epostaBildirim: !!s.eposta_bildirim });

function defterAl(basvuru: number): Defter | null {
  const d = tek('SELECT * FROM defter WHERE basvuru = ?', basvuru);
  if (!d) return null;
  const istekler = hepsi('SELECT sayfa, aciklama, dosya FROM sayfa_istegi WHERE defter = ? ORDER BY sayfa', d.id).map((i) => ({ sayfa: i.sayfa, not: i.aciklama, dosya: i.dosya }));
  return { id: d.id, basvuru, dosya: d.dosya, durum: d.durum, sayfalar: JSON.parse(d.sayfalar), ozet: JSON.parse(d.ozet), yuklendi: d.yuklendi, not: d.aciklama, istekler };
}
function sicilAl(basvuru: number): Sicil | null {
  const s = tek('SELECT * FROM sicil WHERE basvuru = ?', basvuru);
  return s ? { id: s.id, basvuru, dosya: s.dosya, raf: s.raf, notlar: s.notlar, yuklendi: s.yuklendi } : null;
}

const SEC = `SELECT b.*, k.ad AS k_ad, k.ogrenci_no AS k_no, k.eposta AS k_eposta, d.ad AS d_ad FROM basvuru b JOIN kullanici k ON k.id = b.ogrenci JOIN dosya d ON d.id = b.dosya`;
const cevir = (b: Satir): Basvuru => ({
  id: b.id, ogrenci: { id: b.ogrenci, ad: b.k_ad, no: b.k_no ?? '', eposta: b.k_eposta }, staj: b.staj, durum: b.durum, dosya: b.dosya, dosyaAdi: b.d_ad, firma: b.firma,
  baslama: b.baslama, bitis: b.bitis, denetim: JSON.parse(b.denetim), ozet: JSON.parse(b.ozet) as DenetimOzeti, yuklemeTarihi: b.yukleme, gonderildi: b.gonderildi, dogrulandi: !!b.dogrulandi,
  uyarilar: JSON.parse(b.uyarilar), not: b.aciklama, buroya: b.buroya, obs: b.obs, defter: defterAl(b.id), sicil: sicilAl(b.id),
});
export const basvurular = (ogrenci?: number): Basvuru[] => (ogrenci === undefined ? hepsi(`${SEC} ORDER BY b.gonderildi DESC, b.id DESC`) : hepsi(`${SEC} WHERE b.ogrenci = ? ORDER BY b.staj`, ogrenci)).map(cevir);
export const basvuru = (id: number): Basvuru | null => {
  const b = tek(`${SEC} WHERE b.id = ?`, id);
  return b ? cevir(b) : null;
};
