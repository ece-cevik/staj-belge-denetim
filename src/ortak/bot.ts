/** Soru-cevap botu. Dışarıdaki bir modele soru göndermez: bilgi bankasında arar, tarihleri akademik takvimden hesaplar. */
import { bitisBul, isGunuSay, tatilAdi, YAZ_DONEMI } from '../denetim/takvim';
import { gun, gunEkle, haftaGunu, isodan, tarihCoz, yaz, yil } from '../denetim/tarih';
import type { Bilgi } from './tipler';

export interface Yanit { metin: string; durum: 'yanitlandi' | 'bekliyor' | 'konudisi'; kaynak: string; oneriler: string[] }

const DUR = new Set('ve veya ile bir bu şu o da de mi mı mu mü miyim mıyım muyum müyüm ne nasıl neden niçin hangi için gibi ben benim biz siz bana var yok olur olmaz ise ama ki çok daha en her acaba lütfen merhaba selam hocam gerekir gerekiyor lazım yapabilir yapabilirim yapmak edeceğim edicem edebilirim ediyorum yapıcam yapacağım yapacağın olmadan sadece yalnızca hem yapıyorum olabilir olursam olursa oldum yapmalıyım yapmam yaparken istiyorum hoca veriliyor nedir eder etmek zaman staj stajı stajım stajımı stajımın stajda stajın'.split(' ').map(duzle));
export function duzle(s: string) {
  return s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9@./ ]/g, ' ');
}
const ESLER: Record<string, string> = { evrak: 'belge', dokuman: 'belge', kagit: 'belge', yapistir: 'resim', gorsel: 'resim', sirket: 'isyeri', firma: 'isyeri', kurum: 'isyeri', maas: 'ucret', para: 'ucret', muhur: 'kase', rapor: 'saglik', hasta: 'saglik', hastaland: 'saglik', dijital: 'resim', elektronik: 'resim', ulas: 'iletisim', sigorta: 'sgk', yurtdisi: 'yurtdi', erasmus: 'yurtdi', bayram: 'tatil', kac: 'kac' };
export function kokler(s: string): string[] {
  return duzle(s).replace(/ne zaman|son gun|hangi tarih/g, 'tarih').replace(/\bek ?([123]a?)\b/g, 'ek$1').replace(/kabul (edilmez|etmez)\w*/g, 'reddedilir').replace(/(yarida|yarim) birak\w*/g, 'iptal').split(/\s+/).map((w) => w.replace(/^[./]+|[./]+$/g, '')).filter((w) => w.length > 1 && !DUR.has(w)).map((w) => {
    for (const [a, b] of Object.entries(ESLER)) if (w.startsWith(a)) return b;
    return w;
  });
}
/** Türkçe eklerden bağımsız karşılaştırma: sözcükler ortak bir kökle başlıyorsa aynı sayılır. */
function ayni(a: string, b: string): boolean {
  if (a === b) return true;
  const kisa = Math.min(a.length, b.length);
  let n = 0;
  while (n < kisa && a[n] === b[n]) n++;
  return n >= 5 || (n >= 4 && n >= kisa - 1);
}
const varMi = (l: string[], k: string) => l.some((x) => ayni(x, k));

const KONU = /staj|defter|sicil|fis|kabul formu|ek ?-?[123]|kase|imza|isyeri|is yeri|firma|sirket|sgk|sigorta|obs|komisyon|muhendis|basvur|butunleme|akademik takvim|mezun|danisman|vlog|zarf|tatil|bayram|is gunu|ucret|el kitab|devam zorun|yonerge|erasmus|cumartesi/;

function tarihleriBul(s: string): number[] {
  const y = [...s.matchAll(/\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{4}|\d{1,2}\s+\p{L}+\s+\d{4}/gu)].map((m) => tarihCoz(m[0])).filter((x): x is number => x !== null);
  return y;
}
const YILSIZ = /(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)/giu;
const GUNLER = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];

function takvimYaniti(soru: string, bugun: string, teslimGunu: number): string | null {
  const t = duzle(soru);
  const b = isodan(bugun)!;
  let tarihler = tarihleriBul(soru);
  if (!tarihler.length) tarihler = [...soru.matchAll(YILSIZ)].map((m) => tarihCoz(`${m[1]} ${m[2]} ${bugun.slice(0, 4)}`)).filter((x): x is number => x !== null).map((g) => (g < b - 30 ? tarihCoz(yaz(g).replace(/\d{4}$/, String(yil(g) + 1))) ?? g : g));
  const cmt = /cumartesi/.test(t) && !/cumartesi (calis|yok|haric)\w*(mi|ma)/.test(t);
  const donem = (y: number) => {
    const d = YAZ_DONEMI[y];
    return d ? `${y} yaz stajı en erken ${yaz(d.bas)} tarihinde başlayabilir${d.bit === null ? '; güz yarıyılının başlangıcı henüz girilmediği için son gün belli değil.' : `, en geç ${yaz(d.bit)} tarihinde bitmelidir.`}` : null;
  };
  if (tarihler.length >= 2 && tarihler[0] < tarihler[1] && tarihler[1] - tarihler[0] < 200) {
    const n = isGunuSay(tarihler[0], tarihler[1], cmt);
    return `${yaz(tarihler[0])} – ${yaz(tarihler[1])} arası ${n} iş günü${cmt ? ' (cumartesiler dahil)' : ''}. ${n === 20 ? 'Yaz stajı için gereken tam 20 iş gününe uyuyor.' : `Staj tam 20 iş günü olmalı; bu başlangıç için bitiş ${yaz(bitisBul(tarihler[0], 20, cmt))} olur.`}`;
  }
  if (tarihler.length) {
    const g = tarihler[0];
    const tatil = tatilAdi(g);
    if (/tatil|bayram|is gunu mu|calisil/.test(t) && !/bit|basla/.test(t)) return tatil ? `${yaz(g)} ${tatil} nedeniyle iş günü sayılmaz.` : haftaGunu(g) === 0 ? `${yaz(g)} pazar, iş günü sayılmaz.` : `${yaz(g)} ${GUNLER[haftaGunu(g)]} günü ve kayıtlı bir resmî tatil değil.${haftaGunu(g) === 6 ? ' Cumartesi, yalnızca işyeri cumartesi çalışıyorsa iş günüdür.' : ''}`;
    if (/basla|bit|staj|uygun|teslim|basvur/.test(t)) {
      const s = [`${yaz(g)} başlangıçlı 20 iş günlük staj ${yaz(bitisBul(g, 20, false))} tarihinde biter. İşyeri cumartesi de çalışıyorsa bitiş ${yaz(bitisBul(g, 20, true))} olur.`];
      const d = YAZ_DONEMI[yil(g)];
      if (d && g < d.bas) s.push(`Bu tarih yaz stajı için erken, en erken başlangıç ${yaz(d.bas)}.`);
      else if (d?.bit && bitisBul(g, 20, false) > d.bit) s.push(`Bu staj güz yarıyılına taşıyor; ${yaz(d.bit)} tarihine kadar bitmeli.`);
      if (haftaGunu(g) !== 1) s.push('Stajın pazartesi başlaması beklenir, başka gün için gerekçe yazılır.');
      s.push(`Kabul formunu en geç ${yaz(gunEkle(g, -teslimGunu))} tarihinde yüklemelisin.`);
      return s.join(' ');
    }
  }
  if (/(yaz staj|staj).*(ne zaman|hangi tarih|en erken|en gec|son gun|araliginda).*(basla|bit|yap)|ne zaman (basla|bit|yap)|(basla|bit)\w* ne zaman/.test(t) && !/defter|sicil|basvuru|dont?em ici|donem ici/.test(t)) {
    const y = +(/20\d\d/.exec(t)?.[0] ?? (YAZ_DONEMI[yil(b)]?.bit && b > YAZ_DONEMI[yil(b)].bit! ? yil(b) + 1 : yil(b)));
    return donem(y);
  }
  if (/(tatil|bayram)/.test(t) && /(hangi|ne zaman|liste|bu yaz|sayil)/.test(t)) {
    const y = +(/20\d\d/.exec(t)?.[0] ?? yil(b));
    const l: string[] = [];
    for (let g = gun(y, 6, 1); g <= gun(y, 10, 31); g++) {
      const a = tatilAdi(g);
      if (a && !l.some((x) => x.startsWith(a))) l.push(`${a} (${yaz(g)}${tatilAdi(g + 1) === a ? ' ve sonrası' : ''})`);
    }
    return `Resmî ve dinî bayramlar ile pazar günleri staj gününden sayılmaz. ${y} haziran-ekim arasındaki tatiller: ${l.join(', ')}.`;
  }
  return null;
}

interface Indeks { b: Bilgi; s: string[]; y: string[] }
function benzerlik(q: string[], x: Indeks, agirlik: (k: string) => number): number {
  let p = 0, t = 0;
  for (const k of new Set(q)) {
    const w = agirlik(k);
    t += w;
    if (varMi(x.s, k)) p += w;
    else if (varMi(x.y, k)) p += w * 0.6;
  }
  const s = [...new Set(x.s)];
  const kapsama = s.filter((k) => varMi(q, k)).reduce((a, k) => a + agirlik(k), 0) / (s.reduce((a, k) => a + agirlik(k), 0) || 1);
  return t ? (p / t) * 0.75 + kapsama * 0.25 : 0;
}

const TARIH = new RegExp(`${YILSIZ.source}(\\s+\\d{4})?\\S*|\\d{1,2}[./-]\\d{1,2}[./-]\\d{4}\\S*`, 'giu');
/** Kısa devam sorularını ("peki 10 Ağustos'ta?") bir önceki soruyla birlikte anlar. */
export function yanitla(soru: string, bilgiler: Bilgi[], bugun: string, teslimGunu: number, onceki = ''): Yanit {
  const y = tekYanit(soru, bilgiler, bugun, teslimGunu);
  const devam = /^\s*(peki|ya|o zaman|o halde)(\s|,)/i.test(soru);
  const tarihli = new RegExp(TARIH.source, 'iu').test(soru);
  // Yalnızca açıkça devam eden ya da tek başına tarih olan sorular öncekiyle birleşir; yeni konu eski yanıtı almamalı.
  if (!onceki || (!devam && !(tarihli && y.durum !== 'yanitlandi'))) return y;
  const b = tekYanit(`${tarihli ? onceki.replace(TARIH, ' ') : onceki} ${soru.replace(/^\s*(peki|ya|o zaman|o halde)[\s,]+/i, '')}`, bilgiler, bugun, teslimGunu);
  return b.durum === 'yanitlandi' ? b : y;
}

function tekYanit(soru: string, bilgiler: Bilgi[], bugun: string, teslimGunu: number): Yanit {
  const t = duzle(soru);
  if (/^\s*(merhaba|selam|iyi gunler|gunaydin|tesekkur\w*|sagol|sag ol)\W*\s*$/.test(t)) return { metin: 'Merhaba! Staj başvurusu, tarihler, defter, sicil fişi ya da SGK hakkında sorabilirsin.', durum: 'yanitlandi', kaynak: 'Bot', oneriler: [] };
  const takvim = takvimYaniti(soru, bugun, teslimGunu);
  if (takvim) return { metin: takvim, durum: 'yanitlandi', kaynak: 'Akademik takvim', oneriler: [] };
  const q = kokler(soru);
  const ix = bilgiler.map<Indeks>((b) => ({ b, s: kokler(b.soru), y: kokler(b.yanit) }));
  const onbellek = new Map<string, number>();
  const agirlik = (k: string) => {
    let w = onbellek.get(k);
    if (w === undefined) onbellek.set(k, (w = Math.log(1 + ix.length / (1 + ix.filter((x) => varMi(x.s, k) || varMi(x.y, k)).length))));
    // Form adı sorunun asıl konusudur: EK-2 sorusu EK-3 yanıtı almamalı.
    return /^ek[123]a?$/.test(k) ? w * 3 : w;
  };
  const l = ix.map((x) => ({ b: x.b, p: benzerlik(q, x, agirlik) })).sort((a, b) => b.p - a.p);
  const konuda = KONU.test(t);
  const yakin = (bas: number) => l.slice(bas).filter((x) => x.p > 0.16).slice(0, 3).map((x) => x.b.soru);
  if (l[0] && l[0].p >= (konuda ? 0.45 : 0.62)) return { metin: l[0].b.yanit, durum: 'yanitlandi', kaynak: l[0].b.kaynak, oneriler: yakin(1).slice(0, 2) };
  if (!konuda && (l[0]?.p ?? 0) < 0.62) return { metin: 'Ben yalnızca stajla ilgili soruları yanıtlıyorum. Başvuru, tarihler, defter, sicil fişi ya da SGK hakkında sorabilirsin.', durum: 'konudisi', kaynak: 'Bot', oneriler: [] };
  return { metin: 'Bunun kesin yanıtını bilmiyorum, yanlış bilgi vermemek için tahmin de yürütmüyorum.', durum: 'bekliyor', kaynak: '', oneriler: yakin(0) };
}
