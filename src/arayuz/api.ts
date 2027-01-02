import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isodan, yaz } from '../denetim/tarih';
import type { Durum } from '../ortak/tipler';

export class ApiHatasi extends Error { constructor(m: string, readonly kod: number) { super(m); } }

export async function api<T = unknown>(yol: string, yontem = 'GET', govde?: unknown): Promise<T> {
  const ham = govde instanceof Blob;
  let r: Response;
  try {
    r = await fetch(`./api${yol}`, { method: yontem, headers: { 'x-staj': '1', ...(govde ? { 'Content-Type': ham ? 'application/octet-stream' : 'application/json' } : {}) }, body: ham ? govde : govde ? JSON.stringify(govde) : undefined });
  } catch {
    throw new ApiHatasi('Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.', 0);
  }
  const v = await r.json().catch(() => null);
  if (!r.ok || v === null) {
    if (r.status === 401 && yol !== '/giris') dispatchEvent(new Event('oturum-bitti'));
    throw new ApiHatasi(v?.hata ?? 'Beklenmeyen bir yanıt geldi.', r.status);
  }
  return v as T;
}
const PARCA = 4 * 1024 * 1024;
/** Dosyayı 4 MB'lık parçalarla yükler; dönen değer kayıt isteğine konur. */
export async function dosyaYukle(f: File): Promise<{ yukleme: string; ad: string }> {
  let yukleme = '';
  for (let i = 0; i * PARCA < f.size; i++) yukleme = (await api<{ id: string }>(`/parca?sira=${i}${i ? `&id=${yukleme}` : ''}`, 'POST', f.slice(i * PARCA, (i + 1) * PARCA))).id;
  return { yukleme, ad: f.name };
}

interface Ortam { durum: Durum; yenile: () => Promise<void>; bildir: (m: string, tur?: 'iyi' | 'kotu') => void; surum: number }
export const OrtamBaglami = createContext<Ortam>(null as unknown as Ortam);
export const useOrtam = () => useContext(OrtamBaglami);

/** Veriyi yükler; yenile() ile tazeler. */
export function useVeri<T>(yol: string): { veri: T | null; hata: string; yenile: () => Promise<void>; yaz: (f: (v: T) => T) => void } {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState('');
  const { surum } = useOrtam();
  const canli = useRef(true);
  const yenile = useCallback(async () => {
    try {
      const v = await api<T>(yol);
      if (canli.current) { setVeri(v); setHata(''); }
    } catch (e) {
      if (canli.current) setHata((e as Error).message);
    }
  }, [yol]);
  useEffect(() => { canli.current = true; void yenile(); return () => { canli.current = false; }; }, [yenile, surum]);
  return { veri, hata, yenile, yaz: (f) => setVeri((v) => (v === null ? v : f(v))) };
}

/** Düğme işlemlerini sarar: çalışırken kilitler, hatayı bildirir. */
export function useIslem() {
  const { bildir } = useOrtam();
  const [mesgul, setMesgul] = useState(false);
  const calistir = async (f: () => Promise<void>) => {
    if (mesgul) return;
    setMesgul(true);
    try { await f(); } catch (e) { bildir((e as Error).message, 'kotu'); } finally { setMesgul(false); }
  };
  return { mesgul, calistir };
}

export function useYol(): string[] {
  const al = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
  const [y, setY] = useState(al);
  useEffect(() => { const f = () => { setY(al()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return y;
}
export const git = (y: string) => { location.hash = `#/${y}`; };
export const tarihYaz = (s: string | null | undefined) => { const g = s ? isodan(s.slice(0, 10)) : null; return g === null ? 'Belirsiz' : yaz(g); };
export const stajAdi = (s: 1 | 2) => (s === 1 ? 'Staj I' : 'Staj II');
export const dosyaYolu = (id: number, ek = '') => `./api/dosya/${id}${ek}`;
