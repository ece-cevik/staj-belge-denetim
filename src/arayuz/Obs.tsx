import { useState } from 'react';
import type { ObsSatiri } from '../ortak/tipler';
import { api, stajAdi, tarihYaz, useIslem, useOrtam, useVeri } from './api';
import { Bos, Yukleniyor } from './Parca';

export function Obs() {
  const { veri, hata, yenile } = useVeri<ObsSatiri[]>('/obs');
  const { bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [ara, setAra] = useState('');
  if (!veri) return <Yukleniyor hata={hata} />;
  const q = ara.toLocaleLowerCase('tr').trim();
  const l = veri.filter((x) => !q || `${x.ad} ${x.no} ${x.firma}`.toLocaleLowerCase('tr').includes(q)).sort((a, b) => Number(!!a.obs) - Number(!!b.obs));
  const isle = (x: ObsSatiri) => calistir(async () => { await api('/obs', 'POST', { idler: [x.id], girildi: !x.obs }); await yenile(); bildir(x.obs ? 'İşaret kaldırıldı.' : 'OBS\'ye girildi olarak işaretlendi.'); });
  return (
    <main className="sayfa">
      <div className="sayfa-ust"><div><h1>OBS listesi</h1><p className="alt">Defteri kabul edilmiş ve sicil fişi gelmiş öğrenciler. Notu OBS'ye girdikçe işaretle, öğrenciye bildirim gider.</p></div><a className="dugme ana" href="./api/obs.xlsx">Excel olarak indir</a></div>
      <div className="arac-serit"><input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad, numara ya da firma ara" aria-label="Listede ara" /></div>
      {!l.length ? <Bos>{q ? 'Aramana uyan öğrenci yok.' : 'Belgeleri tamamlanan öğrenci yok.'}</Bos> : (
        <div className="tablo"><table className="kayitlar">
          <thead><tr><th>Öğrenci</th><th>Staj</th><th>Tarihler</th><th>İş günü</th><th>OBS</th><th><span className="gizli">İşlem</span></th></tr></thead>
          <tbody>{l.map((x) => <tr key={x.id}><td><strong>{x.ad}</strong><small>{x.no}</small></td><td>{stajAdi(x.staj)}<small>{x.firma}</small></td><td>{tarihYaz(x.baslama)}<small>{tarihYaz(x.bitis)}</small></td><td>{x.isGunu ?? ''}</td><td>{x.obs ? <span className="etiket yesil">Girildi, {tarihYaz(x.obs)}</span> : <span className="etiket sari">Bekliyor</span>}</td><td><button className="dugme" disabled={mesgul} onClick={() => isle(x)} aria-label={`${x.ad}: ${x.obs ? 'işareti kaldır' : 'OBS\'ye girildi'}`}>{x.obs ? 'İşareti kaldır' : 'OBS\'ye girildi'}</button></td></tr>)}</tbody>
        </table></div>
      )}
    </main>
  );
}
