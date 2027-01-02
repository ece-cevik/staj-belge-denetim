import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { takvimAyarla } from '../denetim/takvim';
import { isodan } from '../denetim/tarih';
import type { Bildirim, Durum, Rol } from '../ortak/tipler';
import { api, git, OrtamBaglami, tarihYaz, useVeri, useYol } from './api';
import { Bot, Sohbet } from './Bot';
import { Acilis, Giris } from './Giris';
import { HizliDenetim } from './HizliDenetim';
import { Rehber } from './Rehber';
import { Takvim } from './Takvim';
import { bugun as gercekBugun } from './durum';
import { Ogrenci } from './Ogrenci';
import { Simge } from './Simge';

const Yonetim = lazy(() => import('./Yonetim'));

const MENU: Record<Rol, [string, string][]> = {
  ogrenci: [['stajlarim', 'Stajlarım'], ['denetle', 'Hızlı denetim'], ['takvim', 'Takvim'], ['rehber', 'Rehber'], ['sor', 'Soru sor']],
  yonetici: [['basvurular', 'Başvurular'], ['defterler', 'Defterler'], ['sicil', 'Sicil fişleri'], ['obs', 'OBS listesi'], ['sorular', 'Sorular'], ['takvim', 'Takvim'], ['rehber', 'Rehber'], ['ayarlar', 'Ayarlar']],
  danisman: [['obs', 'OBS listesi'], ['takvim', 'Takvim'], ['rehber', 'Rehber']],
};

export function Site() {
  const [durum, setDurum] = useState<Durum | null | 'yok'>(null);
  const [mesaj, setMesaj] = useState<{ m: string; tur: string } | null>(null);
  const [surum, setSurum] = useState(0);
  const sure = useRef(0);
  const yol = useYol();

  const yenile = useCallback(async () => {
    try {
      const d = await api<Durum>('/durum');
      takvimAyarla(Object.fromEntries(d.takvim.donemler.map((x) => [x.yil, { bas: isodan(x.bas)!, bit: x.bit ? isodan(x.bit) : null }])), d.takvim.tatiller.map((t) => ({ bas: isodan(t.bas)!, bit: isodan(t.bit)!, ad: t.ad })));
      setDurum(d);
      setSurum((s) => s + 1);
    } catch {
      // Sunucu yoksa yalnızca tarayıcıda çalışan denetim kullanılabilir.
      setDurum((e) => (e && e !== 'yok' ? e : 'yok'));
    }
  }, []);
  useEffect(() => { void yenile(); const f = () => void yenile(); addEventListener('oturum-bitti', f); return () => removeEventListener('oturum-bitti', f); }, [yenile]);
  const bildir = useCallback((m: string, tur: 'iyi' | 'kotu' = 'iyi') => { clearTimeout(sure.current); setMesaj({ m, tur }); sure.current = window.setTimeout(() => setMesaj(null), tur === 'kotu' ? 8000 : 4500); }, []);

  if (durum === null) return <p className="yukleniyor" role="status">Açılıyor…</p>;
  const sunucu = durum !== 'yok';
  const k = sunucu ? durum.kullanici : null;
  const menu = k ? MENU[k.rol] : ([['', 'Ana sayfa'], ['rehber', 'Rehber'], ['takvim', 'Takvim'], ['denetle', 'Hızlı denetim'], ['sor', 'Soru sor']] as [string, string][]);
  let s = yol[0] || (k ? MENU[k.rol][0][0] : '');
  if (s === 'basvuru') s = 'basvurular';
  if (s === 'kurallar') s = 'rehber';
  const acik = ['denetle', 'takvim', 'rehber', 'sor'];
  if (!acik.includes(s) && !menu.some(([y]) => y === s) && !(k?.rol === 'ogrenci' && s === 'basvur') && !(!k && sunucu && s === 'giris')) s = menu[0][0];

  const sohbet = { demo: sunucu && durum.demo, sunucu, kisi: k?.id ?? 0, bugun: sunucu ? durum.bugun : gercekBugun(), teslimGunu: sunucu ? durum.teslimGunu : 20 };
  const govde = s === 'sor' ? <main className="sayfa sohbet-sayfasi"><h1>Staj asistanına sor</h1><p className="alt">Yanıtlar yönerge, el kitabı, sık sorulanlar ve akademik takvimden gelir.</p><Sohbet {...sohbet} /></main> : s === 'denetle' ? <HizliDenetim /> : s === 'takvim' ? <Takvim bugun={sunucu ? durum.bugun : gercekBugun()} teslimGunu={sunucu ? durum.teslimGunu : 20} /> : s === 'rehber' ? <Rehber sayfa={yol[0] === 'kurallar' ? 'kurallar' : yol[1] ?? ''} sunucu={sunucu} basvur={!sunucu ? undefined : !k ? '#/giris' : k.rol === 'ogrenci' ? '#/stajlarim' : undefined} /> : !k ? (s === 'giris' ? <Giris /> : <Acilis sunucu={sunucu} />) : k.rol === 'ogrenci' ? <Ogrenci sayfa={s} yol={yol} /> : <Suspense fallback={<p className="yukleniyor">Yükleniyor…</p>}><Yonetim sayfa={s} yol={yol} /></Suspense>;
  const cik = async () => { try { await api('/cikis', 'POST'); } finally { await yenile(); git(''); } };

  const icerik = (
    <div className="uygulama">
      {sunucu && durum.demo && <p className="demo-serit">Deneme sürümü: kişiler ve belgeler uydurma, sistem tarihi {tarihYaz(durum.bugun)}. Hızlı denetim dışında gerçek evrak yükleme.</p>}
      <header className="ust">
        <a className="marka" href="#/"><img src="./simge.svg" alt="" width="34" height="34" /><span>Staj Sistemi<small>BAUN Bilgisayar Mühendisliği</small></span></a>
        <nav aria-label="Ana menü">{menu.map(([y, ad]) => <a key={y} href={`#/${y}`} aria-current={s === y || (s === 'basvur' && y === 'stajlarim') ? 'page' : undefined}>{ad}</a>)}</nav>
        {!k && sunucu && <a className="dugme ana giris-dugme" href="#/giris">Giriş yap</a>}
        {k && <div className="hesap"><Bildirimler /><span className="kisi">{k.ad}<small>{{ ogrenci: k.ogrenciNo, yonetici: 'Yönetici', danisman: 'Danışman' }[k.rol]}</small></span><button className="dugme" onClick={cik}>Çıkış</button></div>}
      </header>
      {govde}
      <footer className="alt-bilgi"><span>BAUN Bilgisayar Mühendisliği öğrenci projesi</span><a href="#/rehber/veriler">Veriler ve yapay zekâ</a><a href="#/rehber/belgeler">Belgeler</a></footer>
      {s !== 'sor' && <Bot {...sohbet} />}
      <div className="mesajlar" role="status" aria-live="polite">{mesaj && <p className={`mesaj ${mesaj.tur}`}>{mesaj.m}</p>}</div>
    </div>
  );
  return sunucu ? <OrtamBaglami value={{ durum, yenile, bildir, surum }}>{icerik}</OrtamBaglami> : icerik;
}

function Bildirimler() {
  const { veri, yenile } = useVeri<Bildirim[]>('/bildirimler');
  const [acik, setAcik] = useState(false);
  const kok = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) void yenile(); }, 30000); return () => clearInterval(t); }, [yenile]);
  useEffect(() => {
    if (!acik) return;
    const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !kok.current?.contains(e.target as Node)) setAcik(false); };
    addEventListener('pointerdown', f); addEventListener('keydown', f);
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); };
  }, [acik]);
  const n = veri?.filter((b) => !b.okundu).length ?? 0;
  const ac = async () => {
    setAcik(!acik);
    if (acik && n) { await api('/bildirimler/okundu', 'POST').catch(() => {}); void yenile(); }
  };
  return (
    <div className="bildirim-kok" ref={kok}>
      <button className="simge" onClick={ac} aria-expanded={acik} aria-label={n ? `Bildirimler, ${n} yeni` : 'Bildirimler'}><Simge ad="zil" />{n > 0 && <b className="sayac">{n}</b>}</button>
      {acik && (
        <div className="bildirimler">
          <div className="bildirim-ust"><h2>Bildirimler</h2>{n > 0 && <button className="baglanti" onClick={async () => { await api('/bildirimler/okundu', 'POST').catch(() => {}); void yenile(); }}>Tümünü okundu say</button>}</div>
          {!veri?.length && <p>Henüz bildirim yok.</p>}
          <ul>{veri?.map((b) => <li key={b.id} className={b.okundu ? '' : 'yeni'}><a href={`#/${b.baglanti}`} onClick={() => setAcik(false)}><strong>{b.baslik}</strong><span>{b.metin}</span><time>{tarihYaz(b.tarih)} {b.tarih.slice(11, 16)}</time></a></li>)}</ul>
        </div>
      )}
    </div>
  );
}
