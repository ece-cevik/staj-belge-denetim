import { denetle } from '../denetim/kurallar';
import type { AlanId, Belge, Karar, Sonuc } from '../denetim/turler';
import type { Okuma } from '../okuma/oku';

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

export interface GorunenSonuc extends Sonuc { elle: boolean }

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
  const alanlar: Belge['alanlar'] = { ...b.okuma.belge.alanlar };
  for (const [id, deger] of Object.entries(b.duzeltmeler)) alanlar[id as AlanId] = { deger, guven: 1, kaynak: 'elle' };
  const belge: Belge = { ...b.okuma.belge, alanlar };
  for (const [ad, alan] of [['kase', 'kase'], ['yetkiliImza', 'kase'], ['ogrenciImza', 'ogrenciImza']] as const) {
    const t = tekrar(b, hepsi, alan);
    if (t.length) belge[ad] = { ...belge[ad], aciklama: `${belge[ad].aciklama} Aynı görüntü şu belgede de var: ${t.join(', ')}.` };
  }
  return denetle(belge, { teslimGunu, yuklemeTarihi: b.yuklemeTarihi }).map((s) => {
    const k = b.kararlar[s.no];
    return k ? { ...s, karar: k, emin: true, elle: true } : { ...s, elle: false };
  });
}

export interface Ozet { dogru: number; yanlis: number; kontrol: number; disi: boolean }
export const ozetle = (s: Sonuc[]): Ozet => ({
  dogru: s.filter((x) => x.emin && x.karar === 'dogru').length,
  yanlis: s.filter((x) => x.emin && x.karar === 'yanlis').length,
  kontrol: s.filter((x) => !x.emin).length,
  disi: s.some((x) => x.karar === 'kapsamdisi'),
});

/** Excel'de doğrudan açılsın diye noktalı virgül ve BOM kullanılır; formül gibi başlayan metin etkisizleştirilir. */
export function csvYap(satirlar: string[][]): string {
  const h = (s: string) => {
    const t = s.replace(/\r?\n/g, ' ');
    return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
  };
  return `\ufeff${satirlar.map((r) => r.map(h).join(';')).join('\r\n')}`;
}
