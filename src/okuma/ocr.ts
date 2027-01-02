import { createWorker, PSM, type Worker } from 'tesseract.js';
import type { Sozcuk } from './geometri';

const KOK = new URL(`${import.meta.env.BASE_URL}motor/ocr/`, location.href).href;
export type Dil = 'tur' | 'eng';
const isciler: Partial<Record<Dil, Promise<Worker>>> = {};

const al = (dil: Dil) =>
  (isciler[dil] ??= createWorker(dil, 1, {
    workerPath: `${KOK}worker.min.js`, corePath: KOK.replace(/\/$/, ''), langPath: KOK.replace(/\/$/, ''), workerBlobURL: false, gzip: true,
  }).catch((e) => {
    delete isciler[dil];
    throw e;
  }));

export const ocrHazirla = () => Promise.all([al('tur'), al('eng')]);

export interface OcrSonuc { metin: string; guven: number; sozcukler: Sozcuk[] }

export async function ocr(tuval: HTMLCanvasElement, tur: 'sayfa' | 'blok' | 'satir', izinli = '', dil: Dil = 'tur'): Promise<OcrSonuc> {
  const w = await al(dil);
  await w.setParameters({
    tessedit_pageseg_mode: { sayfa: PSM.AUTO, blok: PSM.SINGLE_BLOCK, satir: PSM.SINGLE_LINE }[tur],
    tessedit_char_whitelist: izinli,
    preserve_interword_spaces: '0',
    user_defined_dpi: '288',
  });
  const { data } = await w.recognize(tuval, {}, { text: true, blocks: true });
  const sozcukler: Sozcuk[] = [];
  for (const b of data.blocks ?? [])
    for (const p of b.paragraphs)
      for (const l of p.lines) for (const s of l.words) sozcukler.push({ metin: s.text, guven: s.confidence / 100, ...s.bbox });
  const guven = sozcukler.length ? sozcukler.reduce((t, s) => t + s.guven * s.metin.length, 0) / sozcukler.reduce((t, s) => t + s.metin.length, 0) : 0;
  return { metin: data.text.trim(), guven, sozcukler };
}
