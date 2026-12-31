import { type HamSayfa, ozetle, sayfalariDenetle, type StajAraligi } from '../ortak/defter';
import type { DefterOzeti, SayfaBilgisi } from '../ortak/tipler';
import type { Sozcuk } from './geometri';
import { ocr } from './ocr';
import { birlestir } from './oku';
import { cizim, metinKatmani, pdfAc, tuvalYap } from './pdf';

export interface DefterAnalizi { sayfalar: SayfaBilgisi[]; ozet: DefterOzeti; ham: HamSayfa[] }

/** "(Kaşe ve İmza)" yazısının üstündeki kutuda basılı yazı dışında mürekkep var mı? */
function imzaVar(t: HTMLCanvasElement, soz: Sozcuk[]): boolean | null {
  const e = soz.find((s) => /^\(?ka[sş]e$/i.test(s.metin) && s.y0 > t.height * 0.5);
  if (!e) return null;
  const o = t.width / 595;
  const x0 = Math.max(0, Math.round(e.x0 - 42 * o)), x1 = Math.min(t.width, Math.round(e.x1 + 78 * o));
  const y0 = Math.max(0, Math.round(e.y0 - 58 * o)), y1 = Math.round(e.y0 - 3 * o);
  const w = x1 - x0, h = y1 - y0;
  if (w < 5 || h < 5) return null;
  const d = cizim(t).getImageData(x0, y0, w, h).data;
  const koyu = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) koyu[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11 < 175 ? 1 : 0;
  // Tablo çizgilerini sayma: boyunca dolu satır ve sütunları at.
  const satir = Array.from({ length: h }, (_, y) => { let n = 0; for (let x = 0; x < w; x++) n += koyu[y * w + x]; return n > w * 0.6; });
  const sutun = Array.from({ length: w }, (_, x) => { let n = 0; for (let y = 0; y < h; y++) n += koyu[y * w + x]; return n > h * 0.6; });
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (koyu[y * w + x] && !satir[y] && !sutun[x]) n++;
  return n > w * h * 0.008;
}

export async function defterOku(dosya: Blob, aralik: StajAraligi, ilerle: (o: number, adim: string) => void = () => {}): Promise<DefterAnalizi> {
  const g = pdfAc(await dosya.arrayBuffer());
  const b = await g.promise;
  try {
    if (b.numPages > 150) throw new Error('Defter 150 sayfadan uzun olamaz.');
    const ham: HamSayfa[] = [];
    for (let i = 1; i <= b.numPages; i++) {
      ilerle((i - 1) / b.numPages, `Sayfa ${i} / ${b.numPages} okunuyor`);
      const s = await b.getPage(i);
      const ilk = s.getViewport({ scale: 1 });
      const v = s.getViewport({ scale: 1240 / Math.min(ilk.width, ilk.height) });
      const t = tuvalYap(v.width, v.height);
      await s.render({ canvas: t, viewport: v, background: '#ffffff' }).promise;
      let soz = await metinKatmani(s, v);
      let metin = birlestir(soz);
      if (soz.length < 8) {
        const r = await ocr(t, 'sayfa');
        soz = r.sozcukler;
        metin = r.metin;
      }
      ham.push({ metin, imza: imzaVar(t, soz) });
      t.width = t.height = 0;
      s.cleanup();
    }
    const sayfalar = sayfalariDenetle(ham, aralik);
    return { sayfalar, ozet: ozetle(ham, sayfalar), ham };
  } finally {
    await g.destroy();
  }
}
