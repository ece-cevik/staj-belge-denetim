import type { Iz } from '../denetim/turler';
import type { Kutu } from './geometri';
import type { Murekkep, Resim } from './goruntu';
import { murekkepBul, zeminIzi } from './goruntu';
import type { GomuluResim } from './pdf';

export interface KutuGirdisi {
  resim: Resim;
  kutu: Kutu;
  yoksay: Kutu[];
  /** Kutuyla çakışan, PDF içine ayrı eklenmiş görseller. */
  yapisik: GomuluResim[];
  dijitalEk: boolean;
  tarama: boolean;
  olcek: number;
}

export interface KutuIzi { m: Murekkep; imza: boolean; kase: boolean; imzaEmin: boolean; kaseEmin: boolean; zemin: number }

/** Mürekkep parçalarının biçimine bakarak kaşe yazısı ile imza çizgisini ayırır. */
export function ayir(g: KutuGirdisi): KutuIzi {
  const m = murekkepBul(g.resim, g.kutu, g.yoksay);
  const o = g.olcek;
  const alan = m.w * m.h || 1;
  const zemin = zeminIzi(g.resim, g.kutu);
  if (m.sayi < alan * 0.0025) return { m, imza: false, kase: false, imzaEmin: true, kaseEmin: true, zemin };
  // Hücre kenarına yapışan ince uzun parçalar tablo çizgisi kalıntısıdır.
  const p = m.parcalar.filter((q) => {
    const w = q.x1 - q.x0, h = q.y1 - q.y0;
    const kenar = q.x0 < 2 || q.y0 < 2 || q.x1 > m.w - 2 || q.y1 > m.h - 2;
    return !(kenar && (w < 2 * o || h < 2 * o) && w + h > 6 * o);
  });
  const harf = p.filter((q) => {
    const h = q.y1 - q.y0, w = q.x1 - q.x0;
    return h >= 2.2 * o && h <= 13 * o && w <= 14 * o && w >= 0.4 * o;
  });
  const buyuk = p.filter((q) => {
    const w = q.x1 - q.x0, h = q.y1 - q.y0;
    if (Math.hypot(w, h) < 24 * o || h < 7 * o) return false;
    return !cerceve(m, q, o);
  });
  const cerceveli = p.some((q) => Math.hypot(q.x1 - q.x0, q.y1 - q.y0) > 24 * o && cerceve(m, q, o));
  const kase = harf.length >= 8 || (cerceveli && harf.length >= 3);
  const imza = buyuk.length > 0;
  return {
    m, zemin, imza, kase,
    imzaEmin: imza ? buyuk.some((q) => (q.y1 - q.y0) > 10 * o) : harf.length < 3 || harf.length > 14,
    kaseEmin: kase ? harf.length >= 14 : harf.length <= 3,
  };
}

/** Parçanın mürekkebi kutusunun kenarlarında toplanıyorsa bu bir kaşe çerçevesidir. */
function cerceve(m: Murekkep, q: Kutu & { n: number }, o: number): boolean {
  const w = q.x1 - q.x0, h = q.y1 - q.y0, t = Math.max(2, Math.round(1.6 * o));
  let ust = 0, alt = 0, sol = 0, sag = 0;
  for (let x = q.x0; x < q.x1; x++) {
    let a = 0, b = 0;
    for (let i = 0; i < t; i++) { a |= m.maske[(q.y0 + i) * m.w + x]; b |= m.maske[(q.y1 - 1 - i) * m.w + x]; }
    ust += a; alt += b;
  }
  for (let y = q.y0; y < q.y1; y++) {
    let a = 0, b = 0;
    for (let i = 0; i < t; i++) { a |= m.maske[y * m.w + q.x0 + i]; b |= m.maske[y * m.w + q.x1 - 1 - i]; }
    sol += a; sag += b;
  }
  return ust > w * 0.7 && alt > w * 0.7 && sol > h * 0.6 && sag > h * 0.6;
}

const YOK: Iz = { var: false, islak: false, yapistirma: false, emin: true, aciklama: '' };

/** Bulguları kural dosyasındaki üç koşula (var, ıslak, yapıştırılmamış) çevirir. */
export function izYap(g: KutuGirdisi, k: KutuIzi, ad: 'Kaşe' | 'İmza', bulundu: boolean, emin: boolean): Iz {
  if (g.yapisik.length)
    return { var: true, islak: false, yapistirma: true, emin: true, aciklama: 'Kutunun üzerine PDF içinde ayrı bir resim eklenmiş; kâğıda basılmış ya da atılmış değil.' };
  if (g.dijitalEk)
    return { var: true, islak: false, yapistirma: false, emin: true, aciklama: 'Kutuda PDF programıyla eklenmiş dijital imza ya da damga var, ıslak değil.' };
  if (!bulundu) return { ...YOK, emin, aciklama: `${ad === 'Kaşe' ? 'Kutuda kaşe' : 'Kutuda imza'} bulunamadı.` };
  if (!g.tarama)
    return { var: true, islak: false, yapistirma: false, emin: true, aciklama: `${ad} bilgisayarda çizilmiş; belge kâğıttan taranmamış.` };
  if (k.zemin > 0.6)
    return { var: true, islak: false, yapistirma: true, emin: k.zemin > 0.8, aciklama: `${ad} çevresinde kâğıttan farklı renkte dikdörtgen bir zemin var; resim olarak yapıştırılmış görünüyor.` };
  if (k.m.dalga < 4)
    return { var: true, islak: false, yapistirma: false, emin: false, aciklama: `${ad} var ama çizgilerin tonu hiç değişmiyor; ıslak mürekkepten çok baskıya benziyor.` };
  return { var: true, islak: true, yapistirma: false, emin: emin && k.m.dalga > 9, aciklama: `${ad} var; mürekkep tonu yer yer değişiyor, çevresinde yapıştırma izi yok.` };
}
