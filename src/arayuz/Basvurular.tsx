import { useEffect, useRef, useState } from 'react';
import { KURALLAR } from '../denetim/kurallar';
import { type Basvuru, type GenelAyar, type Gonderim, sorunsuz } from '../ortak/tipler';
import { api, dosyaYolu, git, stajAdi, tarihYaz, useIslem, useOrtam, useVeri } from './api';
import { Ayarlar } from './Ayarlar';
import { BelgeGorunumu } from './BelgeGorunumu';
import { type BelgeKaydi, type GorunenSonuc, sonuclar } from './durum';
import { ayarOku, ayarSakla, hataMetni, okut } from './okut';
import { Bos, DenetimEtiketi, Etiket, Pencere } from './Parca';
import type { KayitProps } from './Yonetim';

const SEKME = [
  ['bekleyen', 'Bekleyen', (b: Basvuru) => b.durum === 'inceleniyor'],
  ['buro', 'Büroya gidecek', (b: Basvuru) => b.durum === 'onaylandi' && !b.buroya],
  ['duzeltme', 'Düzeltmede', (b: Basvuru) => b.durum === 'duzeltme' || b.durum === 'reddedildi'],
  ['hepsi', 'Tümü', () => true],
] as const;

async function belgeAl(b: Basvuru): Promise<File> {
  const r = await fetch(dosyaYolu(b.dosya));
  if (!r.ok) throw new Error('Belge indirilemedi.');
  return new File([await r.blob()], b.dosyaAdi, { type: r.headers.get('Content-Type') ?? '' });
}

export function Basvurular({ liste, guncelle, yenile, secili }: KayitProps & { secili: number | null }) {
  const b = secili === null ? undefined : liste.find((x) => x.id === secili);
  if (b) return <BasvuruDetay key={b.id} b={b} guncelle={guncelle} liste={liste} />;
  return <Liste liste={liste} guncelle={guncelle} yenile={yenile} />;
}

function Liste({ liste, guncelle, yenile }: KayitProps) {
  const { bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [sekme, setSekme] = useState<string>('bekleyen');
  const [ara, setAra] = useState('');
  const [secim, setSecim] = useState<Set<number>>(new Set());
  const [ilerleme, setIlerleme] = useState<{ n: number; toplam: number; ad: string } | null>(null);
  const [buro, setBuro] = useState(false);
  const dur = useRef(false);
  useEffect(() => () => { dur.current = true; }, []);

  const q = ara.toLocaleLowerCase('tr').trim();
  const goster = liste.filter(SEKME.find(([k]) => k === sekme)![2]).filter((b) => !q || `${b.ogrenci.ad} ${b.ogrenci.no} ${b.firma}`.toLocaleLowerCase('tr').includes(q));
  const secilen = goster.filter((b) => secim.has(b.id));
  const temiz = goster.filter(sorunsuz);
  const dogrulanmamis = goster.filter((b) => b.durum === 'inceleniyor' && !b.dogrulandi);
  const sec = (id: number) => setSecim((s) => { const y = new Set(s); if (!y.delete(id)) y.add(id); return y; });

  const denetle = () => calistir(async () => {
    dur.current = false;
    const l = secilen.filter((b) => b.durum === 'inceleniyor').length ? secilen.filter((b) => b.durum === 'inceleniyor') : dogrulanmamis;
    let hata = 0;
    for (const [n, b] of l.entries()) {
      if (dur.current) break;
      setIlerleme({ n, toplam: l.length, ad: b.ogrenci.ad });
      try {
        const { okuma, gorsel } = await okut(await belgeAl(b), ayarOku().model, () => {});
        if (gorsel) URL.revokeObjectURL(gorsel);
        guncelle(await api<Basvuru>(`/basvurular/${b.id}/denetim`, 'PUT', { belge: okuma.belge, ozetler: okuma.ozetler, duzeltmeler: {}, kararlar: {} }));
      } catch (e) { console.error(e); hata++; }
    }
    setIlerleme(null);
    if (hata) throw new Error(`${hata} belge okunamadı. Başvuruyu açıp belgeye bak.`);
    if (!dur.current) bildir(`${l.length} başvuru yeniden denetlendi.`);
  });
  const onayla = () => calistir(async () => {
    const r = await api<{ adet: number }>('/basvurular/karar', 'POST', { idler: secilen.map((b) => b.id), karar: 'onaylandi', toplu: true });
    setSecim(new Set());
    await yenile();
    bildir(`${r.adet} başvuru onaylandı, öğrencilere bildirim gitti.`);
  });
  const hepsiTemiz = secilen.length > 0 && secilen.every(sorunsuz);

  return (
    <main className="sayfa">
      <div className="sayfa-ust"><div><h1>Başvurular</h1><p className="alt">Belgeler bu bilgisayarda yeniden okunur, dışarıya gönderilmez. Toplu onaya yalnızca yeniden denetlenmiş ve sorunsuz başvurular girer.</p></div><button className="dugme" onClick={() => setBuro(true)}>Büroya gönderilenler</button></div>
      <div className="arac-serit">
        <div className="suzgec" role="group" aria-label="Duruma göre süz">{SEKME.map(([k, ad, f]) => <button key={k} aria-pressed={sekme === k} onClick={() => { setSekme(k); setSecim(new Set()); }}>{ad} <b>{liste.filter(f).length}</b></button>)}</div>
        <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad, numara ya da firma ara" aria-label="Başvurularda ara" />
      </div>
      {(sekme === 'bekleyen' || sekme === 'buro') && goster.length > 0 && (
        <div className="eylem-serit">
          {ilerleme ? <><p role="status">{ilerleme.n + 1} / {ilerleme.toplam} denetleniyor: {ilerleme.ad}</p><progress max={ilerleme.toplam} value={ilerleme.n} /><button className="dugme" onClick={() => { dur.current = true; }}>Durdur</button></> : sekme === 'bekleyen' ? (
            <>
              <button className="dugme" disabled={!temiz.length} onClick={() => setSecim(new Set(temiz.map((b) => b.id)))}>Sorunsuzları seç ({temiz.length})</button>
              <button className="dugme" disabled={mesgul || (!dogrulanmamis.length && !secilen.length)} onClick={denetle}>{secilen.length ? `Seçilenleri yeniden denetle (${secilen.length})` : `Bekleyenleri yeniden denetle (${dogrulanmamis.length})`}</button>
              <button className="dugme ana" disabled={mesgul || !hepsiTemiz} onClick={onayla}>Seçilenleri onayla{secilen.length ? ` (${secilen.length})` : ''}</button>
              {secilen.length > 0 && !hepsiTemiz && <p>Seçimde sorunlu ya da yeniden denetlenmemiş başvuru var, onları tek tek aç.</p>}
            </>
          ) : <><button className="dugme" onClick={() => setSecim(new Set(goster.map((b) => b.id)))}>Tümünü seç ({goster.length})</button><button className="dugme ana" disabled={!secilen.length} onClick={() => setBuro(true)}>Tek Excel ile büroya gönder{secilen.length ? ` (${secilen.length})` : ''}</button></>}
        </div>
      )}
      {goster.length === 0 ? <Bos>{q ? 'Aramana uyan başvuru yok.' : sekme === 'bekleyen' ? 'Bekleyen başvuru kalmadı.' : sekme === 'buro' ? 'Büroya gönderilecek onaylı başvuru yok.' : 'Bu bölümde başvuru yok.'}</Bos> : (
        <div className="tablo"><table className="kayitlar">
          <thead><tr>{sekme !== 'hepsi' && sekme !== 'duzeltme' && <th className="dar"><span className="gizli">Seç</span></th>}<th>Öğrenci</th><th>Staj</th><th>Tarihler</th><th>Denetim</th><th>Durum</th><th><span className="gizli">İşlem</span></th></tr></thead>
          <tbody>{goster.map((b) => (
            <tr key={b.id} className={secim.has(b.id) ? 'secili' : ''}>
              {sekme !== 'hepsi' && sekme !== 'duzeltme' && <td><input type="checkbox" checked={secim.has(b.id)} onChange={() => sec(b.id)} aria-label={`${b.ogrenci.ad} başvurusunu seç`} /></td>}
              <td><strong>{b.ogrenci.ad}</strong><small>{b.ogrenci.no}</small></td>
              <td>{stajAdi(b.staj)}<small>{b.firma || 'Firma okunamadı'}</small></td>
              <td>{tarihYaz(b.baslama)}<small>{tarihYaz(b.bitis)}</small></td>
              <td><DenetimEtiketi b={b} />{!b.dogrulandi && <small>Öğrencinin ön denetimi</small>}{b.itiraz && <small>Öğrenci açıklama yazdı</small>}</td>
              <td><Etiket d={b.durum} />{b.buroya && <small>Büroya gitti</small>}</td>
              <td><a className="dugme" href={`#/basvuru/${b.id}`} aria-label={`${b.ogrenci.ad} başvurusunu aç`}>Aç</a></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {buro && <Buro secilen={sekme === 'buro' ? secilen : []} kapat={() => setBuro(false)} bitti={async () => { setSecim(new Set()); await yenile(); }} />}
    </main>
  );
}

function Buro({ secilen, kapat, bitti }: { secilen: Basvuru[]; kapat: () => void; bitti: () => Promise<void> }) {
  const { bildir, durum } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const g = useVeri<Gonderim[]>('/gonderimler');
  const a = useVeri<GenelAyar>('/ayarlar');
  const [kime, setKime] = useState<string | null>(null);
  const adres = kime ?? a.veri?.buroEposta ?? '';
  const gonder = () => calistir(async () => {
    const r = await api<Gonderim>('/buro', 'POST', { idler: secilen.map((b) => b.id), kime: adres });
    await g.yenile();
    await bitti();
    if (r.durum === 'Gönderilemedi') throw new Error('E-posta gönderilemedi. Excel dosyası listede duruyor, indirip elle gönderebilirsin.');
    bildir(`${r.adet} kişilik Excel hazır. ${r.durum}.`);
  });
  return (
    <Pencere baslik="Staj bürosu" kapat={kapat} genis>
      {secilen.length > 0 && (
        <form className="alanlar" onSubmit={(e) => { e.preventDefault(); void gonder(); }}>
          <p>{secilen.length} onaylı başvuru tek Excel dosyasında toplanır: {secilen.slice(0, 4).map((b) => b.ogrenci.ad).join(', ')}{secilen.length > 4 && ` ve ${secilen.length - 4} kişi daha`}.</p>
          <label>Büronun e-postası<input type="email" required value={adres} onChange={(e) => setKime(e.target.value)} /></label>
          {!durum.kanallar.eposta && <p className="uyari">E-posta sunucusu bağlı değil. Excel hazırlanır, aşağıdan indirip kendin gönderirsin.</p>}
          <button className="dugme ana" disabled={mesgul || (!a.veri && !a.hata)}>{durum.kanallar.eposta ? 'Gönder' : 'Excel\'i hazırla'}</button>
        </form>
      )}
      <h3>Önceki gönderimler</h3>
      {!g.veri?.length ? <p>{g.hata || 'Henüz gönderim yok.'}</p> : <ul className="satirlar">{g.veri.map((x) => <li key={x.id}><span><strong>{x.adet} başvuru</strong><small>{tarihYaz(x.tarih)}, {x.kime}, {x.durum}</small></span><a className="dugme" href={dosyaYolu(x.dosya, '?indir=1')}>Excel'i indir</a></li>)}</ul>}
    </Pencere>
  );
}

const notYap = (s: GorunenSonuc[], b: Basvuru) =>
  [...b.uyarilar.map((u) => `- ${u}`), ...s.filter((x) => x.emin && x.karar === 'yanlis').map((x) => `- ${KURALLAR.find((k) => k.no === x.no)!.ad}: ${x.oneri ?? x.gerekce}`)].join('\n');

function BasvuruDetay({ b, guncelle, liste }: { b: Basvuru; guncelle: (b: Basvuru) => void; liste: Basvuru[] }) {
  const { durum, bildir } = useOrtam();
  const { mesgul, calistir } = useIslem();
  const [ayar, setAyar] = useState(ayarOku);
  const [ayarAcik, setAyarAcik] = useState(false);
  const [karar, setKarar] = useState<'duzeltme' | 'reddedildi' | null>(null);
  const [not, setNot] = useState('');
  const [degisti, setDegisti] = useState(false);
  const [k, setK] = useState<BelgeKaydi>({ id: String(b.id), ad: `${b.ogrenci.ad}, ${stajAdi(b.staj)}`, dosya: new File([], b.dosyaAdi), asama: 'okunuyor', oran: 0, adim: 'Belge açılıyor', yuklemeTarihi: b.yuklemeTarihi, duzeltmeler: b.dogrulandi ? b.denetim.duzeltmeler : {}, kararlar: b.dogrulandi ? b.denetim.kararlar : {} });
  const kayit = (x: BelgeKaydi) => api<Basvuru>(`/basvurular/${b.id}/denetim`, 'PUT', { belge: x.okuma!.belge, ozetler: x.okuma!.ozetler, duzeltmeler: x.duzeltmeler, kararlar: x.kararlar });

  useEffect(() => {
    let canli = true, adres: string | undefined;
    (async () => {
      try {
        const r = await okut(await belgeAl(b), ayar.model, (oran, adim) => canli && setK((x) => ({ ...x, oran, adim })));
        adres = r.gorsel;
        if (!canli) { if (adres) URL.revokeObjectURL(adres); return; }
        const y = { ...k, asama: 'hazir' as const, ...r };
        setK(y);
        if (!b.dogrulandi) { const g = await kayit(y); if (canli) guncelle(g); }
      } catch (e) {
        console.error(e);
        if (canli) setK((x) => ({ ...x, asama: 'hata', hata: hataMetni(e) }));
      }
    })();
    return () => { canli = false; if (adres) URL.revokeObjectURL(adres); };
    // Belge yalnızca sayfa açılırken okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const s = sonuclar(k, [k], durum.teslimGunu);
  const sonraki = () => liste.find((x) => x.id !== b.id && x.durum === 'inceleniyor');
  const ver = (kr: 'onaylandi' | 'duzeltme' | 'reddedildi', n = '') => calistir(async () => {
    if (degisti && k.okuma) await kayit(k);
    await api('/basvurular/karar', 'POST', { idler: [b.id], karar: kr, not: n });
    guncelle({ ...b, durum: kr, not: n });
    bildir({ onaylandi: 'Başvuru onaylandı.', duzeltme: 'Düzeltme isteği öğrenciye gönderildi.', reddedildi: 'Başvuru reddedildi.' }[kr]);
    const y = sonraki();
    git(y ? `basvuru/${y.id}` : 'basvurular');
  });
  const acikMi = b.durum !== 'onaylandi' || (!b.defter && !b.buroya);
  return (
    <main className="calisma tek">
      <BelgeGorunumu b={k} sonuc={s} sabitTarih degistir={(d) => { setK({ ...k, ...d }); setDegisti(true); }} ek={<>
        <p className="baslik-alt">Öğrenci no {b.ogrenci.no}. {tarihYaz(b.gonderildi)} tarihinde gönderildi. <a href={dosyaYolu(b.dosya)} target="_blank" rel="noreferrer">Belgeyi aç</a></p>
        {b.itiraz && <div className="itiraz"><strong>Öğrencinin açıklaması</strong><p>{b.itiraz}</p></div>}
        {b.uyarilar.map((u) => <p key={u} className="uyari">{u}</p>)}
        {b.durum !== 'inceleniyor' && <p className="baslik-alt"><Etiket d={b.durum} /> {b.not}</p>}
      </>} />
      <div className="gonder-serit">
        <div className="dugmeler"><a className="dugme" href="#/basvurular">Listeye dön</a><button className="dugme" onClick={() => setAyarAcik(true)}>Yerel yapay zekâ</button>{degisti && k.okuma && <button className="dugme" disabled={mesgul} onClick={() => calistir(async () => { guncelle(await kayit(k)); setDegisti(false); bildir('Düzeltmeler kaydedildi.'); })}>Düzeltmeleri kaydet</button>}</div>
        {acikMi && <div className="dugmeler">
          {b.durum !== 'onaylandi' && <button className="dugme" disabled={mesgul} onClick={() => { setNot(''); setKarar('reddedildi'); }}>Reddet</button>}
          <button className="dugme" disabled={mesgul} onClick={() => { setNot(notYap(s, b)); setKarar('duzeltme'); }}>Düzeltme iste</button>
          {b.durum !== 'onaylandi' && <button className="dugme ana" disabled={mesgul || k.asama === 'okunuyor'} onClick={() => ver('onaylandi')}>Onayla</button>}
        </div>}
      </div>
      {karar && (
        <Pencere baslik={karar === 'duzeltme' ? 'Düzeltme iste' : 'Başvuruyu reddet'} kapat={() => setKarar(null)}>
          <form className="alanlar" onSubmit={(e) => { e.preventDefault(); void ver(karar, not); }}>
            <label>Öğrenciye gidecek açıklama<textarea rows={8} required maxLength={3000} value={not} onChange={(e) => setNot(e.target.value)} /></label>
            <button className="dugme ana" disabled={mesgul}>{karar === 'duzeltme' ? 'Düzeltme isteğini gönder' : 'Reddet ve bildir'}</button>
          </form>
        </Pencere>
      )}
      {ayarAcik && <Ayarlar yalnizModel ayar={ayar} degistir={(a) => { setAyar(a); ayarSakla(a); }} kapat={() => setAyarAcik(false)} />}
    </main>
  );
}
