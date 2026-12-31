import { useState } from 'react';
import { alanDegeri } from '../ortak/hesap';
import type { Basvuru } from '../ortak/tipler';
import { api, dosyaYolu, stajAdi, tarihYaz, useIslem, useOrtam } from './api';
import { ayarOku } from './okut';
import { Bos, Etiket } from './Parca';
import type { KayitProps } from './Yonetim';

export function Defterler({ liste, guncelle, secili }: KayitProps & { secili: number | null }) {
  const l = liste.filter((b) => b.defter).sort((a, b) => Number(a.defter!.durum === 'kabul') - Number(b.defter!.durum === 'kabul') || b.defter!.yuklendi.localeCompare(a.defter!.yuklendi));
  const b = l.find((x) => x.id === secili);
  if (b) return <DefterDetay key={b.id} b={b} guncelle={guncelle} />;
  return (
    <main className="sayfa">
      <h1>Staj defterleri</h1>
      <p className="alt">Her defterin özeti ve sorunlu sayfaları hazır gelir. Hatalı sayfayı seçip yalnızca onu yeniden isteyebilirsin.</p>
      {!l.length ? <Bos>Henüz defter yüklenmedi.</Bos> : (
        <div className="tablo"><table className="kayitlar">
          <thead><tr><th>Öğrenci</th><th>Staj</th><th>Sayfa</th><th>Sorunlu sayfa</th><th>Yüklendi</th><th>Durum</th><th><span className="gizli">İşlem</span></th></tr></thead>
          <tbody>{l.map((x) => { const n = x.defter!.sayfalar.filter((s) => s.sorunlar.length).length; return (
            <tr key={x.id}><td><strong>{x.ogrenci.ad}</strong><small>{x.ogrenci.no}</small></td><td>{stajAdi(x.staj)}<small>{x.firma}</small></td><td>{x.defter!.sayfalar.length}</td><td>{n ? <span className="etiket sari">{n} sayfa</span> : <span className="etiket yesil">Yok</span>}</td><td>{tarihYaz(x.defter!.yuklendi)}</td><td><Etiket defter d={x.defter!.durum} /></td><td><a className="dugme" href={`#/defterler/${x.id}`} aria-label={`${x.ogrenci.ad} defterini aç`}>Aç</a></td></tr>
          ); })}</tbody>
        </table></div>
      )}
    </main>
  );
}

function DefterDetay({ b, guncelle }: { b: Basvuru; guncelle: (b: Basvuru) => void }) {
  const { bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const d = b.defter!;
  const [secim, setSecim] = useState<Map<number, string>>(new Map());
  const [suz, setSuz] = useState(false);
  const [adim, setAdim] = useState('');
  const [model, setModel] = useState('');
  const m = ayarOku().model;
  const acik = d.durum !== 'kabul';
  const istek = new Map(d.istekler.map((i) => [i.sayfa, i]));
  const sec = (no: number, not: string) => setSecim((s) => { const y = new Map(s); if (!y.delete(no)) y.set(no, not || 'Sayfayı yeniden tarayıp yükle.'); return y; });

  const oku = async () => {
    const { defterOku } = await import('../okuma/defter');
    const r = await fetch(dosyaYolu(d.dosya));
    if (!r.ok) throw new Error('Defter indirilemedi.');
    return defterOku(await r.blob(), { baslama: b.baslama, bitis: b.bitis, cumartesi: /^e/i.test(alanDegeri(b.denetim, 'cumartesi')) }, (_, a) => setAdim(a));
  };
  const yeniden = () => calistir(async () => {
    try {
      const { sayfalar, ozet } = await oku();
      guncelle(await api<Basvuru>(`/basvurular/${b.id}/defter/analiz`, 'PUT', { sayfalar, ozet }));
      bildir('Defter yeniden okundu.');
    } finally { setAdim(''); }
  });
  const modelle = () => calistir(async () => {
    try {
      const { ham } = await oku();
      setAdim('Yerel model özetliyor, birkaç dakika sürebilir');
      const { defterOzetle } = await import('../okuma/model');
      setModel(await defterOzetle(m, ham.map((h) => h.metin)));
    } finally { setAdim(''); }
  });
  const iste = () => calistir(async () => {
    guncelle(await api<Basvuru>(`/basvurular/${b.id}/defter/istek`, 'POST', { sayfalar: [...secim].map(([sayfa, not]) => ({ sayfa, not })) }));
    setSecim(new Map());
    bildir('Sayfa isteği öğrenciye gönderildi.');
  });
  const kabul = () => calistir(async () => { guncelle(await api<Basvuru>(`/basvurular/${b.id}/defter/kabul`, 'POST')); bildir('Defter kabul edildi.'); });
  const goster = d.sayfalar.filter((s) => !suz || s.sorunlar.length || istek.has(s.no));

  return (
    <main className="sayfa">
      <a href="#/defterler">Defterlere dön</a>
      <div className="sayfa-ust"><div><h1>{b.ogrenci.ad}, {stajAdi(b.staj)} defteri</h1><p className="alt">{b.firma}, {tarihYaz(b.baslama)} – {tarihYaz(b.bitis)}. {d.sayfalar.length} sayfa. <a href={dosyaYolu(d.dosya)} target="_blank" rel="noreferrer">Defteri aç</a></p></div><Etiket defter d={d.durum} /></div>
      <section className="kart ozet">
        <h2>Özet</h2>
        {model ? <p className="model-ozet">{model}</p> : d.ozet.cumleler.length ? <ul>{d.ozet.cumleler.map((c, i) => <li key={i}>{c.metin} <a href={dosyaYolu(d.dosya, `#page=${c.sayfa}`)} target="_blank" rel="noreferrer">s. {c.sayfa}</a></li>)}</ul> : <p>Özet çıkaracak kadar yazı okunamadı.</p>}
        {!model && d.ozet.terimler.length > 0 && <p className="terimler">Sık geçenler: {d.ozet.terimler.join(', ')}</p>}
        <p className="alt">{model ? 'Bu özeti bilgisayarındaki yapay zekâ modeli yazdı, defterle karşılaştır.' : 'Cümleler defterden aynen alınır.'}</p>
        {adim ? <p role="status">{adim}…</p> : <div className="dugmeler"><button className="dugme" disabled={mesgul} onClick={yeniden}>Defteri yeniden oku</button>{m.acik && m.model && <button className="dugme" disabled={mesgul} onClick={modelle}>Yerel yapay zekâ ile özetle</button>}</div>}
      </section>
      <div className="arac-serit"><h2>Sayfalar</h2><div className="suzgec" role="group" aria-label="Sayfaları süz"><button aria-pressed={!suz} onClick={() => setSuz(false)}>Tümü</button><button aria-pressed={suz} onClick={() => setSuz(true)}>Sorunlular</button></div></div>
      {!goster.length ? <Bos>Sorunlu sayfa yok.</Bos> : (
        <div className="tablo"><table className="kayitlar">
          <thead><tr>{acik && <th className="dar"><span className="gizli">Yeniden iste</span></th>}<th>Sayfa</th><th>Tarih</th><th>Konu</th><th>Durum</th></tr></thead>
          <tbody>{goster.map((s) => { const i = istek.get(s.no); return (
            <tr key={s.no} className={secim.has(s.no) ? 'secili' : ''}>
              {acik && <td><input type="checkbox" checked={secim.has(s.no)} onChange={() => sec(s.no, s.sorunlar.join(' '))} aria-label={`Sayfa ${s.no} için yeniden yükleme iste`} /></td>}
              <td><a href={dosyaYolu(d.dosya, `#page=${s.no}`)} target="_blank" rel="noreferrer">{s.no}</a></td>
              <td>{s.tarih ? tarihYaz(s.tarih) : ''}</td>
              <td>{s.konu}<small>{s.kelime} sözcük</small></td>
              <td>
                {s.sorunlar.length > 0 && <span className="sorun">{s.sorunlar.join(' ')}</span>}
                {i && <small>{i.dosya ? <>Yenisi geldi. <a href={dosyaYolu(i.dosya)} target="_blank" rel="noreferrer">Yeni sayfayı aç</a></> : `Öğrenciden istendi: ${i.not}`}</small>}
                {secim.has(s.no) && <input className="sayfa-notu" value={secim.get(s.no)} maxLength={300} onChange={(e) => setSecim(new Map(secim).set(s.no, e.target.value))} aria-label={`Sayfa ${s.no} için öğrenciye not`} />}
              </td>
            </tr>
          ); })}</tbody>
        </table></div>
      )}
      {acik && <div className="gonder-serit yapisik"><p>{secim.size ? `${secim.size} sayfa seçildi.` : d.durum === 'duzeltme' ? 'Öğrencinin sayfaları yüklemesi bekleniyor.' : 'Yeniden istenecek sayfaları işaretle ya da defteri kabul et.'}</p><div className="dugmeler"><button className="dugme" disabled={mesgul || !secim.size || [...secim.values()].some((x) => !x.trim())} onClick={iste}>Seçilen sayfaları yeniden iste</button><button className="dugme ana" disabled={mesgul || d.durum !== 'incelemede' || secim.size > 0} onClick={kabul}>Defteri kabul et</button></div></div>}
    </main>
  );
}
