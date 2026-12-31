import { type ReactNode, useEffect, useRef, useState } from 'react';
import { bugun as gercekBugun } from './durum';
import type { BasvuruDurumu, Basvuru, DefterDurumu } from '../ortak/tipler';
import { useOrtam } from './api';
import { Simge } from './Simge';

export const DURUM_ADI: Record<BasvuruDurumu, string> = { inceleniyor: 'İnceleniyor', duzeltme: 'Düzeltme istendi', onaylandi: 'Onaylandı', reddedildi: 'Reddedildi' };
export const DEFTER_ADI: Record<DefterDurumu, string> = { incelemede: 'İncelemede', duzeltme: 'Sayfa bekleniyor', kabul: 'Kabul edildi' };
const RENK: Record<string, string> = { inceleniyor: 'mavi', incelemede: 'mavi', duzeltme: 'sari', onaylandi: 'yesil', kabul: 'yesil', reddedildi: 'kirmizi' };
export const Etiket = ({ d, defter }: { d: BasvuruDurumu | DefterDurumu; defter?: boolean }) => <span className={`etiket ${RENK[d]}`}>{defter ? DEFTER_ADI[d as DefterDurumu] : DURUM_ADI[d as BasvuruDurumu]}</span>;

export function DenetimEtiketi({ b }: { b: Basvuru }) {
  const o = b.ozet;
  if (o.disi) return <span className="etiket kirmizi">Yanlış form</span>;
  const renk = o.yanlis || b.uyarilar.length ? 'kirmizi' : o.kontrol ? 'sari' : 'yesil';
  const parca = [o.yanlis && `${o.yanlis} yanlış`, o.kontrol && `${o.kontrol} kontrol`, b.uyarilar.length && 'uyuşmazlık'].filter(Boolean);
  return <span className={`etiket ${renk}`}>{parca.length ? parca.join(', ') : '25 maddede sorun yok'}</span>;
}

export function Pencere({ baslik, kapat, children, genis }: { baslik: string; kapat: () => void; children: ReactNode; genis?: boolean }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!d.current?.open) d.current?.showModal(); }, []);
  return (
    <dialog ref={d} onClose={kapat} className={genis ? 'genis' : ''} aria-label={baslik}>
      <div className="pencere-ust"><h2>{baslik}</h2><button className="simge" aria-label="Pencereyi kapat" onClick={() => d.current?.close()}><Simge ad="kapat" /></button></div>
      {children}
    </dialog>
  );
}

export function DosyaSec({ secildi, kabul = '.pdf,.jpg,.jpeg,.png,.webp', baslik, not, kucuk }: { secildi: (f: File) => void; kabul?: string; baslik: string; not?: string; kucuk?: boolean }) {
  const g = useRef<HTMLInputElement>(null);
  const [ustunde, setUstunde] = useState(false);
  const { bildir } = useOrtam();
  const al = (f?: File) => {
    if (!f) return;
    if (!new RegExp(`(${kabul.replaceAll('.', '\\.').replaceAll(',', '|')})$`, 'i').test(f.name)) return bildir(`Bu dosya türü olmaz. Beklenen: ${kabul.replaceAll('.', '').toUpperCase().replaceAll(',', ', ')}`, 'kotu');
    if (f.size > 30 * 1024 * 1024) return bildir('Dosya 30 MB sınırını aşıyor.', 'kotu');
    secildi(f);
  };
  return (
    <>
      <input ref={g} type="file" hidden accept={kabul} onChange={(e) => { al(e.target.files?.[0]); e.target.value = ''; }} />
      {kucuk ? <button className="dugme" onClick={() => g.current?.click()}>{baslik}</button> : (
        <button className={`birak ${ustunde ? 'uzerinde' : ''}`} onClick={() => g.current?.click()} onDragOver={(e) => { e.preventDefault(); setUstunde(true); }} onDragLeave={() => setUstunde(false)} onDrop={(e) => { e.preventDefault(); setUstunde(false); al(e.dataTransfer.files[0]); }}>
          <Simge ad="yukle" boy={28} /><span className="birak-baslik">{baslik}</span>{not && <span>{not}</span>}
        </button>
      )}
    </>
  );
}

/** Deneme sürümünde gerçek evrak yüklenmesini engelleyen zorunlu beyan. */
export function SahteBeyani({ deger, degistir }: { deger: boolean; degistir: (v: boolean) => void }) {
  if (!useOrtam().durum.demo) return null;
  return <label className="beyan"><input type="checkbox" checked={deger} onChange={(e) => degistir(e.target.checked)} /><span>Bu belge uydurma, içinde gerçek kişi ya da firma bilgisi yok.</span></label>;
}

export const Yukleniyor = ({ hata }: { hata?: string }) => <p className="yukleniyor" role="status">{hata || 'Yükleniyor…'}</p>;
export const Bos = ({ children }: { children: ReactNode }) => <div className="bos-durum">{children}</div>;
export const sistemBugun = (b?: string) => b ?? gercekBugun();

export async function ornekDosya(ad: string): Promise<File> {
  const r = await fetch(`${import.meta.env.BASE_URL}ornekler/${ad}`);
  if (!r.ok) throw new Error('Örnek belge alınamadı.');
  return new File([await r.blob()], ad, { type: 'application/pdf' });
}
