import { useEffect, useState } from 'react';
import type { GenelAyar, GunlukKaydi, Kullanici, Rol, TakvimKaydi } from '../ortak/tipler';
import { api, git, tarihYaz, useIslem, useOrtam, useVeri } from './api';
import { Pencere, Yukleniyor } from './Parca';

export function SistemAyarlari() {
  const a = useVeri<GenelAyar>('/ayarlar');
  const { durum, yenile, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [g, setG] = useState<GenelAyar | null>(null);
  const [t, setT] = useState<TakvimKaydi>(durum.takvim);
  const [sifirla, setSifirla] = useState(false);
  useEffect(() => { if (a.veri) setG(a.veri); }, [a.veri]);
  if (!g) return <Yukleniyor hata={a.hata} />;
  const donem = (i: number, d: Partial<TakvimKaydi['donemler'][0]>) => setT({ ...t, donemler: t.donemler.map((x, j) => (j === i ? { ...x, ...d } : x)) });
  const tatil = (i: number, d: Partial<TakvimKaydi['tatiller'][0]>) => setT({ ...t, tatiller: t.tatiller.map((x, j) => (j === i ? { ...x, ...d } : x)) });
  const yil = Math.max(2023, ...t.donemler.map((d) => d.yil)) + 1;
  return (
    <main className="sayfa dar">
      <h1>Ayarlar</h1>
      <form className="kart alanlar" onSubmit={(e) => { e.preventDefault(); void calistir(async () => { await api('/ayarlar', 'PUT', g); await yenile(); bildir('Ayarlar kaydedildi.'); }); }}>
        <h2>Başvuru</h2>
        <label className="secenek"><input type="checkbox" checked={g.basvuruAcik} onChange={(e) => setG({ ...g, basvuruAcik: e.target.checked })} /><span>Başvurular açık</span></label>
        <label>Form stajdan en az kaç gün önce yüklenmeli?<select value={g.teslimGunu} onChange={(e) => setG({ ...g, teslimGunu: +e.target.value })}><option value={20}>20 gün (formda ve denetim kurallarında yazan)</option><option value={10}>10 gün (yönergede yazan)</option></select></label>
        <label>Staj bürosunun e-postası<input type="email" required value={g.buroEposta} onChange={(e) => setG({ ...g, buroEposta: e.target.value })} /></label>
        {durum.demo && <label>Sistem tarihi (yalnızca denemede)<input type="date" value={g.demoTarih} onChange={(e) => setG({ ...g, demoTarih: e.target.value })} /></label>}
        <p className="alt">E-posta: {durum.kanallar.eposta ? 'bağlı' : 'bağlı değil'}. Telegram: {durum.kanallar.telegram ? 'bağlı' : 'bağlı değil'}. Bağlantılar sunucunun ortam değişkenlerinden yapılır.</p>
        <button className="dugme ana" disabled={mesgul}>Kaydet</button>
      </form>
      <form className="kart alanlar" onSubmit={(e) => { e.preventDefault(); void calistir(async () => { await api('/takvim', 'PUT', t); await yenile(); bildir('Takvim güncellendi, bekleyen başvurular yeniden hesaplandı.'); }); }}>
        <h2>Akademik takvim</h2>
        <p>Denetim ve asistan bu tarihleri kullanır. Millî bayramlar ve pazarlar kendiliğinden sayılır.</p>
        <h3>Yaz stajı dönemleri</h3>
        {t.donemler.map((d, i) => <div className="takvim-satir" key={d.yil}><b>{d.yil}</b><label>En erken başlangıç<input type="date" required value={d.bas} onChange={(e) => donem(i, { bas: e.target.value })} /></label><label>En geç bitiş<input type="date" value={d.bit ?? ''} onChange={(e) => donem(i, { bit: e.target.value || null })} /></label></div>)}
        <button type="button" className="dugme" onClick={() => setT({ ...t, donemler: [...t.donemler, { yil, bas: `${yil}-07-01`, bit: null }] })}>{yil} ekle</button>
        <h3>Dinî bayramlar ve ek tatiller</h3>
        {t.tatiller.map((d, i) => <div className="takvim-satir tatil" key={i}><label>Ad<input required value={d.ad} onChange={(e) => tatil(i, { ad: e.target.value })} /></label><label>İlk gün<input type="date" required value={d.bas} onChange={(e) => tatil(i, { bas: e.target.value })} /></label><label>Son gün<input type="date" required value={d.bit} onChange={(e) => tatil(i, { bit: e.target.value })} /></label><button type="button" className="dugme" onClick={() => setT({ ...t, tatiller: t.tatiller.filter((_, j) => j !== i) })} aria-label={`${d.ad} ${d.bas} kaydını sil`}>Sil</button></div>)}
        <button type="button" className="dugme" onClick={() => setT({ ...t, tatiller: [...t.tatiller, { ad: '', bas: '', bit: '' }] })}>Tatil ekle</button>
        <button className="dugme ana" disabled={mesgul}>Takvimi kaydet</button>
      </form>
      <Kullanicilar />
      <Gunluk />
      {durum.demo && <section className="kart"><h2>Deneme verileri</h2><p>Yüklenen bütün belgeleri siler, uydurma kayıtları baştan oluşturur.</p><button className="dugme tehlike" onClick={() => setSifirla(true)}>Deneme verilerini sıfırla</button></section>}
      {sifirla && <Pencere baslik="Deneme verileri sıfırlansın mı?" kapat={() => setSifirla(false)}><p>Bütün başvurular, defterler ve eklenen hesaplar silinir. Geri alınamaz.</p><div className="dugmeler"><button className="dugme tehlike" disabled={mesgul} onClick={() => calistir(async () => { await api('/sifirla', 'POST'); git(''); await yenile(); bildir('Deneme verileri sıfırlandı. Yeniden giriş yap.'); })}>Sil ve baştan oluştur</button><button className="dugme" onClick={() => setSifirla(false)}>Vazgeç</button></div></Pencere>}
    </main>
  );
}

function Gunluk() {
  const { veri, hata, yenile } = useVeri<GunlukKaydi[]>('/gunluk');
  return <section className="kart"><h2>İşlem günlüğü</h2><p>Komisyonun açtığı belgeler ve verdiği kararlar. Son 300 kayıt görünür.</p>{!veri ? <Yukleniyor hata={hata} /> : <details onToggle={(e) => { if (e.currentTarget.open) void yenile(); }}><summary>Kayıtları göster</summary>{!veri.length ? <p>Henüz kayıt yok.</p> : <ul className="satirlar">{veri.map((x) => <li key={x.id}><span><strong>{x.islem}</strong><small>{x.kisi}, {tarihYaz(x.tarih)} {x.tarih.slice(11, 16)}</small></span></li>)}</ul>}</details>}</section>;
}

const ROL_ADI: Record<Rol, string> = { ogrenci: 'Öğrenci', yonetici: 'Yönetici', danisman: 'Danışman' };
function Kullanicilar() {
  const { veri, hata, yenile } = useVeri<Kullanici[]>('/kullanicilar');
  const { bildir, durum } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [rol, setRol] = useState<Rol>('ogrenci');
  const [metin, setMetin] = useState('');
  const [yeni, setYeni] = useState<{ ad: string; eposta: string; parola: string }[]>([]);
  const ekle = () => calistir(async () => {
    const kisiler = metin.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => { const [ad, eposta, no] = s.split(/[;,\t]/).map((x) => x.trim()); return { ad, eposta, no }; });
    setYeni(await api('/kullanicilar', 'POST', { rol, kisiler }));
    setMetin('');
    await yenile();
  });
  return (
    <section className="kart alanlar">
      <h2>Kullanıcılar</h2>
      {!veri ? <Yukleniyor hata={hata} /> : <details><summary>{veri.length} hesap</summary><ul className="satirlar">{veri.map((k) => <li key={k.id}><span><strong>{k.ad}</strong><small>{ROL_ADI[k.rol]}, {k.ogrenciNo ?? k.eposta}</small></span>{k.id !== durum.kullanici?.id && <button className="dugme" disabled={mesgul} onClick={() => calistir(async () => { await api(`/kullanicilar/${k.id}`, 'DELETE'); await yenile(); bildir('Hesap silindi.'); })} aria-label={`${k.ad} hesabını sil`}>Sil</button>}</li>)}</ul></details>}
      <form className="alanlar" onSubmit={(e) => { e.preventDefault(); void ekle(); }}>
        <h3>Hesap ekle</h3>
        <label>Rol<select value={rol} onChange={(e) => setRol(e.target.value as Rol)}>{Object.entries(ROL_ADI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Her satıra bir kişi: ad soyad, e-posta{rol === 'ogrenci' && ', öğrenci numarası'}<textarea rows={4} required value={metin} onChange={(e) => setMetin(e.target.value)} placeholder={rol === 'ogrenci' ? 'Deneme Öğrenci, deneme@example.com, 202313709999' : 'Deneme Hoca, hoca@example.com'} /></label>
        <button className="dugme" disabled={mesgul}>Hesapları oluştur</button>
      </form>
      {yeni.length > 0 && <Pencere baslik="Hesaplar oluşturuldu" kapat={() => setYeni([])}><p>Parolalar yalnızca şimdi görünür, kişilere ilet.</p><div className="tablo"><table><thead><tr><th>Ad</th><th>E-posta</th><th>Parola</th></tr></thead><tbody>{yeni.map((k) => <tr key={k.eposta}><td>{k.ad}</td><td>{k.eposta}</td><td><code>{k.parola}</code></td></tr>)}</tbody></table></div></Pencere>}
    </section>
  );
}
