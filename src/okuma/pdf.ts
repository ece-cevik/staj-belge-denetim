import * as pdfjs from 'pdfjs-dist';
import isci from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Kutu, Sozcuk } from './geometri';

pdfjs.GlobalWorkerOptions.workerSrc = isci;
const KOK = `${import.meta.env.BASE_URL}motor/pdf/`;

/** Görüntü işleme çözünürlüğü: 1 punto = 4 piksel (288 dpi). */
export const OLCEK = 4;

export interface GomuluResim extends Kutu { ozet: string }
export interface Sayfa {
  tuval: HTMLCanvasElement;
  /** Metin katmanındaki sözcükler (piksel). */
  sozcukler: Sozcuk[];
  resimler: GomuluResim[];
  /** Dijital mürekkep, damga ya da imza eki (piksel). */
  ekler: Kutu[];
  tarama: boolean;
  sayfaSayisi: number;
}

export function tuvalYap(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export const cizim = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;

const carp = (a: number[], b: number[]) => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];

function birimKutu(m: number[]): Kutu {
  const p = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Aynı görselin başka belgede tekrarını yakalamak için küçük bir parmak izi. */
function resimOzeti(r: unknown): string {
  const o = r as { bitmap?: ImageBitmap; data?: Uint8ClampedArray; width: number; height: number } | null;
  if (!o) return '';
  let f = 2166136261;
  const kat = (v: number) => (f = Math.imul(f ^ v, 16777619) >>> 0);
  if (o.bitmap) {
    const c = tuvalYap(24, 24);
    const g = cizim(c);
    g.drawImage(o.bitmap, 0, 0, 24, 24);
    for (const v of g.getImageData(0, 0, 24, 24).data) kat(v >> 2);
  } else if (o.data) {
    const adim = Math.max(1, Math.floor(o.data.length / 4001));
    for (let i = 0; i < o.data.length; i += adim) kat(o.data[i]);
  } else return '';
  return `${o.width}x${o.height}-${f.toString(16)}`;
}

export const pdfAc = (veri: ArrayBuffer) =>
  pdfjs.getDocument({
    data: veri, cMapUrl: `${KOK}cmaps/`, cMapPacked: true, standardFontDataUrl: `${KOK}standard_fonts/`,
    wasmUrl: `${KOK}wasm/`, iccUrl: `${KOK}iccs/`, enableXfa: false,
  });

/** Metin katmanındaki sözcükler, verilen görünümün piksel koordinatlarında. */
export async function metinKatmani(s: pdfjs.PDFPageProxy, v: pdfjs.PageViewport): Promise<Sozcuk[]> {
  const sozcukler: Sozcuk[] = [];
  const metin = await s.getTextContent();
  for (const it of metin.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    const t = carp(v.transform, it.transform);
    const boy = Math.hypot(t[2], t[3]);
    const en = it.width * v.scale;
    let i = 0;
    for (const p of it.str.split(/(\s+)/)) {
      if (p.trim()) {
        sozcukler.push({
          metin: p, guven: 1, x0: t[4] + (en * i) / it.str.length, x1: t[4] + (en * (i + p.length)) / it.str.length,
          y0: t[5] - boy * 0.8, y1: t[5] + boy * 0.2,
        });
      }
      i += p.length;
    }
  }
  return sozcukler;
}

export async function pdfOku(veri: ArrayBuffer): Promise<Sayfa> {
  const gorev = pdfAc(veri);
  const belge = await gorev.promise;
  try {
    const s = await belge.getPage(1);
    const ilk = s.getViewport({ scale: 1 });
    // Sayfa boyu ne olursa olsun A4 genişliğine ölçekle; aşırı büyük sayfalar belleği doldurmasın.
    const olcek = (595.32 * OLCEK) / Math.min(ilk.width, ilk.height);
    const v = s.getViewport({ scale: olcek });
    const tuval = tuvalYap(v.width, v.height);
    await s.render({ canvas: tuval, viewport: v, background: '#ffffff' }).promise;

    const sozcukler = await metinKatmani(s, v);

    const ekler: Kutu[] = [];
    for (const a of await s.getAnnotations()) {
      const [x0, y0] = v.convertToViewportPoint(a.rect[0], a.rect[1]);
      const [x1, y1] = v.convertToViewportPoint(a.rect[2], a.rect[3]);
      const kutu = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1) };
      const yazi = a.fieldValue ?? (a.subtype === 'FreeText' ? a.contentsObj?.str : '');
      if (typeof yazi === 'string' && yazi.trim()) {
        // Form alanı değerini alan genişliğine yay.
        const satirlar = yazi.split(/\r\n?|\n/);
        satirlar.forEach((st: string, n: number) => {
          const ps = st.split(/\s+/).filter(Boolean);
          const h = (kutu.y1 - kutu.y0) / satirlar.length;
          const w = (kutu.x1 - kutu.x0) / Math.max(1, ps.length);
          ps.forEach((p, j) => sozcukler.push({ metin: p, guven: 1, x0: kutu.x0 + w * j, x1: kutu.x0 + w * (j + 0.8), y0: kutu.y0 + h * n, y1: kutu.y0 + h * (n + 1) }));
        });
      }
      if (['Ink', 'Stamp'].includes(a.subtype) || a.fieldType === 'Sig') ekler.push(kutu);
    }

    const resimler: GomuluResim[] = [];
    const O = pdfjs.OPS;
    const ops = await s.getOperatorList();
    let m = v.transform as number[];
    const yigin: number[][] = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      const f = ops.fnArray[i];
      const a = ops.argsArray[i];
      if (f === O.save) yigin.push(m);
      else if (f === O.restore) m = yigin.pop() ?? m;
      else if (f === O.transform) m = carp(m, Array.from(a as ArrayLike<number>));
      else if (f === O.paintFormXObjectBegin) {
        yigin.push(m);
        if (a?.[0]) m = carp(m, Array.from(a[0] as ArrayLike<number>));
      } else if (f === O.paintFormXObjectEnd) m = yigin.pop() ?? m;
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintImageMaskXObject) {
        let ozet = '';
        try {
          const ad = a[0];
          ozet = resimOzeti(typeof ad === 'string' ? (ad.startsWith('g_') ? s.commonObjs : s.objs).get(ad) : ad);
        } catch { /* Çözülememiş görselde yalnızca konum kullanılır. */ }
        resimler.push({ ...birimKutu(m), ozet });
      }
    }

    const alan = tuval.width * tuval.height;
    const buyuk = resimler.reduce((t, r) => {
      const a = (r.x1 - r.x0) * (r.y1 - r.y0);
      return a > alan * 0.05 ? t + a : t;
    }, 0);
    return { tuval, sozcukler, resimler, ekler, tarama: buyuk > alan * 0.5, sayfaSayisi: belge.numPages };
  } finally {
    await gorev.destroy();
  }
}

export async function resimOku(dosya: Blob): Promise<Sayfa> {
  const b = await createImageBitmap(dosya, { imageOrientation: 'from-image' });
  const o = (595.32 * OLCEK) / Math.min(b.width, b.height);
  const tuval = tuvalYap(b.width * o, b.height * o);
  const g = cizim(tuval);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, tuval.width, tuval.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, tuval.width, tuval.height);
  b.close();
  return { tuval, sozcukler: [], resimler: [], ekler: [], tarama: true, sayfaSayisi: 1 };
}
