/** Staj defteri sayfalarının denetimi ve özeti. Tamamı cihazda çalışır; metin dışarı gönderilmez. */
import { isGunu, isGunuSay } from '../denetim/takvim';
import { isodan, isoYaz, tarihCoz, yaz } from '../denetim/tarih';
import type { DefterOzeti, SayfaBilgisi } from './tipler';

export interface HamSayfa { metin: string; /** null: imza kutusu bulunamadı. */ imza: boolean | null }
export interface StajAraligi { baslama: string | null; bitis: string | null; cumartesi: boolean }

const TARIH = /(\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{4}|\d{1,2}\s+\p{L}{4,8}\s+\d{4})/u;
const SABLON = /tarih\s*:|konu\s*:|\(?ka[sş]e ve [iı]mza\)?|\(?sayfa no\)?|staj defteri|bal[iı]kes[iı]r [uü]n[iı]vers[iı]tes[iı]/giu;
const sozcukSay = (s: string) => (s.replace(SABLON, ' ').match(/\p{L}{2,}/gu) ?? []).length;
const kapakMi = (s: string) => /staj\s+defter[iıİI]/i.test(s) && /[öo][ğg]renc[iıİI]\s*no|staj\s+yer[iıİI]/i.test(s);

export function sayfalariDenetle(ham: HamSayfa[], a: StajAraligi): SayfaBilgisi[] {
  const bas = a.baslama ? isodan(a.baslama) : null, bit = a.bitis ? isodan(a.bitis) : null;
  const gorulen = new Map<number, number>();
  let oncekiMetin = '';
  const l = ham.map<SayfaBilgisi>((h, i) => {
    const kelime = sozcukSay(h.metin), sorunlar: string[] = [];
    if (i === 0 && kapakMi(h.metin)) return { no: 1, kelime, tarih: null, konu: 'Kapak', sorunlar };
    const etiketli = /tar[iıİI]h\s*[:;]\s*([^\n]{0,30})/i.exec(h.metin)?.[1] ?? '';
    const t = tarihCoz((TARIH.exec(etiketli) ?? TARIH.exec(h.metin))?.[0].replace(/\s*([./-])\s*/g, '$1') ?? '');
    const konu = /(?:^|\s)konu\s*[:;]\s*([^\n]{3,90})/i.exec(h.metin)?.[1].replace(/\(ka[sş]e.*$/i, '').trim() ?? '';
    if (kelime < 3) return { no: i + 1, kelime, tarih: null, konu, sorunlar: ['Sayfa boş ya da okunamıyor.'] };
    if (kelime < 25) sorunlar.push(`Yazı çok kısa (${kelime} sözcük).`);
    if (t === null) sorunlar.push('Tarih bulunamadı.');
    else {
      if (gorulen.has(t)) { if (h.metin === oncekiMetin) sorunlar.push(`Sayfa ${gorulen.get(t)} ile aynı.`); }
      else gorulen.set(t, i + 1);
      if (bas !== null && bit !== null && (t < bas || t > bit)) sorunlar.push(`${yaz(t)} staj tarihleri dışında.`);
      else if (!isGunu(t, a.cumartesi)) sorunlar.push(`${yaz(t)} iş günü değil.`);
    }
    if (h.imza === false) sorunlar.push('Kaşe ve imza görünmüyor.');
    oncekiMetin = h.metin;
    return { no: i + 1, kelime, tarih: t === null ? null : isoYaz(t), konu, sorunlar };
  });
  if (l.length && bas !== null && bit !== null) {
    const eksik: string[] = [];
    for (let g = bas; g <= bit && eksik.length < 60; g++) if (isGunu(g, a.cumartesi) && !gorulen.has(g)) eksik.push(yaz(g).slice(0, 5));
    if (eksik.length) l[0].sorunlar.push(`Defterde ${isGunuSay(bas, bit, a.cumartesi)} iş gününden ${eksik.length} günün sayfası bulunamadı: ${eksik.slice(0, 8).join(', ')}${eksik.length > 8 ? '…' : ''}`);
  }
  return l;
}

const DUR = new Set('ve ile bir bu için olarak daha sonra çok gibi ise de da ki olan her en ya kadar üzerinde üzerine göre arasında birlikte ettim yaptım oldu ilk iki gün staj stajımın çalıştım kullandım yazdım ekledim hazırladım gösterdim öğrendim inceledim düzelttim'.split(' '));
const terimler = (s: string) => (s.toLocaleLowerCase('tr').match(/[\p{L}.+#]{3,}/gu) ?? []).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w.length > 2 && !DUR.has(w));

/** Cümleleri defter genelindeki terim ağırlığına göre puanlar, defterin başından sonuna dengeli dağıtarak seçer. */
export function ozetle(ham: HamSayfa[], sayfalar: SayfaBilgisi[], adet = 7): DefterOzeti {
  const cumle: { sayfa: number; metin: string; t: string[]; p: number }[] = [];
  const df = new Map<string, Set<number>>();
  const toplam = new Map<string, number>();
  ham.forEach((h, i) => {
    if (sayfalar[i]?.konu === 'Kapak') return;
    const g = h.metin.split(/\n(?=\s*(?:tar[iıİI]h|konu)\s*:)/i)[0].replace(/^([^\n.!?]{3,70})\n(?=\s*\p{Lu})/u, '').replace(/\s*\n\s*/g, ' ');
    for (const c of g.split(/(?<=[.!?])\s+(?=\p{Lu})/u)) {
      const n = (c.match(/\p{L}{2,}/gu) ?? []).length;
      const t = terimler(c);
      for (const w of t) { (df.get(w) ?? df.set(w, new Set()).get(w)!).add(i); toplam.set(w, (toplam.get(w) ?? 0) + 1); }
      if (n >= 6 && n <= 40) cumle.push({ sayfa: i + 1, metin: c.trim(), t, p: 0 });
    }
  });
  const N = Math.max(1, ham.length);
  const kac = new Map<string, number>();
  for (const c of cumle) kac.set(c.metin, (kac.get(c.metin) ?? 0) + 1);
  for (const c of cumle) c.p = kac.get(c.metin)! > 1 ? -1 : c.t.reduce((a, w) => a + Math.log(1 + N / df.get(w)!.size) * Math.log(1 + toplam.get(w)!), 0) / Math.sqrt(c.t.length + 3);
  const secilen: typeof cumle = [];
  for (let k = 0; k < adet; k++) {
    const dilim = cumle.filter((c) => Math.min(adet - 1, Math.floor(((c.sayfa - 1) / N) * adet)) === k && c.p > 0).sort((a, b) => b.p - a.p)[0];
    if (dilim) secilen.push(dilim);
  }
  const t = [...toplam].filter(([w, n]) => n >= 2 && df.get(w)!.size >= 2 && df.get(w)!.size < N * 0.6).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 6).map(([w]) => w);
  return { cumleler: secilen.map(({ sayfa, metin }) => ({ sayfa, metin })), terimler: t };
}
