import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BILGILER } from '../ortak/bilgiler';
import { yanitla, type Yanit } from '../ortak/bot';
import { api } from './api';
import { Simge } from './Simge';

interface Ileti { kim: 'ben' | 'bot'; metin: string; kaynak?: string; oneriler?: string[] }
export interface SohbetProps { demo: boolean; sunucu: boolean; kisi: number; bugun: string; teslimGunu: number }

const ILK: Ileti[] = [{ kim: 'bot', metin: 'Merhaba! Staj yönergesi, el kitabı, sık sorulanlar ve akademik takvime göre yanıt veririm. Ne öğrenmek istersin?', oneriler: ['3 Ağustos\'ta başlarsam staj ne zaman biter?', 'Defter kaç sayfa olmalı?', 'Sicil fişini nasıl teslim ederim?'] }];
// Sohbet hem kendi sayfasında hem sağ alttaki pencerede aynı kalsın diye bileşenin dışında tutulur.
let iletiler = ILK, sahibi = -1, siradaki = '';
const dinleyen = new Set<() => void>();
const yaz = (l: Ileti[]) => { iletiler = l; for (const f of dinleyen) f(); };
const abone = (f: () => void) => { dinleyen.add(f); return () => { dinleyen.delete(f); }; };
/** Ana sayfadaki kutudan gelen soru, sohbet açılınca sorulur. */
export const sohbeteSor = (m: string) => { siradaki = m; };

export function Sohbet({ demo, sunucu, kisi, bugun, teslimGunu }: SohbetProps) {
  const l = useSyncExternalStore(abone, () => iletiler);
  const [soru, setSoru] = useState('');
  const [bekliyor, setBekliyor] = useState(false);
  const son = useRef<HTMLDivElement>(null);
  const girdi = useRef<HTMLInputElement>(null);
  useEffect(() => { son.current?.scrollTo({ top: son.current.scrollHeight }); }, [l, bekliyor]);

  const sor = async (m: string) => {
    m = m.trim();
    if (!m || bekliyor) return;
    const onceki = iletiler.findLast((x) => x.kim === 'ben')?.metin ?? '';
    setSoru('');
    yaz([...iletiler, { kim: 'ben', metin: m }]);
    setBekliyor(true);
    const sohbet = sahibi;
    let y: Ileti;
    try {
      // Sunucu bağlı değilken aynı asistan tarayıcıda çalışır.
      const r = sunucu ? await api<Yanit>('/sor', 'POST', { metin: m, onceki }) : yanitla(m, BILGILER.map(([soru, yanit, kaynak], id) => ({ id, soru, yanit, kaynak })), bugun, teslimGunu, onceki);
      y = { kim: 'bot', metin: !sunucu && r.durum === 'bekliyor' ? `${r.metin} Staj komisyonuna danışabilirsin.` : r.metin, kaynak: r.kaynak === 'Bot' ? '' : r.kaynak, oneriler: r.oneriler };
    } catch (e) {
      y = { kim: 'bot', metin: (e as Error).message };
    }
    setBekliyor(false);
    if (sohbet === sahibi) yaz([...iletiler, y]);
    girdi.current?.focus();
  };
  useEffect(() => {
    // Ortak bilgisayarda bir öğrencinin soruları sonrakine görünmez.
    if (sahibi !== kisi) { sahibi = kisi; if (iletiler !== ILK) yaz(ILK); }
    girdi.current?.focus({ preventScroll: true });
    if (siradaki) { const m = siradaki; siradaki = ''; void sor(m); }
  }, [kisi]);

  return (
    <div className="sohbet">
      <div className="bot-akis" ref={son} aria-live="polite">
        {l.map((x, i) => (
          <div key={i} className={`ileti ${x.kim === 'ben' ? 'ben' : ''}`}><p>{x.metin}</p>{x.kaynak && <small>Kaynak: {x.kaynak}</small>}</div>
        ))}
        {bekliyor ? <p className="yaziyor">Yanıtlıyorum…</p> : !!l.at(-1)?.oneriler?.length && <div className="oneriler">{l.length > 1 && <small>Bunları da sorabilirsin</small>}{l.at(-1)!.oneriler!.map((o) => <button key={o} onClick={() => sor(o)}>{o}</button>)}</div>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void sor(soru); }}>
        <input ref={girdi} value={soru} onChange={(e) => setSoru(e.target.value)} maxLength={500} placeholder="Sorunu yaz" aria-label="Sorun" />
        <button className="simge gonder" disabled={!soru.trim() || bekliyor} aria-label="Gönder"><Simge ad="gonder" /></button>
      </form>
      {demo && <p className="bot-not">Kişisel bilgi yazma, sorular komisyon panelinde görünür.</p>}
    </div>
  );
}

export function Bot(p: SohbetProps) {
  const [acik, setAcik] = useState(false);
  return (
    <div className="bot" onKeyDown={(e) => e.key === 'Escape' && setAcik(false)}>
      {acik && (
        <section className="bot-pencere" aria-label="Staj asistanı">
          <header><div><h2>Staj asistanı</h2><p>Yalnızca staj sorularını yanıtlar</p></div><button className="simge" onClick={() => setAcik(false)} aria-label="Asistanı kapat"><Simge ad="kapat" /></button></header>
          <Sohbet {...p} />
        </section>
      )}
      <button className="bot-dugme" onClick={() => setAcik(!acik)} aria-expanded={acik}><Simge ad={acik ? 'kapat' : 'sohbet'} /> <span>{acik ? 'Kapat' : 'Soru sor'}</span></button>
    </div>
  );
}
