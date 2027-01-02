import { type ReactNode, useEffect, useState } from 'react';
import { BILGILER } from '../ortak/bilgiler';
import { Kurallar } from './Kurallar';

const SEKMELER = [['surec', 'Staj adımları'], ['belgeler', 'Belgeler'], ['sorular', 'Sık sorulanlar'], ['kurallar', '25 denetim kuralı'], ['veriler', 'Veriler ve yapay zekâ']] as const;

export function Rehber({ sayfa, sunucu, basvur }: { sayfa: string; sunucu: boolean; basvur?: string }) {
  const s = SEKMELER.find(([k]) => k === sayfa)?.[0] ?? 'surec';
  return (
    <main className="sayfa rehber">
      <nav aria-label="Rehber bölümleri">{SEKMELER.map(([k, ad]) => <a key={k} href={`#/rehber/${k}`} aria-current={s === k ? 'page' : undefined}>{ad}</a>)}</nav>
      <div className="rehber-ic">{s === 'surec' ? <Surec /> : s === 'belgeler' ? <Belgeler basvur={basvur} /> : s === 'sorular' ? <Sorular sunucu={sunucu} /> : s === 'kurallar' ? <Kurallar /> : <Veriler />}</div>
    </main>
  );
}

const EVRE: [string, [string, string, ReactNode][]][] = [
  ['Stajdan önce', [
    ['İşyerini bul', 'Sen', 'Yazılım ya da donanım alanında çalışan, sorumlu mühendisi olan bir yer seç. Uygunluğa komisyon karar verir.'],
    ['EK-1 formunu doldur', 'Sen ve işyeri', <><a href="#/rehber/belgeler">Belgeler</a> sayfasındaki KDYS.FR.0296 numaralı formu kullan. Kaşe ve imzalar ıslak olmalı. Başlangıç ve bitişi <a href="#/takvim">takvimden hesapla</a>.</>],
    ['EK-3 tablosunu doldur', 'Sen', 'Ücret alsan da almasan da "Öğrenci Bilgileri" bölümünü doldur. "İşletme Bilgileri" yalnızca ücretli stajdan yararlanmak isteyenler içindir.'],
    ['Formu denetle ve gönder', 'Sen', 'Yaz stajı başvuruları 1 Haziran – 15 Temmuz arasındadır. Form, stajdan yeterince önce yüklenmelidir.'],
    ['Onayı bekle', 'Komisyon', 'Düzeltme istenirse gerekçesi bildirim olarak gelir. Onaydan sonra formun aslını bölüm sekreterliğine teslim et.'],
    ['Sigortanı kontrol et', 'Fakülte ve sen', 'Stajdan 3 gün önce e-Devlet\'te "4A İşe Giriş Çıkış" kaydına bak. Kayıt yoksa staja başlama.'],
  ]],
  ['Staj sırasında', [
    ['Defterini her gün yaz', 'Sen', 'Her iş gününe en az bir sayfa ayır. Her sayfada tarih, konu, kaşe ve imza bulunsun.'],
    ['Değişikliği hemen bildir', 'Sen', 'Sağlık raporunu aynı gün gönder. Tarih ya da firma değişikliği için en az 5 gün önce dilekçe ver.'],
  ]],
  ['Stajdan sonra', [
    ['Defteri tek PDF olarak yükle', 'Sen', 'Hatalı sayfa varsa yalnızca o sayfa yeniden istenir. 2026 yazı için belgelerin son günü 30 Ekim 2026 Cuma.'],
    ['Sicil fişi zarfını teslim et', 'İşyeri ve sen', 'İşyeri doldurur, zarfı kapatıp kaşeler. Zarfı açmadan, defterden sonra elden teslim et.'],
    ['Notun OBS\'ye girilsin', 'Danışman', 'Belgelerin tamamlanınca danışmanın notu girer, sana bildirim gelir.'],
  ]],
];
const HATALAR = ['15 Temmuz ve 30 Ağustos gibi tatilleri iş günü saymak', 'Kaşe ya da imzayı resim olarak yapıştırmak', 'Formun başlık kutusundaki revizyon bilgilerini değiştirmek', 'Yaz stajı için EK-1 yerine dönem içi formu olan EK-1A\'yı doldurmak', 'Firma e-postasını ya da mühendis sayısını boş bırakmak', 'Sicil fişi zarfını yalnızca imzalatıp kaşeletmemek'];

function Surec() {
  return (
    <>
      <h1>Nasıl staj yaparım?</h1>
      <p className="alt">Ayrıntısını merak edersen <a href={EL_KITABI} target="_blank" rel="noreferrer">staj el kitabına</a> ve <a href={YONERGE} target="_blank" rel="noreferrer">staj yönergesine</a> bak.</p>
      {EVRE.map(([ad, l]) => <section key={ad} className="evre"><h2>{ad}</h2><div>{l.map(([b, kim, m]) => <article key={b}><h3>{b}</h3><p>{m}</p><small>{kim}</small></article>)}</div></section>)}
      <section className="kart"><h2>Formu geri çeviren hatalar</h2><ul>{HATALAR.map((h) => <li key={h}>{h}</li>)}</ul><p><a href="#/denetle">Formunu göndermeden denetle</a></p></section>
    </>
  );
}

const Y = 'https://baunwebapi.balikesir.edu.tr/uploads/';
export const EL_KITABI = `${Y}1777569601865.pdf`, YONERGE = `${Y}1737451478850.pdf`;
/** Üniversitenin yayımladığı formların kopyası; başka siteye gitmeden inmesi için burada durur. Kabul formu için geçerli numara 0296'dır. */
const B = './belgeler/', EK2 = `${B}EK-2-issizlik-fonu-katkisi-bilgi-formu.pdf`;
const BELGE: [string, [string, string, string][]][] = [
  ['Başvuru', [
    ['EK-1, yaz stajı kabul formu', 'Yaz stajı yapan herkes. Doküman no: KDYS.FR.0296', `${B}EK-1-yaz-staji-kabul-formu.pdf`],
    ['EK-1A, dönem içi kabul formu', 'Dönem içinde staj yapanlar. Doküman no: KDYS.FR.0297', `${B}EK-1A-donem-ici-staj-kabul-formu.pdf`],
    ['EK-3, öğrenci ve staj bilgileri tablosu', 'Herkes doldurur. "İşletme Bilgileri" bölümü yalnızca ücretli stajdan yararlanmak isteyenler içindir.', `${Y}1777461457664.xlsx`],
    ['Staj zorunluluk belgesi', 'İşyeri stajın zorunlu olduğunu gösteren yazı isterse', `${Y}1737451599930.pdf`],
  ]],
  ['Yalnızca ücretli staj', [
    ['EK-2, işsizlik fonu katkısı bilgi formu', 'Ücret alıyorsan. Doküman no: KDYS.FR.0298, revizyon 01', EK2],
  ]],
  ['Staj bitince', [
    ['Staj defteri kapağı', 'Defterin ilk sayfası', `${Y}1737451725959.docx`],
    ['Staj defteri sayfası', 'Her iş günü için çoğaltılır', `${Y}1737451849741.docx`],
    ['Staj sicil fişi', 'İşyeri doldurur, kapalı zarfla teslim edilir', `${Y}1737451671710.docx`],
  ]],
  ['Kitapçık ve yönerge', [
    ['Staj el kitabı', 'Bölümün hazırladığı rehber', EL_KITABI],
    ['Staj yönergesi', 'Fakültenin staj kuralları', YONERGE],
  ]],
];
function Belgeler({ basvur }: { basvur?: string }) {
  return (
    <>
      <h1>Doldurman gereken belgeler</h1>
      <p className="alt">Belgeler üniversitenin yayımladığı sürümlerdir. Kabul formunu başka yerden alma, farklı numaralı form geri çevrilir.</p>
      <div className="yonlendir"><p>Formunu doldurduysan göndermeden önce denetle.</p><div className="dugmeler"><a className="dugme ana" href="#/denetle">Formu denetle</a>{basvur && <a className="dugme" href={basvur}>Başvuru yap</a>}</div></div>
      {BELGE.map(([ad, l]) => <section key={ad}><h2>{ad}</h2><ul className="satirlar kart">{l.map(([b, m, u]) => { const eylem = u.startsWith('http') && u.endsWith('.pdf') ? 'Görüntüle' : 'İndir'; return <li key={b}><span><strong>{b}</strong><small>{m}</small></span><a className="dugme" href={u} {...(u.startsWith(B) ? { download: '' } : { target: '_blank', rel: 'noreferrer' })} aria-label={`${b}: ${eylem}`}>{eylem}</a></li>; })}</ul></section>)}
    </>
  );
}

const KONU: [string, RegExp][] = [
  ['Defter ve sicil fişi', /defter|sicil|zarf|vlog/i],
  ['Sigorta ve ücret', /sgk|sigorta|ücret|ek-2/i],
  ['Form ve imza', /form|imza|kaşe|belgenin aslı/i],
  ['Tarih ve süre', /kaç gün|tarih|ne zaman|cumartesi|arife|hangi gün|20 günden|bütünleme|sınıf/i],
  ['İşyeri', /işyeri|firma|yurt dışı/i],
  ['Diğer', /./],
];
interface SoruYanit { soru: string; yanit: string; kaynak: string }
function Sorular({ sunucu }: { sunucu: boolean }) {
  const [l, setL] = useState<SoruYanit[]>(() => BILGILER.map(([soru, yanit, kaynak]) => ({ soru, yanit, kaynak })));
  const [ara, setAra] = useState('');
  useEffect(() => { if (sunucu) fetch('./api/sss').then((r) => (r.ok ? r.json() : null)).then((v) => v && setL(v)).catch(() => {}); }, [sunucu]);
  const q = ara.toLocaleLowerCase('tr').trim();
  const uyan = l.filter((x) => !q || `${x.soru} ${x.yanit}`.toLocaleLowerCase('tr').includes(q));
  const grup = KONU.map(([ad], i) => [ad, uyan.filter((x) => KONU.findIndex(([, r]) => r.test(x.soru)) === i)] as const).filter(([, x]) => x.length);
  return (
    <>
      <h1>Sık sorulanlar</h1>
      <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Sorularda ara" aria-label="Sorularda ara" />
      {!grup.length && <p>Aramana uyan soru yok.{sunucu && ' '}{sunucu && <a href="#/sor">Asistana sorarsan</a>}{sunucu && ' soruyu komisyona iletir.'}</p>}
      {grup.map(([ad, x]) => <section key={ad}><h2>{ad}</h2><div className="kart sss">{x.map((s) => <details key={s.soru} open={!!q && uyan.length < 4}><summary>{s.soru}</summary><p>{s.yanit}</p><small>Kaynak: {s.kaynak}</small></details>)}</div></section>)}
    </>
  );
}

function Veriler() {
  return (
    <>
      <h1>Veriler ve yapay zekâ</h1>
      <p className="alt">Bu sayfa sitenin nasıl çalıştığını anlatır. Ders projesidir, üniversitenin resmî aydınlatma metni değildir.</p>
      <section className="kart"><h2>Belgeni kim okur?</h2><p>Formu ve defteri tarayıcındaki yazı tanıma modeli okur. Belgen dışarıdaki bir yapay zekâ servisine gönderilmez. Hızlı denetimde belge bilgisayarından hiç çıkmaz, başvuruda ise bu sitenin veritabanına kaydedilir.</p></section>
      <section className="kart"><h2>Kararı kim verir?</h2><p>Yazıyı model okur. 25 maddenin kararını yazılı kurallar verir, aynı belge aynı sonucu alır. Sistem emin olamadığı maddeyi "Kontrol et" diye işaretler. Başvuruyu onaylayan ya da geri çeviren her zaman komisyondur. Bir sonuca katılmıyorsan başvuruyu gönderirken açıklama yazabilirsin.</p></section>
      <section className="kart"><h2>Hangi bilgiler saklanır?</h2><ul><li>Hesabın: ad, e-posta, öğrenci numarası</li><li>Yüklediğin form, defter ve bunlardan okunan bilgiler</li><li>Komisyonun eklediği sicil fişi, notlar ve kararlar</li><li>Asistana yazdığın sorular</li><li>Komisyonun yaptığı işlemlerin günlüğü</li></ul></section>
      <section className="kart"><h2>Kim görebilir?</h2><p>Başvurunu sen ve komisyon görür. Danışman yalnızca adını, numaranı, stajını ve tarihlerini görür. Sicil fişi öğrenciye açılmaz. Büroya giden Excel'de başvuru bilgilerin yer alır.</p></section>
      <section className="kart"><h2>Asistan nasıl yanıt verir?</h2><p>İnsan değildir ve kendi cümlelerini üretmez. Hazır yanıtlarda arar, tarihleri akademik takvimden hesaplar. Bilmediği soruyu komisyona iletir.</p></section>
    </>
  );
}
