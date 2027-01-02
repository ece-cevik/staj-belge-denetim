import { useState } from 'react';
import { sohbeteSor } from './Bot';
import { api, git, useIslem, useOrtam } from './api';
import { EL_KITABI, YONERGE } from './Rehber';

/** Herkese açık ilk sayfa: önce staj rehberi, altında başvuru ve doldurulacak belgeler. */
export function Acilis({ sunucu }: { sunucu: boolean }) {
  const [soru, setSoru] = useState('');
  return (
    <main className="acilis">
      <section className="nasil">
        <div>
          <h1>Nasıl staj yaparım?</h1>
          <p>İşyeri bulmaktan OBS notuna kadar her adımı, kimin ne yapacağını ve son tarihleri sırayla anlatıyoruz.</p>
          <div className="dugmeler"><a className="dugme ana buyuk" href="#/rehber/surec">Staj rehberini aç</a><a className="dugme buyuk" href="#/takvim">Stajım ne zaman biter?</a></div>
        </div>
        <ol aria-label="Stajın evreleri">
          <li><a href="#/rehber/surec"><strong>Stajdan önce</strong><span>İşyerini bul, formunu onaylat, sigortanı kontrol et</span></a></li>
          <li><a href="#/rehber/surec"><strong>Staj sırasında</strong><span>20 iş günü çalış, defterini her gün yaz</span></a></li>
          <li><a href="#/rehber/surec"><strong>Stajdan sonra</strong><span>Defterini yükle, sicil fişi zarfını teslim et</span></a></li>
        </ol>
      </section>
      <section className="basvuru-yap">
        <div className="basvuru-ust"><h2>Başvuru yap</h2><p>Önce belgelerini hazırla, sonra formunu burada denetleyip gönder.</p></div>
        <div className="basvuru-adim ilk"><h3>Belgelerini doldur</h3><p>Yaz stajında EK-1, dönem içinde EK-1A doldurulur. EK-3 tablosunu herkes, EK-2'yi yalnızca ücretli staj yapan doldurur.</p><a className="dugme ana" href="#/rehber/belgeler">Doldurman gereken belgeler</a></div>
        <div className="basvuru-adim"><h3>Formunu denetle</h3><p>25 maddeyi göndermeden gör. Giriş gerekmez, belgen bilgisayarından çıkmaz.</p><a className="dugme" href="#/denetle">Formu denetle</a></div>
        {sunucu && <div className="basvuru-adim"><h3>Komisyona gönder</h3><p>Giriş yap, formunu yükle ve onay durumunu izle.</p><a className="dugme" href="#/giris">Giriş yap ve başvur</a></div>}
      </section>
      <section className="soru-kutusu">
        <div><h2>Aklına takılanı sor</h2><p>Staj asistanı yönerge, el kitabı ve akademik takvime bakarak hemen yanıtlar.</p></div>
        <form onSubmit={(e) => { e.preventDefault(); if (soru.trim()) sohbeteSor(soru); git('sor'); }}>
          <input value={soru} onChange={(e) => setSoru(e.target.value)} maxLength={500} placeholder="Örneğin: 3 Ağustos'ta başlarsam ne zaman biter?" aria-label="Staj sorun" /><button className="dugme ana">Sor</button>
        </form>
      </section>
      <section className="kitaplik">
        <h2>Kitapçık ve yönerge</h2>
        <a href={EL_KITABI} target="_blank" rel="noreferrer"><span className="kapak" aria-hidden="true">Staj<br />el kitabı</span><span><strong>Staj el kitabı</strong><span>Bölümün hazırladığı, örneklerle anlatan rehber</span><em>Görüntüle</em></span></a>
        <a href={YONERGE} target="_blank" rel="noreferrer"><span className="kapak yonerge" aria-hidden="true">Staj<br />yönergesi</span><span><strong>Staj yönergesi</strong><span>Fakültenin resmî staj kuralları</span><em>Görüntüle</em></span></a>
      </section>
    </main>
  );
}

export function Giris() {
  const { durum, yenile } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [eposta, setEposta] = useState('');
  const [parola, setParola] = useState('');
  const gir = (yol: string, g: object) => calistir(async () => { await api(yol, 'POST', g); git(''); await yenile(); });
  return (
    <main className="sayfa giris-sayfasi">
      <h1>Giriş yap</h1>
      {durum.demo && (
        <section className="demo-giris">
          <p>Siteyi parolasız denemek için bir rol seç.</p>
          <button className="dugme ana" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'ogrenci' })}>Öğrenci</button>
          <button className="dugme" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'yonetici' })}>Komisyon</button>
          <button className="dugme" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'danisman' })}>Danışman</button>
        </section>
      )}
      <form className="alanlar" onSubmit={(e) => { e.preventDefault(); void gir('/giris', { eposta, parola }); }}>
        {durum.demo && <h2>Kendi hesabınla</h2>}
        <label>E-posta ya da öğrenci numarası<input value={eposta} onChange={(e) => setEposta(e.target.value)} autoComplete="username" required /></label>
        <label>Parola<input type="password" value={parola} onChange={(e) => setParola(e.target.value)} autoComplete="current-password" required /></label>
        <button className="dugme ana" disabled={mesgul}>Giriş yap</button>
        <p className="alt">Hesabın yoksa staj komisyonu açar.</p>
      </form>
    </main>
  );
}
