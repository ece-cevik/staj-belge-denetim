import { useState } from 'react';
import type { Bilgi, Soru } from '../ortak/tipler';
import { api, tarihYaz, useIslem, useOrtam, useVeri } from './api';
import { Bos, Pencere, Yukleniyor } from './Parca';

type Duzen = { tur: 'soru'; s: Soru } | { tur: 'bilgi'; b: Bilgi | null };
export function Sorular() {
  const s = useVeri<Soru[]>('/sorular'), b = useVeri<Bilgi[]>('/bilgiler');
  const { bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [sekme, setSekme] = useState<'bekliyor' | 'gecmis' | 'bilgi'>('bekliyor');
  const [ac, setAc] = useState<Duzen | null>(null);
  if (!s.veri || !b.veri) return <Yukleniyor hata={s.hata || b.hata} />;
  const bekleyen = s.veri.filter((x) => x.durum === 'bekliyor'), gecmis = s.veri.filter((x) => x.durum !== 'bekliyor');
  const sil = (yol: string, m: string) => calistir(async () => { await api(yol, 'DELETE'); await Promise.all([s.yenile(), b.yenile()]); bildir(m); });
  const l = sekme === 'bekliyor' ? bekleyen : gecmis;
  return (
    <main className="sayfa">
      <div className="sayfa-ust"><div><h1>Sorular</h1><p className="alt">Asistanın bilemediği sorular burada birikir. Verdiğin yanıt öğrenciye gider, istersen asistan da öğrenir.</p></div>{sekme === 'bilgi' && <button className="dugme ana" onClick={() => setAc({ tur: 'bilgi', b: null })}>Yanıt ekle</button>}</div>
      <div className="arac-serit"><div className="suzgec" role="group" aria-label="Soru türü">{([['bekliyor', 'Yanıt bekleyen', bekleyen.length], ['gecmis', 'Asistanın yanıtları', gecmis.length], ['bilgi', 'Bilgi bankası', b.veri.length]] as const).map(([k, ad, n]) => <button key={k} aria-pressed={sekme === k} onClick={() => setSekme(k)}>{ad} <b>{n}</b></button>)}</div></div>
      {sekme === 'bilgi' ? <ul className="satirlar kart">{b.veri.map((x) => <li key={x.id}><span><strong>{x.soru}</strong><span>{x.yanit}</span><small>{x.kaynak}</small></span><div className="dugmeler"><button className="dugme" onClick={() => setAc({ tur: 'bilgi', b: x })}>Düzenle</button><button className="dugme" disabled={mesgul} onClick={() => sil(`/bilgiler/${x.id}`, 'Bilgi bankasından silindi.')}>Sil</button></div></li>)}</ul>
        : !l.length ? <Bos>{sekme === 'bekliyor' ? 'Yanıt bekleyen soru yok.' : 'Henüz soru sorulmadı.'}</Bos>
        : <ul className="satirlar kart">{l.map((x) => <li key={x.id}><span><strong>{x.metin}</strong>{x.yanit && <span>{x.yanit}</span>}<small>{x.kisi ?? 'Ziyaretçi'}, {tarihYaz(x.tarih)}{x.durum === 'konudisi' ? ', konu dışı' : x.kaynak && `, kaynak: ${x.kaynak}`}</small></span><div className="dugmeler"><button className={`dugme ${x.durum === 'bekliyor' ? 'ana' : ''}`} onClick={() => setAc({ tur: 'soru', s: x })}>{x.durum === 'bekliyor' ? 'Yanıtla' : 'Yanıtı düzelt'}</button><button className="dugme" disabled={mesgul} onClick={() => sil(`/sorular/${x.id}`, 'Soru silindi.')}>Sil</button></div></li>)}</ul>}
      {ac && <Yanitla d={ac} kapat={() => setAc(null)} bitti={async () => { await Promise.all([s.yenile(), b.yenile()]); setAc(null); }} />}
    </main>
  );
}

function Yanitla({ d, kapat, bitti }: { d: Duzen; kapat: () => void; bitti: () => Promise<void> }) {
  const { bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [soru, setSoru] = useState(d.tur === 'soru' ? d.s.metin : d.b?.soru ?? '');
  const [yanit, setYanit] = useState(d.tur === 'soru' ? d.s.yanit : d.b?.yanit ?? '');
  const [kaydet, setKaydet] = useState(true);
  const gonder = () => calistir(async () => {
    if (d.tur === 'soru') await api(`/sorular/${d.s.id}`, 'POST', { yanit, kaydet });
    else if (d.b) await api(`/bilgiler/${d.b.id}`, 'PUT', { soru, yanit });
    else await api('/bilgiler', 'POST', { soru, yanit });
    bildir(d.tur === 'soru' && d.s.kisi ? 'Yanıt öğrenciye gönderildi.' : 'Yanıt kaydedildi.');
    await bitti();
  });
  return (
    <Pencere baslik={d.tur === 'soru' ? 'Soruyu yanıtla' : 'Bilgi bankası'} kapat={kapat}>
      <form className="alanlar" onSubmit={(e) => { e.preventDefault(); void gonder(); }}>
        {d.tur === 'soru' ? <p><strong>{d.s.metin}</strong></p> : <label>Soru<input value={soru} onChange={(e) => setSoru(e.target.value)} required maxLength={500} /></label>}
        <label>Yanıt<textarea rows={6} value={yanit} onChange={(e) => setYanit(e.target.value)} required maxLength={2000} /></label>
        {d.tur === 'soru' && <label className="secenek"><input type="checkbox" checked={kaydet} onChange={(e) => setKaydet(e.target.checked)} /><span>Asistan bundan sonra benzer sorulara bu yanıtı versin. Soru, adı olmadan Sık sorulanlar sayfasında herkese görünür.</span></label>}
        <button className="dugme ana" disabled={mesgul}>Kaydet</button>
      </form>
    </Pencere>
  );
}
