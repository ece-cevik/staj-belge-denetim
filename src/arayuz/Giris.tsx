import { useState } from 'react';
import { api, git, useIslem, useOrtam } from './api';
import { Simge } from './Simge';

const ADIMLAR = [
  ['Başvur', 'EK-1 formunu yükle, 25 madde anında denetlensin.'],
  ['Onay al', 'Komisyon onaylar, liste büroya tek Excel ile gider.'],
  ['Defterini yükle', 'Eksik tarih, imza ve sayfalar tek tek gösterilir.'],
  ['Tamamla', 'Sicil fişin arşivlenir, danışmanın notu OBS\'ye girer.'],
];

export function Giris() {
  const { durum, yenile } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [eposta, setEposta] = useState('');
  const [parola, setParola] = useState('');
  const [form, setForm] = useState(!durum.demo);
  const gir = (yol: string, g: object) => calistir(async () => { await api(yol, 'POST', g); git(''); await yenile(); });
  return (
    <main className="acilis">
      <section className="kahraman">
        <div className="kahraman-yazi">
          <h1>Stajın, başvurudan nota kadar tek yerde</h1>
          <p>Formunu yükle, hatasını göndermeden gör. Onayını, defterini ve sicil fişini aynı sayfadan izle.</p>
          {durum.demo && (
            <div className="demo-giris">
              <button className="dugme ana" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'ogrenci' })}>Öğrenci olarak dene</button>
              <button className="dugme" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'yonetici' })}>Komisyon</button>
              <button className="dugme" disabled={mesgul} onClick={() => gir('/demo-giris', { rol: 'danisman' })}>Danışman</button>
            </div>
          )}
          {form ? (
            <form className="giris-formu" onSubmit={(e) => { e.preventDefault(); void gir('/giris', { eposta, parola }); }}>
              <label>E-posta ya da öğrenci numarası<input value={eposta} onChange={(e) => setEposta(e.target.value)} autoComplete="username" required /></label>
              <label>Parola<input type="password" value={parola} onChange={(e) => setParola(e.target.value)} autoComplete="current-password" required /></label>
              <button className="dugme ana" disabled={mesgul}>Giriş yap</button>
            </form>
          ) : <button className="baglanti acik" onClick={() => setForm(true)}>Kendi hesabınla giriş yap</button>}
        </div>
        <div className="kahraman-kagit" aria-hidden="true">
          <div className="mini-kagit">
            <div className="mk-ust"><i /><span>ZORUNLU STAJ KABUL FORMU</span><b>EK-1</b></div>
            {[['Adı Soyadı', 'Deniz Örnek'], ['Öğrenci No', '202313709945'], ['Firma', 'Örnek Yazılım A.Ş.'], ['Başlama', '03.08.2026'], ['Bitiş', '28.08.2026'], ['İş günü', '20']].map(([a, b]) => <div key={a} className="mk-satir"><span>{a}</span><span>{b}</span><em><Simge ad="onay" boy={16} /></em></div>)}
            <div className="mk-imza"><span>Öğrenci imzası</span><span /></div>
            <div className="mk-damga">UYGUN<small>25 / 25 madde</small></div>
          </div>
        </div>
      </section>
      <ol className="yolculuk">{ADIMLAR.map(([b, m]) => <li key={b}><h2>{b}</h2><p>{m}</p></li>)}</ol>
      <section className="acilis-alt"><div><h2>Yalnızca formunu mu kontrol edeceksin?</h2><p>Hızlı denetim giriş istemez. Belgen tarayıcından çıkmaz, gerçek formunla kullanabilirsin.</p></div><a className="dugme" href="#/denetle">Hızlı denetimi aç</a></section>
    </main>
  );
}
