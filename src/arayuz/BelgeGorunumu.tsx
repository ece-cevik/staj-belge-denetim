import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { GUVEN_ESIGI, type Kural, KURALLAR } from '../denetim/kurallar';
import type { AlanId, Karar } from '../denetim/turler';
import type { Kutu } from '../okuma/geometri';
import { type BelgeKaydi, type GorunenSonuc, ozetle } from './durum';
import { ALAN_ADI, TUR_ADI } from './etiketler';

type Suzgec = 'hepsi' | 'yanlis' | 'kontrol';
const KARAR_ADI: Record<Karar, string> = { dogru: 'Doğru', yanlis: 'Yanlış', kapsamdisi: 'Kapsam dışı' };

function kutulari(k: Kural, b: BelgeKaydi): Kutu[] {
  const q = b.okuma?.kutular ?? {};
  if (k.no === 19 || k.no === 20) return q.kase ? [q.kase] : [];
  if (k.no === 22) return q.ogrenciImza ? [q.ogrenciImza] : [];
  return k.alanlar.map((id) => q[id]).filter((x): x is Kutu => !!x);
}

export function BelgeGorunumu({ b, sonuc, degistir, sabitTarih, kararYok, ek }: { b: BelgeKaydi; sonuc: GorunenSonuc[]; degistir: (d: Partial<BelgeKaydi>) => void; /** Yükleme tarihini sistem belirler. */ sabitTarih?: boolean; /** Kendi kararını verme düğmeleri gizlenir. */ kararYok?: boolean; ek?: ReactNode }) {
  const [suzgec, setSuzgec] = useState<Suzgec>('hepsi');
  const [acik, setAcik] = useState<number | null>(null);
  const [boyut, setBoyut] = useState<[number, number]>([1, 1]);
  const kagit = useRef<HTMLDivElement>(null);
  const o = useMemo(() => ozetle(sonuc), [sonuc]);

  const acikKural = KURALLAR.find((k) => k.no === acik);
  const vurgu = acikKural ? kutulari(acikKural, b) : [];
  useEffect(() => {
    const c = kagit.current;
    if (!c || !vurgu.length || c.scrollHeight <= c.clientHeight) return;
    c.scrollTo({ top: (vurgu[0].y0 / boyut[1]) * c.scrollHeight - c.clientHeight / 3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acik]);

  if (b.asama === 'hata') return <section className="bos"><h2>{b.ad} okunamadı</h2><p>{b.hata}</p></section>;
  if (b.asama !== 'hazir' || !b.okuma)
    return (
      <section className="bos" aria-live="polite">
        <h2>{b.adim || 'Hazırlanıyor'}</h2>
        <progress max={1} value={b.oran} />
        <p>Taranmış belgelerde okuma yarım dakikayı bulabilir.</p>
      </section>
    );

  const goster = sonuc.filter((s) => (suzgec === 'hepsi' ? true : suzgec === 'yanlis' ? s.emin && s.karar !== 'dogru' : !s.emin));
  const gruplar = [...new Set(KURALLAR.map((k) => k.grup))];
  const hukum = o.disi ? 'KAPSAM DIŞI' : o.yanlis ? 'DÜZELTİLMELİ' : o.kontrol ? 'KONTROL ET' : 'UYGUN';

  return (
    <>
      <section className="kagit" ref={kagit} aria-label="Belge görüntüsü" tabIndex={0}>
        <div className="kagit-ic">
          {b.gorsel && <img src={b.gorsel} alt={`${b.ad} belgesinin ilk sayfası`} onLoad={(e) => setBoyut([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />}
          {sonuc.flatMap((s) => {
            if (s.karar === 'dogru' && s.emin && s.no !== acik) return [];
            const k = KURALLAR.find((x) => x.no === s.no)!;
            return kutulari(k, b).map((q, i) => (
              <button
                key={`${s.no}-${i}`} tabIndex={-1} title={`${s.no}. ${k.ad}`}
                className={`kutu k-${!s.emin ? 'kontrol' : s.karar} ${s.no === acik ? 'acik' : ''}`}
                style={{ left: `${(q.x0 / boyut[0]) * 100}%`, top: `${(q.y0 / boyut[1]) * 100}%`, width: `${((q.x1 - q.x0) / boyut[0]) * 100}%`, height: `${((q.y1 - q.y0) / boyut[1]) * 100}%` }}
                onClick={() => { setSuzgec('hepsi'); setAcik(s.no); requestAnimationFrame(() => document.getElementById(`madde-${s.no}`)?.scrollIntoView({ block: 'center' })); }}
              />
            ));
          })}
        </div>
      </section>

      <section className="sonuc" aria-label="Denetim sonucu">
        <div className="hukum">
          <div>
            <h1>{b.ad}</h1>
            <p className="sayilar">{o.disi ? 'Bu form denetlenmedi.' : <>{o.dogru} doğru, {o.yanlis} yanlış{o.kontrol > 0 && <>, {o.kontrol} maddeye senin bakman gerekiyor</>}</>}</p>
          </div>
          <span className={`damga d-${o.disi || o.yanlis ? 'yanlis' : o.kontrol ? 'kontrol' : 'dogru'}`}>{hukum}</span>
        </div>
        {ek}
        {b.okuma.uyarilar.map((u) => <p key={u} className="uyari" role="status">{u}</p>)}
        <div className="arac">
          {!sabitTarih && <label>Yükleme tarihi <input type="date" value={b.yuklemeTarihi} onChange={(e) => e.target.value && degistir({ yuklemeTarihi: e.target.value })} /></label>}
          <div className="suzgec" role="group" aria-label="Maddeleri süz">
            {([['hepsi', 'Hepsi'], ['yanlis', 'Yanlış'], ['kontrol', 'Kontrol et']] as const).map(([d, ad]) => (
              <button key={d} aria-pressed={suzgec === d} onClick={() => setSuzgec(d)}>{ad}</button>
            ))}
          </div>
          <button className="dugme" onClick={() => window.print()}>Yazdır</button>
        </div>
        {goster.length === 0 && <p className="bos-liste">{suzgec === 'yanlis' ? 'Yanlış madde yok.' : 'Kontrol edilecek madde yok.'}</p>}
        {gruplar.map((g) => {
          const l = goster.filter((s) => KURALLAR.find((k) => k.no === s.no)!.grup === g);
          if (!l.length) return null;
          return (
            <div key={g} className="grup">
              <h2>{g}</h2>
              {l.map((s) => <Madde key={s.no} s={s} k={KURALLAR.find((k) => k.no === s.no)!} b={b} acik={acik === s.no} ac={() => setAcik(acik === s.no ? null : s.no)} degistir={degistir} kararYok={kararYok} />)}
            </div>
          );
        })}
      </section>
    </>
  );
}

function Madde({ s, k, b, acik, ac, degistir, kararYok }: { kararYok?: boolean; s: GorunenSonuc; k: Kural; b: BelgeKaydi; acik: boolean; ac: () => void; degistir: (d: Partial<BelgeKaydi>) => void }) {
  const alanlar = b.okuma!.belge.alanlar;
  const kararVer = (v: Karar) => {
    const y = { ...b.kararlar };
    if (y[s.no] === v) delete y[s.no];
    else y[s.no] = v;
    degistir({ kararlar: y });
  };
  const duzelt = (id: AlanId, v: string) => {
    const y = { ...b.duzeltmeler, [id]: v };
    if (v === (alanlar[id]?.deger ?? '') && (alanlar[id]?.guven ?? 0) >= GUVEN_ESIGI) delete y[id];
    degistir({ duzeltmeler: y });
  };
  return (
    <article data-karar={s.karar} data-emin={s.emin} id={`madde-${s.no}`} className={`madde ${acik ? 'acik' : ''}`}>
      <button className="madde-ust" onClick={ac} aria-expanded={acik}>
        <span className="no">{s.no}</span>
        <span className="metin">
          <span className="ad">{k.ad}</span>
          <span className="gerekce">{s.gerekce}</span>
        </span>
        <span className="isaretler">
          {s.emin ? <span className={`karar k-${s.karar}`}>{KARAR_ADI[s.karar]}</span> : <span className="karar k-kontrol">Kontrol et</span>}
          {s.elle && <span className="elle">Senin kararın</span>}
        </span>
      </button>
      {acik && (
        <div className="madde-ic">
          <p className="soru">{k.soru} <span>{TUR_ADI[k.tur]}</span></p>
          {s.oneri && s.karar !== 'dogru' && <p className="oneri">{s.oneri}</p>}
          {!s.emin && <p className="dikkat">{k.alanlar.some((id) => (alanlar[id]?.guven ?? 1) < GUVEN_ESIGI && !(id in b.duzeltmeler)) ? 'Yazı net okunamadı. Belgeyle karşılaştır, yanlışsa aşağıda düzelt.' : 'Bu karar kesin değil. Belgeye bakıp doğrula.'} Tahminim: {KARAR_ADI[s.karar].toLocaleLowerCase('tr')}.</p>}
          {k.alanlar.map((id) => (
            <label key={id} className="okunan">
              <span>{ALAN_ADI[id]}</span>
              <input value={b.duzeltmeler[id] ?? alanlar[id]?.deger ?? ''} placeholder="Boş" onChange={(e) => duzelt(id, e.target.value)} />
            </label>
          ))}
          {!kararYok && <div className="elle-karar" role="group" aria-label="Kendi kararın">
            <span>Kararı değiştir</span>
            <button aria-pressed={b.kararlar[s.no] === 'dogru'} onClick={() => kararVer('dogru')}>Doğru</button>
            <button aria-pressed={b.kararlar[s.no] === 'yanlis'} onClick={() => kararVer('yanlis')}>Yanlış</button>
          </div>}
        </div>
      )}
    </article>
  );
}
