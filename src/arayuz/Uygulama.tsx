import { useCallback, useEffect, useRef, useState } from 'react';
import { KURALLAR } from '../denetim/kurallar';
import type { ModelAyari } from '../okuma/model';
import { Ayarlar } from './Ayarlar';
import { BelgeGorunumu } from './BelgeGorunumu';
import { type BelgeKaydi, bugun, csvYap, ozetle, sonuclar } from './durum';
import { Kurallar } from './Kurallar';

const ORNEKLER = [
  { dosya: 'ornek-1-sorunsuz.pdf', ad: 'Sorunsuz form', not: 'Taranmış, ıslak imzalı' },
  { dosya: 'ornek-2-yapistirma-kase.pdf', ad: 'Yapıştırma kaşe', not: 'Kaşe ve imza resim olarak eklenmiş' },
  { dosya: 'ornek-3-tarih-hatali.pdf', ad: 'Hatalı tarihler', not: '25 iş günü, eksik imza' },
  { dosya: 'ornek-5-el-yazisi.pdf', ad: 'El yazısı form', not: 'Firma kısmı kalemle doldurulmuş' },
  { dosya: 'ornek-4-donem-ici.pdf', ad: 'Yanlış form', not: 'EK-1A dönem içi staj formu' },
];
const EN_BUYUK = 25 * 1024 * 1024;
const VARSAYILAN: ModelAyari = { acik: false, adres: 'http://localhost:11434', model: '' };

function ayarOku(): { teslimGunu: number; model: ModelAyari } {
  try {
    const a = JSON.parse(localStorage.getItem('ek1-ayar') ?? '{}');
    return { teslimGunu: a.teslimGunu === 10 ? 10 : 20, model: { ...VARSAYILAN, ...a.model } };
  } catch {
    return { teslimGunu: 20, model: VARSAYILAN };
  }
}

export function Uygulama() {
  const [sayfa, setSayfa] = useState<'denetle' | 'kurallar'>('denetle');
  const [ayar, setAyar] = useState(ayarOku);
  const [ayarAcik, setAyarAcik] = useState(false);
  const [belgeler, setBelgeler] = useState<BelgeKaydi[]>([]);
  const [secili, setSecili] = useState<string | null>(null);
  const [uzerinde, setUzerinde] = useState(false);
  const girdi = useRef<HTMLInputElement>(null);
  const calisiyor = useRef(false);
  const ayarRef = useRef(ayar);
  ayarRef.current = ayar;

  useEffect(() => {
    try { localStorage.setItem('ek1-ayar', JSON.stringify(ayar)); } catch { /* Depolama kapalıysa ayar yalnızca bu oturumda geçerli. */ }
  }, [ayar]);

  const degistir = useCallback((id: string, d: Partial<BelgeKaydi>) => setBelgeler((l) => l.map((b) => (b.id === id ? { ...b, ...d } : b))), []);

  // Belgeler sırayla okunur; aynı anda birden çok sayfa belleği zorlar.
  useEffect(() => {
    const b = belgeler.find((x) => x.asama === 'bekliyor');
    if (!b || calisiyor.current) return;
    calisiyor.current = true;
    degistir(b.id, { asama: 'okunuyor' });
    (async () => {
      const ilerle = (oran: number, adim: string) => degistir(b.id, { oran, adim });
      try {
        const { belgeOku } = await import('../okuma/oku');
        let okuma = await belgeOku(b.dosya, ilerle);
        const m = ayarRef.current.model;
        if (m.acik && m.model && okuma.tarama) {
          try {
            const { modelleOku } = await import('../okuma/model');
            okuma = await modelleOku(okuma, m, ilerle);
          } catch {
            okuma.uyarilar.push('Yerel modele ulaşılamadı; sonuç onsuz üretildi. Ayarlardan bağlantıyı kontrol et.');
          }
        }
        const blob = await new Promise<Blob | null>((r) => okuma.tuval.toBlob(r, 'image/jpeg', 0.85));
        // Tuval artık gerekmiyor, belleği bırak.
        okuma.tuval.width = okuma.tuval.height = 0;
        degistir(b.id, { asama: 'hazir', okuma, gorsel: blob ? URL.createObjectURL(blob) : undefined });
      } catch (e) {
        const ad = (e as Error)?.name;
        degistir(b.id, {
          asama: 'hata',
          hata: ad === 'PasswordException' ? 'PDF parola korumalı. Parolasını kaldırıp yeniden yükle.' : ad === 'InvalidPDFException' ? 'Dosya bozuk ya da geçerli bir PDF değil.' : 'Dosya okunamadı. PDF, JPG ya da PNG olduğundan emin ol ve yeniden dene.',
        });
        console.error(e);
      } finally {
        calisiyor.current = false;
        setBelgeler((l) => [...l]);
      }
    })();
  }, [belgeler, degistir]);

  const ekle = (dosyalar: File[], tarih = bugun()) => {
    const yeni = dosyalar.map<BelgeKaydi>((f) => {
      const tur = /\.(pdf|jpe?g|png|webp)$/i.test(f.name);
      const hata = !tur ? 'Bu dosya türü okunamıyor. PDF, JPG ya da PNG yükle.' : f.size > EN_BUYUK ? 'Dosya 25 MB sınırını aşıyor.' : undefined;
      return { id: crypto.randomUUID(), ad: f.name, dosya: f, asama: hata ? 'hata' : 'bekliyor', hata, oran: 0, adim: 'Sırada', yuklemeTarihi: tarih, duzeltmeler: {}, kararlar: {} };
    });
    if (!yeni.length) return;
    setBelgeler((l) => [...l, ...yeni]);
    setSecili(yeni[0].id);
    setSayfa('denetle');
  };

  const ornekAc = async (ad: string) => {
    const r = await fetch(`${import.meta.env.BASE_URL}ornekler/${ad}`);
    ekle([new File([await r.blob()], ad)], '2026-07-10');
  };

  const kaldir = (id: string) => {
    const g = belgeler.find((b) => b.id === id)?.gorsel;
    if (g) URL.revokeObjectURL(g);
    const kalan = belgeler.filter((b) => b.id !== id);
    setBelgeler(kalan);
    if (secili === id) setSecili(kalan[0]?.id ?? null);
  };

  const csvIndir = () => {
    const satir = [['Belge', 'Yükleme tarihi', 'Madde', 'Konu', 'Karar', 'Kontrol gerekli', 'Elle karar', 'Gerekçe']];
    for (const b of belgeler.filter((x) => x.asama === 'hazir'))
      for (const s of sonuclar(b, belgeler, ayar.teslimGunu)) {
        const k = KURALLAR.find((x) => x.no === s.no)!;
        satir.push([b.ad, b.yuklemeTarihi, String(s.no), k.ad, { dogru: 'doğru', yanlis: 'yanlış', kapsamdisi: 'kapsam dışı' }[s.karar], s.emin ? 'hayır' : 'evet', s.elle ? 'evet' : 'hayır', s.gerekce]);
      }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csvYap(satir)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'ek1-denetim-sonuclari.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const b = belgeler.find((x) => x.id === secili);
  const birak = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setUzerinde(true); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUzerinde(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setUzerinde(false); ekle([...e.dataTransfer.files]); },
  };

  return (
    <div className="uygulama" {...birak}>
      <header className="ust">
        <button className="marka" onClick={() => setSayfa('denetle')}>EK-1 Denetim</button>
        <nav>
          <button aria-current={sayfa === 'denetle' ? 'page' : undefined} onClick={() => setSayfa('denetle')}>Belgeler</button>
          <button aria-current={sayfa === 'kurallar' ? 'page' : undefined} onClick={() => setSayfa('kurallar')}>Kurallar</button>
          <button onClick={() => setAyarAcik(true)}>Ayarlar</button>
        </nav>
      </header>

      <input ref={girdi} type="file" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => { ekle([...(e.target.files ?? [])]); e.target.value = ''; }} />

      {sayfa === 'kurallar' ? <Kurallar /> : belgeler.length === 0 ? (
        <main className="giris">
          <h1>Staj kabul formunu göndermeden önce denetle</h1>
          <p className="alt">EK-1 yaz stajı formunu staj komisyonunun 25 maddesine göre inceler, her kararın gerekçesini ve nasıl düzelteceğini yazar.</p>
          <button className={`birak ${uzerinde ? 'uzerinde' : ''}`} onClick={() => girdi.current?.click()}>
            <span className="birak-baslik">Formu buraya bırak ya da dosya seç</span>
            <span>PDF, JPG veya PNG. Birden çok belge seçebilirsin.</span>
          </button>
          <p className="gizlilik">Belge bilgisayarından çıkmaz. Okuma ve denetim bu tarayıcıda yapılır, hiçbir sunucuya gönderilmez.</p>
          <section className="ornekler">
            <h2>Belgen yoksa bir örnekle dene</h2>
            <ul>
              {ORNEKLER.map((o) => (
                <li key={o.dosya}><button onClick={() => ornekAc(o.dosya)}><strong>{o.ad}</strong><span>{o.not}</span></button></li>
              ))}
            </ul>
          </section>
        </main>
      ) : (
        <main className={`calisma ${uzerinde ? 'uzerinde' : ''}`}>
          <aside className="liste" aria-label="Yüklenen belgeler">
            <ul>
              {belgeler.map((x) => {
                const o = ozetle(sonuclar(x, belgeler, ayar.teslimGunu));
                return (
                  <li key={x.id} className={x.id === secili ? 'secili' : ''}>
                    <button onClick={() => setSecili(x.id)} aria-current={x.id === secili ? 'true' : undefined}>
                      <span className="dosya-ad" title={x.ad}>{x.ad}</span>
                      <span className="dosya-durum">
                        {x.asama === 'hata' ? 'Okunamadı' : x.asama !== 'hazir' ? x.adim : o.disi ? 'Kapsam dışı' : `${o.yanlis} yanlış, ${o.kontrol} kontrol`}
                      </span>
                      {x.asama === 'okunuyor' && <progress max={1} value={x.oran} />}
                    </button>
                    <button className="kaldir" aria-label={`${x.ad} belgesini kaldır`} onClick={() => kaldir(x.id)}>×</button>
                  </li>
                );
              })}
            </ul>
            <div className="liste-alt">
              <button className="dugme" onClick={() => girdi.current?.click()}>Belge ekle</button>
              <button className="dugme" onClick={csvIndir} disabled={!belgeler.some((x) => x.asama === 'hazir')}>Sonuçları indir (CSV)</button>
            </div>
          </aside>
          {b && <BelgeGorunumu key={b.id} b={b} sonuc={sonuclar(b, belgeler, ayar.teslimGunu)} degistir={(d) => degistir(b.id, d)} />}
        </main>
      )}
      {ayarAcik && <Ayarlar ayar={ayar} degistir={setAyar} kapat={() => setAyarAcik(false)} />}
    </div>
  );
}
