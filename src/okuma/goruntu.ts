import { type Izdusum, type Kutu, uygula } from './geometri';

/** Ham piksel verisi; tarayıcıya bağlı değildir, testlerde de kullanılır. */
export interface Resim { data: Uint8ClampedArray; width: number; height: number }

export const parlaklik = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
const doygunluk = (d: Uint8ClampedArray, i: number) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);

export function kisit(k: Kutu, w: number, h: number): Kutu {
  return { x0: Math.max(0, Math.floor(k.x0)), y0: Math.max(0, Math.floor(k.y0)), x1: Math.min(w, Math.ceil(k.x1)), y1: Math.min(h, Math.ceil(k.y1)) };
}

/** Sayfayı şablon düzlemine oturtur (h: şablon pikseli -> kaynak pikseli). */
export function duzlestir(k: Resim, h: Izdusum, w: number, y: number): Resim {
  const c = new Uint8ClampedArray(w * y * 4);
  for (let r = 0; r < y; r++)
    for (let s = 0; s < w; s++) {
      const [u, v] = uygula(h, s, r);
      const o = (r * w + s) * 4;
      c[o + 3] = 255;
      const x0 = Math.floor(u), y0 = Math.floor(v);
      if (x0 < 0 || y0 < 0 || x0 >= k.width - 1 || y0 >= k.height - 1) {
        c[o] = c[o + 1] = c[o + 2] = 255;
        continue;
      }
      const a = u - x0, b = v - y0, i = (y0 * k.width + x0) * 4, j = i + k.width * 4;
      for (let n = 0; n < 3; n++)
        c[o + n] = (k.data[i + n] * (1 - a) + k.data[i + 4 + n] * a) * (1 - b) + (k.data[j + n] * (1 - a) + k.data[j + 4 + n] * a) * b;
    }
  return { data: c, width: w, height: y };
}

/** Bölgedeki kâğıt parlaklığı (üst çeyrek değeri). */
export function kagit(r: Resim, k: Kutu): number {
  const q = kisit(k, r.width, r.height);
  const his = new Uint32Array(256);
  let n = 0;
  for (let y = q.y0; y < q.y1; y += 2) for (let x = q.x0; x < q.x1; x += 2) { his[Math.round(parlaklik(r.data, (y * r.width + x) * 4))]++; n++; }
  let t = 0;
  for (let i = 255; i >= 0; i--) if ((t += his[i]) > n * 0.3) return i;
  return 255;
}

/** Yatay (ya da düşey) çizginin geçtiği satırları bulur. */
export function cizgiSatirlari(r: Resim, k: Kutu, yon: 'yatay' | 'dusey', oran = 0.75): number[] {
  const q = kisit(k, r.width, r.height);
  const esik = kagit(r, q) - 60;
  const [a0, a1, b0, b1] = yon === 'yatay' ? [q.y0, q.y1, q.x0, q.x1] : [q.x0, q.x1, q.y0, q.y1];
  const c: number[] = [];
  for (let a = a0; a < a1; a++) {
    let n = 0;
    for (let b = b0; b < b1; b++) {
      // Hafif eğik çizgileri de yakalamak için komşu satırlara da bak.
      let koyu = false;
      for (let d = -1; d <= 1 && !koyu; d++) {
        const [x, y] = yon === 'yatay' ? [b, a + d] : [a + d, b];
        if (x >= 0 && y >= 0 && x < r.width && y < r.height) koyu = parlaklik(r.data, (y * r.width + x) * 4) < esik;
      }
      if (koyu) n++;
    }
    if (n >= (b1 - b0) * oran) c.push(a);
  }
  return c;
}

export interface Parca extends Kutu { n: number }
export interface Murekkep {
  w: number; h: number;
  maske: Uint8Array;
  sayi: number;
  renkli: number;
  parcalar: Parca[];
  /** Çizgi içi koyuluk değişimi (0-255 ölçeğinde standart sapma). */
  dalga: number;
  kutu: Kutu | null;
}

/** Bölgedeki mürekkebi çıkarır; yoksay kutuları (matbu etiketler) sayılmaz. */
export function murekkepBul(r: Resim, k: Kutu, yoksay: Kutu[] = []): Murekkep {
  const q = kisit(k, r.width, r.height);
  const w = Math.max(0, q.x1 - q.x0), h = Math.max(0, q.y1 - q.y0);
  const kg = kagit(r, q);
  const maske = new Uint8Array(w * h);
  let sayi = 0, renkli = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = x + q.x0, Y = y + q.y0;
      if (yoksay.some((z) => X >= z.x0 && X < z.x1 && Y >= z.y0 && Y < z.y1)) continue;
      const i = (Y * r.width + X) * 4;
      const d = doygunluk(r.data, i);
      if (parlaklik(r.data, i) < kg - 45 || (d > 60 && parlaklik(r.data, i) < kg - 20)) {
        maske[y * w + x] = 1;
        sayi++;
        if (d > 45) renkli++;
      }
    }
  // Bağlı parçalar
  const gor = new Uint8Array(w * h);
  const parcalar: Parca[] = [];
  const yig: number[] = [];
  for (let s = 0; s < maske.length; s++) {
    if (!maske[s] || gor[s]) continue;
    gor[s] = 1;
    yig.push(s);
    const p: Parca = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    while (yig.length) {
      const c = yig.pop()!;
      const x = c % w, y = (c - x) / w;
      p.n++;
      if (x < p.x0) p.x0 = x;
      if (x >= p.x1) p.x1 = x + 1;
      if (y < p.y0) p.y0 = y;
      if (y >= p.y1) p.y1 = y + 1;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = x + dx, b = y + dy;
          if (a < 0 || b < 0 || a >= w || b >= h) continue;
          const n = b * w + a;
          if (maske[n] && !gor[n]) { gor[n] = 1; yig.push(n); }
        }
    }
    if (p.n >= 6) parcalar.push(p);
  }
  // Koyuluk değişimi yalnızca çizgi çekirdeğinde ölçülür; kenar yumuşaması karışmasın.
  let t = 0, t2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const c = y * w + x;
      if (!maske[c] || !maske[c - 1] || !maske[c + 1] || !maske[c - w] || !maske[c + w]) continue;
      const v = parlaklik(r.data, ((y + q.y0) * r.width + x + q.x0) * 4);
      t += v; t2 += v * v; n++;
    }
  const dalga = n > 20 ? Math.sqrt(Math.max(0, t2 / n - (t / n) ** 2)) : 0;
  const kutu = parcalar.length
    ? { x0: Math.min(...parcalar.map((p) => p.x0)) + q.x0, y0: Math.min(...parcalar.map((p) => p.y0)) + q.y0, x1: Math.max(...parcalar.map((p) => p.x1)) + q.x0, y1: Math.max(...parcalar.map((p) => p.y1)) + q.y0 }
    : null;
  return { w, h, maske, sayi, renkli, parcalar, dalga, kutu };
}

/**
 * Yapıştırılmış resmin izi: kâğıttan farklı tonda, düz ve dikdörtgen bir zemin.
 * Dönen değer 0-1 arasında; 0,6 üstü güçlü iz sayılır.
 */
export function zeminIzi(r: Resim, k: Kutu): number {
  const q = kisit(k, r.width, r.height);
  const G = 6; // piksel kareler
  const W = Math.floor((q.x1 - q.x0) / G), H = Math.floor((q.y1 - q.y0) / G);
  if (W < 6 || H < 4) return 0;
  // Gölgeli fotoğraflarda zemin sayfa boyunca değişir; bu yüzden her sütun kendi üstündeki ve altındaki kâğıtla karşılaştırılır.
  const referans = Array.from({ length: W }, (_, gx) => {
    const orta = q.x0 + gx * G;
    const p: [number, number][] = [];
    for (const [a, b] of [[q.y0 - 44, q.y0 - 10], [q.y1 + 10, q.y1 + 44]])
      for (let y = Math.max(0, a); y < Math.min(r.height, b); y += 3)
        for (let x = Math.max(0, orta - 40); x < Math.min(r.width, orta + 46); x += 3) {
          const i = (y * r.width + x) * 4;
          p.push([parlaklik(r.data, i), i]);
        }
    p.sort((a, b) => b[0] - a[0]);
    const i = p[Math.floor(p.length * 0.25)]?.[1];
    return i === undefined ? null : [r.data[i], r.data[i + 1], r.data[i + 2]];
  });
  const f = new Uint8Array(W * H);
  for (let gy = 0; gy < H; gy++)
    for (let gx = 0; gx < W; gx++) {
      // Karedeki en açık renk zemini temsil eder, mürekkep karışmaz.
      let en = -1, c = [255, 255, 255];
      for (let y = 0; y < G; y += 2)
        for (let x = 0; x < G; x += 2) {
          const i = ((q.y0 + gy * G + y) * r.width + q.x0 + gx * G + x) * 4;
          const p = parlaklik(r.data, i);
          if (p > en) { en = p; c = [r.data[i], r.data[i + 1], r.data[i + 2]]; }
        }
      const ref = referans[gx];
      const fark = ref ? Math.max(...c.map((v, n) => Math.abs(v - ref[n]))) : 0;
      if (fark > 10 && en > 110) f[gy * W + gx] = 1;
    }
  let x0 = W, x1 = -1, y0 = H, y1 = -1, n = 0;
  // Tek tük kareler çerçeveyi büyütmesin: en az üç komşusu olanlar sayılır.
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (!f[y * W + x]) continue;
      let c = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) c += f[(y + b) * W + x + a];
      if (c < 6) continue;
      n++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  if (x1 - x0 < 5 || y1 - y0 < 3) return 0;
  const alan = (x1 - x0 + 1) * (y1 - y0 + 1);
  return alan < W * H * 0.08 ? 0 : n / alan;
}

export interface Temiz { resim: Resim; parcalar: Parca[]; kutu: Kutu | null }

/**
 * Hücreyi tablo çizgilerinden arındırır. Yazı çizgiye değse bile korunur: çizgi üzerindeki yalnızca ince (yazıyla kesişmeyen) pikseller silinir.
 * Taşan yazıyı kesmemek için hücrenin biraz üstü ve altı da alınır, komşu satırın yazısı atılır.
 */
export function hucreTemizle(r: Resim, k: Kutu, olcek: number, cizgiKalinligi = 2.4): Temiz {
  const tasma = 4 * olcek;
  const q = kisit({ x0: k.x0 - olcek, x1: k.x1 + olcek, y0: k.y0 - tasma, y1: k.y1 + tasma }, r.width, r.height);
  const w = q.x1 - q.x0, h = q.y1 - q.y0;
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) d.set(r.data.subarray(((y + q.y0) * r.width + q.x0) * 4, ((y + q.y0) * r.width + q.x1) * 4), y * w * 4);
  const resim: Resim = { data: d, width: w, height: h };
  const kg = kagit(r, k);
  // Boyama rengi: kâğıt tonundaki ilk pikselin rengi.
  let renk = [kg, kg, kg];
  for (let i = 0; i < d.length; i += 4) if (Math.abs(parlaklik(d, i) - kg) < 2) { renk = [d[i], d[i + 1], d[i + 2]]; break; }
  const boya = (x: number, y: number) => { const i = (y * w + x) * 4; d[i] = renk[0]; d[i + 1] = renk[1]; d[i + 2] = renk[2]; };
  const koyu = new Uint8Array(w * h);
  for (let i = 0; i < koyu.length; i++) koyu[i] = parlaklik(d, i * 4) < kg - 25 ? 1 : 0;

  const kenarlar = { yatay: [k.y0 - q.y0, k.y1 - q.y0], dusey: [k.x0 - q.x0, k.x1 - q.x0] };
  const kalin = Math.round(cizgiKalinligi * olcek);
  const sil = (yon: 'yatay' | 'dusey') => {
    const [A, B] = yon === 'yatay' ? [h, w] : [w, h];
    const at = (a: number, b: number) => (yon === 'yatay' ? a * w + b : b * w + a);
    const cizgi: number[] = [];
    for (let a = 0; a < A; a++) {
      // Yalnızca beklenen hücre kenarına yakın ve kesintisiz uzanan koyuluk çizgidir; sık yazının taban hizası da koyu görünür ama aralıklıdır.
      const uzak = Math.min(...kenarlar[yon].map((e) => Math.abs(a - e)));
      if (uzak > 3.5 * olcek) continue;
      let kosu = 0, enUzun = 0, ara = 0;
      for (let b = 0; b < B; b++) {
        if (koyu[at(a, b)] || (a > 0 && koyu[at(a - 1, b)]) || (a < A - 1 && koyu[at(a + 1, b)])) { kosu += ara + 1; ara = 0; if (kosu > enUzun) enUzun = kosu; }
        else if (++ara > 2) { kosu = 0; ara = 0; }
      }
      if (enUzun > B * (yon === 'yatay' ? 0.35 : 0.6)) cizgi.push(a);
    }
    if (!cizgi.length) return;
    const isaret = new Uint8Array(A);
    for (const a of cizgi) for (let i = -2; i <= 2; i++) if (a + i >= 0 && a + i < A) isaret[a + i] = 1;
    for (let b = 0; b < B; b++)
      for (let a = 0; a < A; a++) {
        if (!isaret[a] || !koyu[at(a, b)]) continue;
        let u = a, v = a;
        while (u > 0 && koyu[at(u - 1, b)]) u--;
        while (v < A - 1 && koyu[at(v + 1, b)]) v++;
        if (v - u + 1 <= kalin || u === 0 || v === A - 1) for (let c = u; c <= v; c++) if (isaret[c]) { if (yon === 'yatay') boya(b, c); else boya(c, b); }
        a = v;
      }
  };
  sil('yatay');
  sil('dusey');

  const m = murekkepBul({ data: d, width: w, height: h }, { x0: 0, y0: 0, x1: w, y1: h });
  const ust = k.y0 - q.y0, alt = k.y1 - q.y0;
  const kalan: Parca[] = [];
  for (const p of m.parcalar) {
    const cy = (p.y0 + p.y1) / 2, pw = p.x1 - p.x0, ph = p.y1 - p.y0;
    const kalinti = (p.x0 < 2 * olcek || p.x1 > w - 2 * olcek) && ((pw < 1.8 * olcek && ph > 5 * olcek) || (pw < 4 * olcek && ph > h * 0.5));
    const kirinti = p.n < olcek * olcek * 0.6 && (p.y0 < ust + olcek || p.y1 > alt - olcek);
    const serit = ph < 1.2 * olcek && pw > 4 * olcek && (Math.abs(cy - ust) < 2.5 * olcek || Math.abs(cy - alt) < 2.5 * olcek);
    if (cy > ust - 0.3 * olcek && cy < alt + 0.3 * olcek && !kalinti && !kirinti && !serit) { kalan.push(p); continue; }
    for (let y = Math.max(0, p.y0 - 1); y < Math.min(h, p.y1 + 1); y++) for (let x = Math.max(0, p.x0 - 1); x < Math.min(w, p.x1 + 1); x++) boya(x, y);
  }
  const kutu = kalan.length ? { x0: Math.min(...kalan.map((p) => p.x0)), y0: Math.min(...kalan.map((p) => p.y0)), x1: Math.max(...kalan.map((p) => p.x1)), y1: Math.max(...kalan.map((p) => p.y1)) } : null;
  return { resim, parcalar: kalan, kutu };
}

/** Yazıyı satırlara böler: mürekkepsiz ya da çok seyrek yatay aralıklardan keser. */
export function satirBol(parcalar: Parca[], enAz: number): Kutu[] {
  const l = parcalar.filter((p) => p.y1 - p.y0 > enAz * 0.35).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1);
  const s: (Kutu & { m: number; n: number; e: number })[] = [];
  for (const p of l) {
    const c = (p.y0 + p.y1) / 2;
    const e = s.at(-1);
    if (e && (c - e.m < enAz * 0.75 || c < e.y1 - (e.y1 - e.y0) * 0.3)) {
      e.m = (e.m * e.n + c) / (e.n + 1); e.n++; e.e += p.n;
      e.x0 = Math.min(e.x0, p.x0); e.x1 = Math.max(e.x1, p.x1); e.y0 = Math.min(e.y0, p.y0); e.y1 = Math.max(e.y1, p.y1);
    } else s.push({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1, m: c, n: 1, e: p.n });
  }
  const enCok = Math.max(...s.map((x) => x.e));
  return s.filter((x) => x.y1 - x.y0 > enAz * 0.6 && x.e > enCok * 0.12);
}
