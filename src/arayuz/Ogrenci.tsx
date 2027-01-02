import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Basvuru, tamamlandi } from '../ortak/tipler';
import { alanDegeri, ozetle } from '../ortak/hesap';
import { api, dosyaYolu, dosyaYukle, git, stajAdi, tarihYaz, useIslem, useOrtam, useVeri } from './api';
import { Ayarlar } from './Ayarlar';
import { BelgeGorunumu } from './BelgeGorunumu';
import { type BelgeKaydi, sonuclar } from './durum';
import { useMotor } from './useMotor';
import { ayarOku, ayarSakla, hataMetni, okut } from './okut';
import { DosyaSec, Etiket, ornekDosya, Pencere, SahteBeyani, Yukleniyor } from './Parca';

export function Ogrenci({ sayfa, yol }: { sayfa: string; yol: string[] }) {
  const v = useVeri<Basvuru[]>('/basvurular');
  if (!v.veri) return <Yukleniyor hata={v.hata} />;
  const guncelle = (b: Basvuru) => v.yaz((l) => [...l.filter((x) => x.id !== b.id), b].sort((a, c) => a.staj - c.staj));
  if (sayfa === 'basvur') return <Basvur staj={yol[1] === '2' ? 2 : 1} bitti={(b) => { guncelle(b); git('stajlarim'); }} />;
  return <Stajlarim liste={v.veri} guncelle={guncelle} />;
}

function Stajlarim({ liste, guncelle }: { liste: Basvuru[]; guncelle: (b: Basvuru) => void }) {
  const { durum } = useOrtam();
  const [hesap, setHesap] = useState(false);
  return (
    <main className="sayfa dar">
      <div className="sayfa-ust"><div><h1>Stajlarım</h1><p className="alt">Mezuniyet için 20'şer iş günlük iki staj gerekiyor.</p></div><button className="dugme" onClick={() => setHesap(true)}>Bildirim ayarları</button></div>
      {([1, 2] as const).map((s) => { const b = liste.find((x) => x.staj === s); return b ? <StajKarti key={s} b={b} guncelle={guncelle} /> : (
        <section key={s} className="kart staj-bos"><div><h2>{stajAdi(s)}</h2><p>{durum.basvuruAcik ? 'Henüz başvuru yapmadın. Doldurulmuş EK-1 formunu hazırla.' : 'Başvurular şu an kapalı.'}</p></div>{durum.basvuruAcik && <a className="dugme ana" href={`#/basvur/${s}`}>Başvuru yap</a>}</section>
      ); })}
      {hesap && <BildirimAyari kapat={() => setHesap(false)} />}
    </main>
  );
}

type Hal = 'bitti' | 'simdi' | 'sorun' | 'bekler';
function Adim({ hal, ad, children }: { hal: Hal; ad: string; children?: ReactNode }) {
  return <li className={`adim ${hal}`} aria-current={hal === 'simdi' || hal === 'sorun' ? 'step' : undefined}><h3>{ad}</h3>{children}</li>;
}

function StajKarti({ b, guncelle }: { b: Basvuru; guncelle: (b: Basvuru) => void }) {
  const { durum } = useOrtam();
  const [onay, setOnay] = useState(false);
  const d = b.defter;
  const onayli = b.durum === 'onaylandi';
  return (
    <section className="kart">
      <div className="kart-ust"><div><h2>{stajAdi(b.staj)}</h2><p>{b.firma || 'Firma okunamadı'}, {tarihYaz(b.baslama)} – {tarihYaz(b.bitis)}</p></div>{tamamlandi(b) ? <span className="etiket yesil">Tamamlandı</span> : <Etiket d={b.durum} />}</div>
      <ol className="adimlar">
        <Adim hal="bitti" ad="Başvuru"><p>{tarihYaz(b.gonderildi)} tarihinde gönderdin. <a href={dosyaYolu(b.dosya)} target="_blank" rel="noreferrer">Formu aç</a></p></Adim>
        <Adim hal={onayli ? 'bitti' : b.durum === 'inceleniyor' ? 'simdi' : 'sorun'} ad="Komisyon onayı">
          {b.durum === 'inceleniyor' && <p>Komisyon inceliyor. {b.ozet.yanlis > 0 && `Ön denetimde ${b.ozet.yanlis} yanlış madde var, düzeltilmiş formu yeniden gönderebilirsin.`}</p>}
          {(b.durum === 'duzeltme' || b.durum === 'reddedildi') && <div className="geri-bildirim"><strong>{b.durum === 'duzeltme' ? 'Komisyonun istediği düzeltmeler' : 'Başvurun reddedildi'}</strong><p>{b.not}</p></div>}
          {onayli && <p>Onaylandı.{b.not && ` ${b.not}`} <button className="baglanti" onClick={() => setOnay(true)}>Onay kaydını aç</button></p>}
          {!onayli && durum.basvuruAcik && <a className="dugme" href={`#/basvur/${b.staj}`}>Yeni form gönder</a>}
        </Adim>
        <Adim hal={d?.durum === 'kabul' ? 'bitti' : d?.durum === 'duzeltme' ? 'sorun' : onayli ? 'simdi' : 'bekler'} ad="Staj defteri">
          {onayli && !d && <><p>Staj bitince defterinin tamamını tek PDF olarak yükle.</p><DefterYukle b={b} guncelle={guncelle} /></>}
          {d && <DefterDurumu b={b} guncelle={guncelle} />}
        </Adim>
        <Adim hal={b.sicil ? 'bitti' : d ? 'simdi' : 'bekler'} ad="Sicil fişi">
          {b.sicil ? <p>{tarihYaz(b.sicil.yuklendi)} tarihinde teslim alındı.</p> : d ? <p>İşyerinin kapatıp kaşelediği zarfı bölüme elden teslim et.</p> : null}
        </Adim>
        <Adim hal={b.obs ? 'bitti' : tamamlandi(b) ? 'simdi' : 'bekler'} ad="OBS notu">
          {b.obs ? <p>Notun {tarihYaz(b.obs)} tarihinde girildi.</p> : tamamlandi(b) ? <p>Danışmanın notu girince bildirim alacaksın.</p> : null}
        </Adim>
      </ol>
      {onay && <OnayKaydi b={b} kapat={() => setOnay(false)} />}
    </section>
  );
}

function OnayKaydi({ b, kapat }: { b: Basvuru; kapat: () => void }) {
  const { durum } = useOrtam();
  return (
    <Pencere baslik="Onay kaydı" kapat={kapat}>
      <div className="onay-kaydi">
        {durum.demo && <p className="uyari">Deneme kaydıdır, resmî belge değildir.</p>}
        <dl>{[['Kayıt no', `S-${String(b.id).padStart(5, '0')}`], ['Öğrenci', `${b.ogrenci.ad}, ${b.ogrenci.no}`], ['Staj', stajAdi(b.staj)], ['İşyeri', b.firma], ['Yetkili', alanDegeri(b.denetim, 'yetkiliAd')], ['Tarihler', `${tarihYaz(b.baslama)} – ${tarihYaz(b.bitis)}`], ['Durum', 'Staj komisyonu onayladı']].map(([a, d]) => <div key={a}><dt>{a}</dt><dd>{d}</dd></div>)}</dl>
        <p>Islak imzalı formun aslını bölüm sekreterliğine teslim et. Stajdan 3 gün önce e-Devlet'ten sigorta girişini kontrol et.</p>
      </div>
      <div className="dugmeler"><button className="dugme ana" onClick={() => { document.body.classList.add('onay-yazdir'); print(); document.body.classList.remove('onay-yazdir'); }}>Yazdır ya da PDF kaydet</button><a className="dugme" href={dosyaYolu(b.dosya, '?indir=1')}>Onaylanan formu indir</a></div>
    </Pencere>
  );
}

function DefterYukle({ b, guncelle, yeniden }: { b: Basvuru; guncelle: (b: Basvuru) => void; yeniden?: boolean }) {
  const { durum, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [adim, setAdim] = useState<{ o: number; m: string } | null>(null);
  const [hazir, setHazir] = useState<{ f: File; a: Awaited<ReturnType<typeof import('../okuma/defter')['defterOku']>> } | null>(null);
  const [sahte, setSahte] = useState(false);
  const oku = (f: File) => calistir(async () => {
    setHazir(null);
    setAdim({ o: 0, m: 'Defter açılıyor' });
    try {
      const { defterOku } = await import('../okuma/defter');
      setHazir({ f, a: await defterOku(f, { baslama: b.baslama, bitis: b.bitis, cumartesi: /^e/i.test(alanDegeri(b.denetim, 'cumartesi')) }, (o, m) => setAdim({ o, m })) });
    } catch (e) {
      throw new Error(hataMetni(e));
    } finally {
      setAdim(null);
    }
  });
  const gonder = () => calistir(async () => {
    const { sayfalar, ozet } = hazir!.a;
    guncelle(await api<Basvuru>(`/basvurular/${b.id}/defter`, 'POST', { dosya: await dosyaYukle(hazir!.f), analiz: { sayfalar, ozet }, sahte }));
    setHazir(null);
    bildir('Defterin gönderildi.');
  });
  const sorunlu = hazir?.a.sayfalar.filter((s) => s.sorunlar.length) ?? [];
  return (
    <div className="defter-yukle">
      {adim ? <><p role="status">{adim.m}</p><progress max={1} value={adim.o} /></> : !hazir ? (
        <div className="dugmeler"><DosyaSec kucuk kabul=".pdf" baslik={yeniden ? 'Defterin tamamını yeniden yükle' : 'Defter PDF\'ini seç'} secildi={oku} />{durum.demo && <button className="dugme" disabled={mesgul} onClick={() => ornekDosya('ornek-defter.pdf').then(oku, (e) => bildir(e.message, 'kotu'))}>Örnek defterle dene</button>}</div>
      ) : (
        <>
          <p><strong>{hazir.f.name}</strong>: {hazir.a.sayfalar.length} sayfa okundu. {sorunlu.length ? `${sorunlu.length} sayfada sorun var, göndermeden düzeltebilirsin.` : 'Sorun bulunmadı.'}</p>
          {sorunlu.length > 0 && <ul className="sorun-listesi">{sorunlu.map((s) => <li key={s.no}><b>Sayfa {s.no}</b> {s.sorunlar.join(' ')}</li>)}</ul>}
          <SahteBeyani deger={sahte} degistir={setSahte} />
          <div className="dugmeler"><button className="dugme ana" disabled={mesgul || (durum.demo && !sahte)} onClick={gonder}>Defteri gönder</button><button className="dugme" onClick={() => setHazir(null)}>Başka dosya seç</button></div>
        </>
      )}
    </div>
  );
}

function DefterDurumu({ b, guncelle }: { b: Basvuru; guncelle: (b: Basvuru) => void }) {
  const { durum, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [sahte, setSahte] = useState(false);
  const d = b.defter!;
  const kalan = d.istekler.filter((i) => !i.dosya).length;
  const yukle = (sayfa: number, f: File) => calistir(async () => {
    guncelle(await api<Basvuru>(`/basvurular/${b.id}/defter/sayfa/${sayfa}`, 'POST', { dosya: await dosyaYukle(f), sahte }));
    bildir(`Sayfa ${sayfa} yenilendi.`);
  });
  return (
    <>
      <p>{d.sayfalar.length} sayfa, {tarihYaz(d.yuklendi)} tarihinde yüklendi. {d.durum === 'kabul' ? 'Kabul edildi.' : d.durum === 'incelemede' ? 'Komisyon inceliyor.' : `${kalan} sayfayı yeniden yüklemen gerekiyor.`} <a href={dosyaYolu(d.dosya)} target="_blank" rel="noreferrer">Defteri aç</a></p>
      {d.durum === 'duzeltme' && (
        <>
          <SahteBeyani deger={sahte} degistir={setSahte} />
          <ul className="sorun-listesi">{d.istekler.map((i) => <li key={i.sayfa}><span><b>Sayfa {i.sayfa}</b> {i.not}</span>{i.dosya ? <span className="etiket yesil">Yüklendi</span> : mesgul || (durum.demo && !sahte) ? <button className="dugme" disabled>Sayfayı yükle</button> : <DosyaSec kucuk baslik="Sayfayı yükle" secildi={(f) => yukle(i.sayfa, f)} />}</li>)}</ul>
        </>
      )}
      {d.durum !== 'kabul' && <details><summary>Defterin tamamını değiştir</summary><DefterYukle b={b} guncelle={guncelle} yeniden /></details>}
    </>
  );
}

const ORNEK = [['ornek-1-sorunsuz.pdf', 'Sorunsuz form'], ['ornek-3-tarih-hatali.pdf', 'Hatalı form']];
function Basvur({ staj, bitti }: { staj: 1 | 2; bitti: (b: Basvuru) => void }) {
  const { durum, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [k, setK] = useState<BelgeKaydi | null>(null);
  const [sahte, setSahte] = useState(false);
  const [itiraz, setItiraz] = useState('');
  const [itirazAcik, setItirazAcik] = useState(false);
  const [ayar, setAyar] = useState(ayarOku);
  const [ayarAcik, setAyarAcik] = useState(false);
  useMotor();
  const sira = useRef(0);
  useEffect(() => () => { if (k?.gorsel) URL.revokeObjectURL(k.gorsel); }, [k?.gorsel]);

  const sec = async (f: File) => {
    const n = ++sira.current;
    const ilk: BelgeKaydi = { id: String(n), ad: f.name, dosya: f, asama: 'okunuyor', oran: 0, adim: 'Dosya açılıyor', yuklemeTarihi: durum.bugun, duzeltmeler: {}, kararlar: {} };
    const yaz = (d: Partial<BelgeKaydi>) => { if (sira.current === n) setK((x) => ({ ...(x ?? ilk), ...d })); };
    setK(ilk);
    try {
      yaz({ asama: 'hazir', ...(await okut(f, ayar.model, (oran, adim) => yaz({ oran, adim }))) });
    } catch (e) {
      console.error(e);
      yaz({ asama: 'hata', hata: hataMetni(e) });
    }
  };
  const s = k ? sonuclar(k, [k], durum.teslimGunu) : [];
  const o = ozetle(s);
  const gonder = () => calistir(async () => {
    const denetim = { belge: k!.okuma!.belge, duzeltmeler: k!.duzeltmeler, kararlar: {}, ozetler: k!.okuma!.ozetler };
    const b = await api<Basvuru>('/basvurular', 'POST', { staj, dosya: await dosyaYukle(k!.dosya), denetim, itiraz, sahte });
    bildir('Başvurun komisyona gönderildi.');
    bitti(b);
  });

  if (!k)
    return (
      <main className="sayfa dar">
        <h1>{stajAdi(staj)} başvurusu</h1>
        <p className="alt">Doldurulmuş, kaşeli ve imzalı EK-1 formunu yükle. Önce burada denetlenir, sonucu görmeden hiçbir şey gönderilmez. Formun yoksa <a href="#/rehber/belgeler">doldurman gereken belgelere</a> bak.</p>
        <DosyaSec baslik="Formu buraya bırak ya da dosya seç" not="PDF, JPG veya PNG" secildi={sec} />
        {durum.demo && <div className="dugmeler"><span>Belgen yoksa:</span>{ORNEK.map(([f, ad]) => <button key={f} className="dugme" onClick={() => ornekDosya(f).then(sec, (e) => bildir(e.message, 'kotu'))}>{ad}</button>)}</div>}
        <p className="alt"><button className="baglanti" onClick={() => setAyarAcik(true)}>Yerel yapay zekâ ayarı</button></p>
        {ayarAcik && <Ayarlar yalnizModel ayar={ayar} degistir={(a) => { setAyar(a); ayarSakla(a); }} kapat={() => setAyarAcik(false)} />}
      </main>
    );
  return (
    <main className="calisma tek">
      <BelgeGorunumu b={k} sonuc={s} degistir={(d) => setK({ ...k, ...d })} sabitTarih kararYok />
      <div className="gonder-serit">
        <div>
          {k.asama === 'hazir' && <p>{o.disi ? 'Bu form EK-1 değil, gönderilemez.' : o.yanlis ? `${o.yanlis} madde yanlış. Düzeltmeden gönderirsen komisyon geri çevirebilir.` : o.kontrol ? `${o.kontrol} maddeyi okuyamadık, belgeyle karşılaştır.` : 'Form göndermeye hazır.'}</p>}
          {k.asama === 'hazir' && !o.disi && (o.yanlis + o.kontrol > 0 || itiraz) && <button className="baglanti" onClick={() => setItirazAcik(true)}>{itiraz ? 'Komisyona açıklaman eklendi, düzenle' : 'Sonuç yanlış mı? Komisyona açıklama yaz'}</button>}
          {k.asama === 'hazir' && !o.disi && <SahteBeyani deger={sahte} degistir={setSahte} />}
        </div>
        <div className="dugmeler"><button className="dugme" onClick={() => { sira.current++; setK(null); setSahte(false); setItiraz(''); }}>Başka dosya seç</button>{k.asama === 'hazir' && !o.disi && <button className="dugme ana" disabled={mesgul || (durum.demo && !sahte)} onClick={gonder}>{o.yanlis && !itiraz ? 'Yine de gönder' : 'Komisyona gönder'}</button>}</div>
      </div>
      {itirazAcik && <Pencere baslik="Komisyona açıklama" kapat={() => setItirazAcik(false)}><form className="alanlar" onSubmit={(e) => { e.preventDefault(); setItirazAcik(false); }}><label>Hangi madde yanlış değerlendirildi, belgede ne yazıyor?<textarea rows={5} maxLength={1000} value={itiraz} onChange={(e) => setItiraz(e.target.value)} placeholder="Örnek: 19. maddede kaşe yok diyor ama imza kutusunda soluk mavi kaşe var." /></label><p>Açıklaman başvurunla birlikte gider, komisyon belgeye elle bakar.</p><button className="dugme ana">Tamam</button></form></Pencere>}
    </main>
  );
}

function BildirimAyari({ kapat }: { kapat: () => void }) {
  const { durum, yenile, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const k = durum.kullanici!;
  const [e, setE] = useState(k.epostaBildirim);
  const [t, setT] = useState(k.telegram ?? '');
  const [eski, setEski] = useState(''), [yeni, setYeni] = useState('');
  return (
    <Pencere baslik="Bildirim ayarları" kapat={kapat}>
      <form className="alanlar" onSubmit={(x) => { x.preventDefault(); void calistir(async () => { await api('/profil', 'PUT', { epostaBildirim: e, telegram: t }); await yenile(); bildir('Ayarlar kaydedildi.'); }); }}>
        <p>Bildirimler her zaman bu sitede görünür.</p>
        <label className="secenek"><input type="checkbox" checked={e} onChange={(x) => setE(x.target.checked)} /><span><strong>E-posta</strong> {k.eposta}{!durum.kanallar.eposta && ' (e-posta sunucusu henüz bağlı değil)'}</span></label>
        <label>Telegram sohbet numarası<input value={t} onChange={(x) => setT(x.target.value)} inputMode="numeric" disabled={!durum.kanallar.telegram} placeholder={durum.kanallar.telegram ? 'Botun sana verdiği numara' : 'Telegram botu henüz bağlı değil'} /></label>
        <button className="dugme ana" disabled={mesgul}>Kaydet</button>
      </form>
      {!durum.demo && (
        <form className="alanlar" onSubmit={(x) => { x.preventDefault(); void calistir(async () => { await api('/parola', 'POST', { eski, yeni }); setEski(''); setYeni(''); bildir('Parolan değişti.'); }); }}>
          <h3>Parola</h3>
          <label>Şimdiki parola<input type="password" value={eski} onChange={(x) => setEski(x.target.value)} autoComplete="current-password" required /></label>
          <label>Yeni parola<input type="password" value={yeni} onChange={(x) => setYeni(x.target.value)} autoComplete="new-password" minLength={10} required /></label>
          <button className="dugme" disabled={mesgul}>Parolayı değiştir</button>
        </form>
      )}
    </Pencere>
  );
}
