/** PP-OCRv6 satır tanıma modeli. El yazısında ve düşük çözünürlükte Tesseract'tan belirgin şekilde iyidir. */
import * as ort from 'onnxruntime-web/wasm';
import { cizim, tuvalYap } from './pdf';

const KOK = new URL(`${import.meta.env.BASE_URL}motor/`, location.href).href;
ort.env.wasm.wasmPaths = `${KOK}ort/`;
ort.env.wasm.numThreads = 1;

/** Açılmış dosya boyutlarının toplamı; sunucu sıkıştırdığında Content-Length gerçek boyutu vermez. */
const TOPLAM = 36_000_000;
let inen = 0;
const dinleyenler = new Set<(oran: number) => void>();
async function indir(yol: string): Promise<ArrayBuffer> {
  const r = await fetch(KOK + yol);
  if (!r.ok || !r.body) throw new Error('Tanıma modeli yüklenemedi.');
  const l: Uint8Array<ArrayBuffer>[] = [];
  for (const o = r.body.getReader(); ;) {
    const { done, value } = await o.read();
    if (done) break;
    l.push(value);
    inen += value.length;
    for (const f of dinleyenler) f(Math.min(0.99, inen / TOPLAM));
  }
  return new Blob(l).arrayBuffer();
}

let hazir: Promise<{ oturum: ort.InferenceSession; harfler: string[] }> | null = null;
const al = () =>
  (hazir ??= (async () => {
    const [m, w, s] = await Promise.all([indir('rec/rec.onnx'), indir('ort/ort-wasm-simd-threaded.wasm'), fetch(`${KOK}rec/dictionary.json`)]);
    if (!s.ok) throw new Error('Tanıma modeli yüklenemedi.');
    ort.env.wasm.wasmBinary = w;
    const oturum = await ort.InferenceSession.create(m, { executionProviders: ['wasm'] });
    return { oturum, harfler: ['', ...((await s.json()) as string[]), ' '] };
  })().catch((e) => {
    hazir = null;
    inen = 0;
    throw e;
  }));

/** Modeli önceden indirir; belge yüklenince beklenmez. */
export async function tanimaHazirla(ilerle: (oran: number) => void = () => {}) {
  dinleyenler.add(ilerle);
  try { await al(); ilerle(1); } finally { dinleyenler.delete(ilerle); }
}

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
