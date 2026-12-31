import { denetle } from '../denetim/kurallar';
import type { AlanId, Belge, Karar, Sonuc } from '../denetim/turler';
import type { Denetim, DenetimOzeti } from './tipler';

export interface GorunenSonuc extends Sonuc { elle: boolean }

/** Okunan belgeye elle düzeltmeleri ve kararları uygulayıp 25 maddeyi değerlendirir. Tarayıcı ve sunucu aynı işlevi kullanır. */
export function degerlendir(d: Pick<Denetim, 'belge' | 'duzeltmeler' | 'kararlar'>, teslimGunu: number, yuklemeTarihi: string, tekrar: { kase?: string[]; ogrenciImza?: string[] } = {}): GorunenSonuc[] {
  const alanlar: Belge['alanlar'] = { ...d.belge.alanlar };
  for (const [id, deger] of Object.entries(d.duzeltmeler)) alanlar[id as AlanId] = { deger, guven: 1, kaynak: 'elle' };
  const belge: Belge = { ...d.belge, alanlar };
  for (const [ad, alan] of [['kase', 'kase'], ['yetkiliImza', 'kase'], ['ogrenciImza', 'ogrenciImza']] as const) {
    const t = tekrar[alan];
    if (t?.length) belge[ad] = { ...belge[ad], aciklama: `${belge[ad].aciklama} Aynı görüntü şu belgede de var: ${t.join(', ')}.` };
  }
  return denetle(belge, { teslimGunu, yuklemeTarihi }).map((s) => {
    const k: Karar | undefined = d.kararlar[s.no];
    return k ? { ...s, karar: k, emin: true, elle: true } : { ...s, elle: false };
  });
}

export const ozetle = (s: Sonuc[]): DenetimOzeti => ({
  dogru: s.filter((x) => x.emin && x.karar === 'dogru').length,
  yanlis: s.filter((x) => x.emin && x.karar === 'yanlis').length,
  kontrol: s.filter((x) => !x.emin).length,
  disi: s.some((x) => x.karar === 'kapsamdisi'),
});

export const alanDegeri = (d: Pick<Denetim, 'belge' | 'duzeltmeler'>, id: AlanId) => d.duzeltmeler[id] ?? d.belge.alanlar[id]?.deger ?? '';
