import { useEffect, useRef, useState } from 'react';
import { api, useOrtam } from './api';
import { Simge } from './Simge';

interface Ileti { kim: 'ben' | 'bot'; metin: string; kaynak?: string }
const ONERILER = ['3 Ağustos\'ta başlarsam staj ne zaman biter?', 'Defter kaç sayfa olmalı?', 'Sicil fişini nasıl teslim ederim?'];

export function Bot() {
  const [acik, setAcik] = useState(false);
  const [l, setL] = useState<Ileti[]>([{ kim: 'bot', metin: 'Merhaba! Staj yönergesi, sık sorulanlar ve akademik takvime göre yanıt veririm. Ne öğrenmek istersin?' }]);
  const [soru, setSoru] = useState('');
  const [bekliyor, setBekliyor] = useState(false);
  const { durum } = useOrtam();
  const son = useRef<HTMLDivElement>(null);
  const girdi = useRef<HTMLInputElement>(null);
  useEffect(() => { son.current?.scrollTo({ top: son.current.scrollHeight }); }, [l, acik]);
  useEffect(() => { if (acik) girdi.current?.focus(); }, [acik]);

  const sor = async (m: string) => {
    m = m.trim();
    if (!m || bekliyor) return;
    setSoru('');
    setL((x) => [...x, { kim: 'ben', metin: m }]);
    setBekliyor(true);
    try {
      const y = await api<{ metin: string; kaynak: string }>('/sor', 'POST', { metin: m });
      setL((x) => [...x, { kim: 'bot', metin: y.metin, kaynak: y.kaynak === 'Bot' ? '' : y.kaynak }]);
    } catch (e) {
      setL((x) => [...x, { kim: 'bot', metin: (e as Error).message }]);
    } finally {
      setBekliyor(false);
    }
  };

  return (
    <div className="bot" onKeyDown={(e) => e.key === 'Escape' && setAcik(false)}>
      {acik && (
        <section className="bot-pencere" aria-label="Staj asistanı">
          <header><div><h2>Staj asistanı</h2><p>Yalnızca staj sorularını yanıtlar</p></div><button className="simge" onClick={() => setAcik(false)} aria-label="Asistanı kapat"><Simge ad="kapat" /></button></header>
          <div className="bot-akis" ref={son} aria-live="polite">
            {l.map((x, i) => <div key={i} className={`ileti ${x.kim === 'ben' ? 'ben' : ''}`}><p>{x.metin}</p>{x.kaynak && <small>Kaynak: {x.kaynak}</small>}</div>)}
            {l.length === 1 && <div className="oneriler">{ONERILER.map((o) => <button key={o} onClick={() => sor(o)}>{o}</button>)}</div>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void sor(soru); }}>
            <input ref={girdi} value={soru} onChange={(e) => setSoru(e.target.value)} maxLength={500} placeholder="Sorunu yaz" aria-label="Sorun" />
            <button className="simge gonder" disabled={!soru.trim() || bekliyor} aria-label="Gönder"><Simge ad="gonder" /></button>
          </form>
          {durum.demo && <p className="bot-not">Kişisel bilgi yazma, sorular komisyon panelinde görünür.</p>}
        </section>
      )}
      <button className="bot-dugme" onClick={() => setAcik(!acik)} aria-expanded={acik}><Simge ad={acik ? 'kapat' : 'sohbet'} /> <span>{acik ? 'Kapat' : 'Soru sor'}</span></button>
    </div>
  );
}
