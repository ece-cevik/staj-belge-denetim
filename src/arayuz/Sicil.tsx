import { useState } from 'react';
import type { Basvuru } from '../ortak/tipler';
import { api, dosyaYolu, dosyaYukle, stajAdi, tarihYaz, useIslem, useOrtam } from './api';
import { Bos, DosyaSec, ornekDosya, Pencere, SahteBeyani } from './Parca';
import type { KayitProps } from './Yonetim';

export function Sicil({ liste, guncelle }: KayitProps) {
  const [ara, setAra] = useState('');
  const [ac, setAc] = useState<Basvuru | null>(null);
  const q = ara.toLocaleLowerCase('tr').trim();
  const uyan = (b: Basvuru) => !q || `${b.ogrenci.ad} ${b.ogrenci.no} ${b.firma} ${b.sicil?.raf ?? ''} ${b.sicil?.notlar ?? ''}`.toLocaleLowerCase('tr').includes(q);
  const bekleyen = liste.filter((b) => b.defter && !b.sicil && uyan(b)), arsiv = liste.filter((b) => b.sicil && uyan(b));
  return (
    <main className="sayfa">
      <h1>Sicil fişleri</h1>
      <p className="alt">Kapalı zarfla gelen fişi tarayıp öğrencinin kaydına ekle. Fişi yalnızca komisyon görür.</p>
      <div className="arac-serit"><input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad, numara, firma ya da arşiv yeri ara" aria-label="Sicil fişlerinde ara" /></div>
      <h2>Zarfı beklenenler</h2>
      {!bekleyen.length ? <Bos>{q ? 'Aramana uyan kayıt yok.' : 'Bekleyen sicil fişi yok.'}</Bos> : <ul className="satirlar kart">{bekleyen.map((b) => <li key={b.id}><span><strong>{b.ogrenci.ad}</strong><small>{b.ogrenci.no}, {stajAdi(b.staj)}, {b.firma}</small></span><button className="dugme" onClick={() => setAc(b)} aria-label={`${b.ogrenci.ad} için sicil fişi ekle`}>Fişi ekle</button></li>)}</ul>}
      <h2>Arşiv</h2>
      {!arsiv.length ? <Bos>{q ? 'Aramana uyan fiş yok.' : 'Arşivde fiş yok.'}</Bos> : (
        <div className="tablo"><table className="kayitlar">
          <thead><tr><th>Öğrenci</th><th>Staj</th><th>Arşiv yeri</th><th>Notlar</th><th>Kayıt</th><th><span className="gizli">İşlem</span></th></tr></thead>
          <tbody>{arsiv.map((b) => <tr key={b.id}><td><strong>{b.ogrenci.ad}</strong><small>{b.ogrenci.no}</small></td><td>{stajAdi(b.staj)}<small>{b.firma}</small></td><td>{b.sicil!.raf}</td><td className="genis-hucre">{b.sicil!.notlar}</td><td>{tarihYaz(b.sicil!.yuklendi)}</td><td><div className="dugmeler"><a className="dugme" href={dosyaYolu(b.sicil!.dosya)} target="_blank" rel="noreferrer">Fişi aç</a><button className="dugme" onClick={() => setAc(b)}>Değiştir</button></div></td></tr>)}</tbody>
        </table></div>
      )}
      {ac && <FisEkle b={ac} kapat={() => setAc(null)} guncelle={guncelle} />}
    </main>
  );
}

function FisEkle({ b, kapat, guncelle }: { b: Basvuru; kapat: () => void; guncelle: (b: Basvuru) => void }) {
  const { durum, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [f, setF] = useState<File | null>(null);
  const [raf, setRaf] = useState(b.sicil?.raf ?? '');
  const [notlar, setNotlar] = useState(b.sicil?.notlar ?? '');
  const [sahte, setSahte] = useState(false);
  return (
    <Pencere baslik={`${b.ogrenci.ad} sicil fişi`} kapat={kapat}>
      <form className="alanlar" onSubmit={(e) => { e.preventDefault(); if (f) void calistir(async () => { guncelle(await api<Basvuru>(`/basvurular/${b.id}/sicil`, 'POST', { dosya: await dosyaYukle(f), raf, notlar })); bildir('Sicil fişi arşive eklendi.'); kapat(); }); }}>
        <div className="dugmeler"><DosyaSec kucuk baslik={f ? 'Başka dosya seç' : 'Taranmış fişi seç'} secildi={setF} />{durum.demo && <button type="button" className="dugme" onClick={() => ornekDosya('ornek-sicil-fisi.pdf').then(setF, (e) => bildir(e.message, 'kotu'))}>Örnek fişi kullan</button>}</div>
        {f && <p>Seçilen: <strong>{f.name}</strong></p>}
        <label>Arşiv yeri<input value={raf} onChange={(e) => setRaf(e.target.value)} placeholder="Örnek: 2026-B-14" maxLength={60} required /></label>
        <label>Notlar<textarea rows={3} value={notlar} onChange={(e) => setNotlar(e.target.value)} maxLength={1000} placeholder="Değerlendirme notları, zarfın durumu" /></label>
        <SahteBeyani deger={sahte} degistir={setSahte} />
        <button className="dugme ana" disabled={mesgul || !f || (durum.demo && !sahte)}>Arşive ekle</button>
      </form>
    </Pencere>
  );
}
