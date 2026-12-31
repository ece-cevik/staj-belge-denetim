/** PP-OCRv6 satır tanıma modeli. El yazısında ve düşük çözünürlükte Tesseract'tan belirgin şekilde iyidir. */
import * as ort from 'onnxruntime-web/wasm';
import { cizim, tuvalYap } from './pdf';

const KOK = new URL(`${import.meta.env.BASE_URL}motor/`, location.href).href;
ort.env.wasm.wasmPaths = `${KOK}ort/`;
ort.env.wasm.numThreads = 1;

let hazir: Promise<{ oturum: ort.InferenceSession; harfler: string[] }> | null = null;
const al = () =>
  (hazir ??= (async () => {
    const [m, s] = await Promise.all([fetch(`${KOK}rec/rec.onnx`), fetch(`${KOK}rec/dictionary.json`)]);
    if (!m.ok || !s.ok) throw new Error('Tanıma modeli yüklenemedi.');
    const oturum = await ort.InferenceSession.create(await m.arrayBuffer(), { executionProviders: ['wasm'] });
    return { oturum, harfler: ['', ...((await s.json()) as string[]), ' '] };
  })().catch((e) => {
    hazir = null;
    throw e;
  }));

const YUK = 48;

export async function tani(satir: HTMLCanvasElement): Promise<{ metin: string; guven: number }> {
  const { oturum, harfler } = await al();
  const w = Math.min(1600, Math.max(24, Math.round((satir.width / satir.height) * YUK)));
  const c = tuvalYap(w, YUK);
  const g = cizim(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(satir, 0, 0, w, YUK);
  const d = g.getImageData(0, 0, w, YUK).data;
  const n = w * YUK;
  const x = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) x[k * n + i] = d[i * 4 + 2 - k] / 127.5 - 1;
  const ad = oturum.inputNames[0];
  const o = (await oturum.run({ [ad]: new ort.Tensor('float32', x, [1, 3, YUK, w]) }))[oturum.outputNames[0]];
  const [, T, C] = o.dims as number[];
  const v = o.data as Float32Array;
  let metin = '', once = 0, top = 0, say = 0;
  for (let t = 0; t < T; t++) {
    let en = 0;
    for (let k = 1; k < C; k++) if (v[t * C + k] > v[t * C + en]) en = k;
    if (en !== once && en !== 0) { metin += harfler[en] ?? ''; top += v[t * C + en]; say++; }
    once = en;
  }
  o.dispose();
  return { metin: metin.trim(), guven: say ? top / say : 0 };
}
