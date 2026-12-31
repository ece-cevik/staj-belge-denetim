import type { ReactNode } from 'react';
import { type Basvuru } from '../ortak/tipler';
import { useVeri } from './api';
import { Basvurular } from './Basvurular';
import { Defterler } from './Defterler';
import { Obs } from './Obs';
import { Yukleniyor } from './Parca';
import { Sicil } from './Sicil';
import { SistemAyarlari } from './SistemAyarlari';
import { Sorular } from './Sorular';

export default function Yonetim({ sayfa, yol }: { sayfa: string; yol: string[] }) {
  if (sayfa === 'obs') return <Obs />;
  if (sayfa === 'sorular') return <Sorular />;
  if (sayfa === 'ayarlar') return <SistemAyarlari />;
  return <Kayitlar sayfa={sayfa} yol={yol} />;
}

export interface KayitProps { liste: Basvuru[]; guncelle: (b: Basvuru) => void; yenile: () => Promise<void> }
function Kayitlar({ sayfa, yol }: { sayfa: string; yol: string[] }): ReactNode {
  const v = useVeri<Basvuru[]>('/basvurular');
  if (!v.veri) return <Yukleniyor hata={v.hata} />;
  const p: KayitProps = { liste: v.veri, guncelle: (b) => v.yaz((l) => l.map((x) => (x.id === b.id ? b : x))), yenile: v.yenile };
  if (sayfa === 'defterler') return <Defterler {...p} secili={Number(yol[1]) || null} />;
  if (sayfa === 'sicil') return <Sicil {...p} />;
  return <Basvurular {...p} secili={yol[0] === 'basvuru' ? Number(yol[1]) : null} />;
}
