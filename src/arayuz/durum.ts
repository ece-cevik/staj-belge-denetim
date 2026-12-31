import type { AlanId, Karar } from '../denetim/turler';
import { degerlendir, type GorunenSonuc, ozetle } from '../ortak/hesap';
import type { Okuma } from '../okuma/oku';

export { ozetle, type GorunenSonuc };

export interface BelgeKaydi {
  id: string;
  ad: string;
  dosya: File;
  asama: 'bekliyor' | 'okunuyor' | 'hazir' | 'hata';
  oran: number;
  adim: string;
  hata?: string;
  okuma?: Okuma;
  /** Sayfa görüntüsünün blob adresi. */
  gorsel?: string;
  yuklemeTarihi: string;
  duzeltmeler: Partial<Record<AlanId, string>>;
  /** Kullanıcının elle verdiği kararlar. */
  kararlar: Record<number, Karar>;
}

export const bugun = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Aynı kaşe ya da imza görseli başka belgede de varsa o belgelerin adlarını verir. */
function tekrar(b: BelgeKaydi, hepsi: BelgeKaydi[], alan: 'kase' | 'ogrenciImza'): string[] {
  const o = b.okuma?.ozetler[alan] ?? [];
  return hepsi.filter((x) => x.id !== b.id && x.okuma?.ozetler[alan].some((h) => o.includes(h))).map((x) => x.ad);
}

export function sonuclar(b: BelgeKaydi, hepsi: BelgeKaydi[], teslimGunu: number): GorunenSonuc[] {
  if (!b.okuma) return [];
  return degerlendir({ belge: b.okuma.belge, duzeltmeler: b.duzeltmeler as Record<string, string>, kararlar: b.kararlar }, teslimGunu, b.yuklemeTarihi, { kase: tekrar(b, hepsi, 'kase'), ogrenciImza: tekrar(b, hepsi, 'ogrenciImza') });
}

/** Excel'de doğrudan açılsın diye noktalı virgül ve BOM kullanılır; formül gibi başlayan metin etkisizleştirilir. */
export function csvYap(satirlar: string[][]): string {
  const h = (s: string) => {
    const t = s.replace(/\r?\n/g, ' ');
    return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
  };
  return `\ufeff${satirlar.map((r) => r.map(h).join(';')).join('\r\n')}`;
}
