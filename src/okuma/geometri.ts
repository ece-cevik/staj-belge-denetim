export interface Kutu { x0: number; y0: number; x1: number; y1: number }
export interface Sozcuk extends Kutu { metin: string; guven: number }
/** 3x3 izdüşüm matrisi (satır sıralı). */
export type Izdusum = number[];
export const BIRIM: Izdusum = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function uygula(h: Izdusum, x: number, y: number): [number, number] {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

export function tersi(m: Izdusum): Izdusum {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det);
}

function coz(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    if (Math.abs(a[p][i]) < 1e-12) return null;
    [a[i], a[p]] = [a[p], a[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const k = a[r][i] / a[i][i];
      for (let c = i; c < n; c++) a[r][c] -= k * a[i][c];
      b[r] -= k * b[i];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let t = b[i];
    for (let c = i + 1; c < n; c++) t -= a[i][c] * x[c];
    x[i] = t / a[i][i];
  }
  return x;
}

/** [şablonX, şablonY, sayfaX, sayfaY] */
export type Es = [number, number, number, number];

/** En küçük kareler izdüşümü. Koordinatlar küçültülerek sayısal kararlılık sağlanır. */
export function izdusumBul(es: Es[]): Izdusum | null {
  const S = 1000;
  const n = 8;
  const a = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const b = new Array<number>(n).fill(0);
  const ekle = (r: number[], v: number) => {
    for (let i = 0; i < n; i++) {
      b[i] += r[i] * v;
      for (let j = 0; j < n; j++) a[i][j] += r[i] * r[j];
    }
  };
  for (const [X, Y, U, V] of es) {
    const x = X / S, y = Y / S, u = U / S, v = V / S;
    ekle([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
    ekle([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  }
  const h = coz(a, b);
  if (!h) return null;
  return [h[0], h[1], h[2] * S, h[3], h[4], h[5] * S, h[6] / S, h[7] / S, 1];
}

/** Aykırı eşleşmeleri eleyerek izdüşüm bulur (RANSAC). */
export function saglamIzdusum(es: Es[], esik: number): { h: Izdusum; iyi: number } | null {
  if (es.length < 6) return null;
  let tohum = 7;
  const rast = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
  const uygun = (h: Izdusum) =>
    es.filter(([x, y, u, v]) => {
      const [a, b] = uygula(h, x, y);
      return Math.hypot(a - u, b - v) < esik;
    });
  let en: Es[] = [];
  for (let t = 0; t < 600; t++) {
    const s = new Set<number>();
    while (s.size < 4) s.add(Math.floor(rast() * es.length));
    const h = izdusumBul([...s].map((i) => es[i]));
    if (!h) continue;
    const u = uygun(h);
    if (u.length > en.length) en = u;
  }
  if (en.length < 6) return null;
  let h = izdusumBul(en);
  if (!h) return null;
  en = uygun(h);
  h = en.length >= 6 ? izdusumBul(en) : null;
  return h ? { h, iyi: en.length } : null;
}
