/** Kural dosyasındaki "Ortak tanımlar" bölümünün karşılığı. */

export const bos = (s: string | undefined): boolean => {
  const t = (s ?? '').trim();
  return t === '' || /^[-–—_.\s]+$/.test(t) || /^yok\.?$/i.test(t);
};

export const kucuk = (s: string) => s.toLocaleLowerCase('tr');

export function evetHayir(s: string): 'E' | 'H' | null {
  const t = kucuk(s).replace(/[().\s]/g, '');
  if (t === 'e' || t === 'evet') return 'E';
  if (t === 'h' || t === 'hayır' || t === 'hayir') return 'H';
  return null;
}

export function epostaGecerli(s: string): boolean {
  const p = s.trim().split('@');
  if (p.length !== 2 || /\s/.test(s.trim())) return false;
  const [ad, alan] = p;
  return ad !== '' && /^[^.]+(\.[^.]+)+$/.test(alan);
}

/** Serbest metinden e-posta adaylarını ayıklar. */
export const epostaBul = (s: string): string[] => s.match(/[^\s,;/()<>|]*@[^\s,;/()<>|]*/g) ?? [];

/** İşaretleri ve ülke/şehirlerarası önekini atar. */
export function telSade(s: string): string {
  const r = s.replace(/[\s\-–().+/]/g, '');
  if (/^90\d{10}$/.test(r)) return r.slice(2);
  if (/^0\d{10}$/.test(r)) return r.slice(1);
  return r;
}

export function telefonGecerli(s: string): boolean {
  const r = telSade(s);
  return /^[2-5]\d{9}$/.test(r) || /^850\d{7}$/.test(r) || /^444\d{4}$/.test(r);
}

export const cepGecerli = (s: string): boolean => /^5\d{9}$/.test(telSade(s));

/** "/" "," ";" ya da satır sonuyla ayrılmış numaraları böler; dahili ekini ayırır. */
export function telefonlar(s: string): string[] {
  return s
    .split(/[\n,;|/]|\s+-\s+|(?:dahili|dah\.?|ext\.?|pbx)\s*:?/i)
    .map((p) => p.replace(/[^\d+()\s\-.]/g, '').trim())
    .filter((p) => /\d/.test(p));
}

export function tcGecerli(s: string): boolean {
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const h = [...s].map(Number);
  const tek = h[0] + h[2] + h[4] + h[6] + h[8];
  const cift = h[1] + h[3] + h[5] + h[7];
  const on = (((tek * 7 - cift) % 10) + 10) % 10;
  return on === h[9] && h.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === h[10];
}

const HARF = /^[\p{L}\s]+$/u;

export function adSorunu(ham: string): string | null {
  const s = ham.trim();
  if (bos(s)) return 'Alan boş.';
  if (!HARF.test(s)) return 'Harf ve boşluk dışında karakter var.';
  const k = s.split(/\s+/);
  if (k.length < 2) return 'Ad ve soyad birlikte yazılmamış.';
  if (k.some((w) => [...w].length < 2)) return 'Tek harfli sözcük var.';
  return null;
}

const UNVAN = new Set([
  'prof', 'doç', 'doc', 'dr', 'öğr', 'ogr', 'üyesi', 'uyesi', 'gör', 'gor', 'arş', 'ars', 'yrd', 'uzm', 'av', 'müh',
  'muh', 'bilg', 'yük', 'yuk', 'ing', 'öğretim', 'mühendis',
]);

/** Madde 15: unvanlar ve noktalı tek harf kısaltmaları kabul edilir. */
export function yetkiliAdSorunu(ham: string): string | null {
  if (bos(ham)) return 'Alan boş.';
  const k = ham.replace(/\./g, '. ').trim().split(/\s+/).filter((w) => !UNVAN.has(kucuk(w).replace(/\./g, '')));
  let kisaltma = 0;
  const kalan = k.filter((w) => {
    if (/^\p{L}\.$/u.test(w)) {
      kisaltma++;
      return false;
    }
    return true;
  });
  if (kalan.length === 0) return 'Ad ve soyad yazılmamış.';
  if (kisaltma > 0 && kalan.length === 1) return adSorunu(`${kalan[0]} ${kalan[0]}`);
  return adSorunu(kalan.join(' '));
}

const SAYI_SOZ: Record<string, number> = {
  bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40,
  elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90, yüz: 100, bin: 1000,
};

/** Metindeki ilk sayıyı bulur: "1.250", "50+", "yaklaşık 200", "yüz elli". */
export function sayiBul(ham: string): number | null {
  const m = /\d{1,3}(?:[.\s]\d{3})+(?!\d)|\d+/.exec(ham);
  if (m) return Number(m[0].replace(/[.\s]/g, ''));
  // Bitişik yazım ("yüzelli") için en uzun sözcükten başlayarak ayır.
  const soz = Object.keys(SAYI_SOZ).sort((a, b) => b.length - a.length);
  let toplam = 0;
  let ara = 0;
  let bulundu = false;
  for (const w of kucuk(ham).split(/[^\p{L}]+/u)) {
    const parca: number[] = [];
    let k = w;
    while (k) {
      const s = soz.find((x) => k.startsWith(x));
      if (!s) break;
      parca.push(SAYI_SOZ[s]);
      k = k.slice(s.length);
    }
    if (k || !parca.length) continue;
    bulundu = true;
    for (const p of parca) {
      if (p === 1000) {
        toplam += (ara || 1) * 1000;
        ara = 0;
      } else if (p === 100) ara = (ara || 1) * 100;
      else ara += p;
    }
  }
  return bulundu ? toplam + ara : kucuk(ham).trim() === 'sıfır' ? 0 : null;
}

const ALANLAR =
  /bilgisayar|bilg\b|bil\.|yazılım|yazilim|elektr|haberleşme|makin|endüstri|endustri|inşaat|insaat|mekatronik|kontrol|otomasyon|kimya|gıda|çevre|cevre|jeoloji|maden|harita|metalurji|malzeme|biyomedikal|software|computer|network|sistem|veri|donanım|uçak|gemi|otomotiv|enerji|petrol|tekstil|matematik|fizik|ziraat|mimar/;

/** Sayının yanında bir mühendislik alanı yazıyor mu? 'belirsiz': metin var ama alan tanınmadı. */
export function muhendisAlani(ham: string): 'var' | 'yok' | 'belirsiz' {
  const t = kucuk(ham);
  if (ALANLAR.test(t)) return 'var';
  const kalan = t
    .replace(/mühendis\p{L}*|muhendis\p{L}*|kişi|adet|toplam|yaklaşık|müh\.?|alan\p{L}*/gu, '')
    .replace(/[^\p{L}]/gu, '');
  return sayiBul(kalan) === null && kalan.length >= 3 ? 'belirsiz' : 'yok';
}
