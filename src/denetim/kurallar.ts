import type { AlanId, Ayarlar, Belge, Iz, Karar, Sonuc } from './turler';
import {
  adSorunu, bos, cepGecerli, epostaBul, epostaGecerli, evetHayir, kucuk, muhendisAlani, sayiBul, tcGecerli,
  telefonGecerli, telefonlar, telSade, yetkiliAdSorunu,
} from './bicim';
import { isodan, tarihCoz, yaz, yil } from './tarih';
import { bitisBul, isGunuSay, YAZ_DONEMI } from './takvim';

export type Tur = 'kural' | 'model' | 'pdf';
export type Grup = 'Belge' | 'Öğrencinin' | 'Staj yapılan yerin' | 'İşveren veya yetkilinin' | 'Öğrencinin onayı' | 'Form ve tarihler';

export interface Kural {
  no: number;
  grup: Grup;
  ad: string;
  soru: string;
  tur: Tur;
  /** Kararın dayandığı alanlar; okuma güveni düşükse madde "kontrol et" olarak işaretlenir. */
  alanlar: AlanId[];
  /** Yalnızca alanın dolu olmasına bakılır; ne yazdığının net okunması gerekmez. */
  dolulukYeter?: boolean;
  denetle: (b: Belge, a: Ayarlar) => Omit<Sonuc, 'no'>;
}

/** Bu eşiğin altındaki okumalarda kararı insan doğrulamalı. */
export const GUVEN_ESIGI = 0.75;

type S = Omit<Sonuc, 'no'>;
const sonuc = (karar: Karar, gerekce: string, oneri?: string, emin = true): S => ({ karar, emin, gerekce, oneri });
const dogru = (g: string, emin = true) => sonuc('dogru', g, undefined, emin);
const yanlis = (g: string, o?: string, emin = true) => sonuc('yanlis', g, o, emin);

const al = (b: Belge, id: AlanId) => (b.alanlar[id]?.deger ?? '').trim();
const tirnak = (s: string) => `"${s.replace(/\s+/g, ' ')}"`;

const doluMu = (id: AlanId, ad: string, oneri: string) => (b: Belge): S => {
  const v = al(b, id);
  const a = b.alanlar[id];
  if (a?.dolu && (bos(v) || a.guven < GUVEN_ESIGI)) return dogru(bos(v) ? 'Alan elle ya da kaşeyle doldurulmuş.' : `Alan dolu, okunabilen: ${tirnak(v)}.`);
  return bos(v) ? yanlis(`${ad} yazılmamış.`, oneri) : dogru(`${tirnak(v)} yazılmış.`);
};

const ehMi = (id: AlanId, ad: string) => (b: Belge): S => {
  const v = al(b, id);
  if (bos(v)) return yanlis(`${ad} alanı boş.`, 'Alana E ya da H yaz.');
  return evetHayir(v)
    ? dogru(`${tirnak(v)} yazılmış.`)
    : yanlis(`${tirnak(v)} geçerli bir E/H değeri değil.`, 'Yalnızca E, H, Evet ya da Hayır yaz.');
};

/** Kaşedeki metinde geçerli bir telefon ya da e-posta var mı? */
const kasedeTel = (m: string) =>
  telefonlar(m).some(telefonGecerli) || (m.match(/[+(]?\d[\d\s().\-]{7,}\d/g) ?? []).some(telefonGecerli);
const kasedeEposta = (m: string) => epostaBul(m).some(epostaGecerli);

function izKarari(iz: Iz, ad: string, oneri: string): S {
  const iyi = iz.var && iz.islak && !iz.yapistirma;
  return iyi ? dogru(iz.aciklama, iz.emin) : yanlis(iz.aciklama || `${ad} yok.`, oneri, iz.emin);
}

export const KURALLAR: Kural[] = [
  {
    no: 0, grup: 'Belge', ad: 'Belge türü', soru: 'Belge EK-1 yaz stajı formu mu?', tur: 'model', alanlar: ['ek', 'baslik'],
    denetle(b) {
      const ek = al(b, 'ek').toLocaleUpperCase('tr').replace(/\s/g, '');
      const bas = kucuk(al(b, 'baslik'));
      const ekA = /EK-?1A/.test(ek);
      const ek1 = !ekA && /EK-?1/.test(ek);
      const donem = /dönem\s*i[çc]i|donem\s*i[çc]i/.test(bas);
      const yazS = /yaz\s*staj/.test(bas);
      if (ekA && donem) return sonuc('kapsamdisi', 'Bu, EK-1A dönem içi staj formu. Kurallar yalnızca EK-1 yaz stajı formu için geçerli.', 'Yaz stajı için EK-1 (KDYS.FR.0296) formunu kullan.');
      if ((ek1 && donem) || (ekA && yazS)) return yanlis(`Sağ üstteki ${ekA ? 'EK-1A' : 'EK-1'} ile başlıktaki "${donem ? 'Dönem İçi' : 'Yaz stajı'}" ibaresi çelişiyor.`, 'Formu Rehber > Belgeler sayfasından yeniden indir.');
      if (ek1 && yazS) return dogru('Sağ üstte EK-1, başlıkta "Zorunlu Staj Kabul Formu (Yaz stajı)" yazıyor.');
      if (donem || ekA) return sonuc('kapsamdisi', 'Belge dönem içi staj formu gibi görünüyor.', undefined, false);
      return yanlis(`${ek1 ? 'Başlıkta "Yaz stajı"' : yazS ? 'Sağ üstte "EK-1"' : 'Belgede "EK-1" ve "Yaz stajı"'} ibaresi bulunamadı.`, 'Doğru formu yüklediğinden ve sayfanın tamamının göründüğünden emin ol.', false);
    },
  },
  {
    no: 1, grup: 'Öğrencinin', ad: 'Öğrenci numarası', soru: 'Öğrenci numarası doğru biçimde girilmiş mi?', tur: 'kural', alanlar: ['ogrenciNo'],
    denetle(b, a) {
      const v = al(b, 'ogrenciNo').replace(/\s/g, '');
      const o = '12 haneli öğrenci numaranı yaz (YYYY13709NNN).';
      if (bos(v)) return yanlis('Öğrenci numarası yazılmamış.', o);
      if (!/^\d+$/.test(v)) return yanlis(`${tirnak(v)} yalnızca rakamdan oluşmuyor.`, o);
      if (v.length !== 12) return yanlis(`${v} numarası ${v.length} hane, 12 olmalı.`, o);
      const y = +v.slice(0, 4);
      const simdi = +a.yuklemeTarihi.slice(0, 4);
      if (v.slice(4, 9) !== '13709') return yanlis(`5-9. haneler ${v.slice(4, 9)}; Bilgisayar Mühendisliği için 13709 olmalı.`, o);
      if (y < 2015 || y > simdi) return yanlis(`Giriş yılı ${y}; 2015 ile ${simdi} arasında olmalı.`, o);
      return dogru(`${v}: ${y} girişli, Bilgisayar Mühendisliği.`);
    },
  },
  {
    no: 2, grup: 'Öğrencinin', ad: 'Ad soyad', soru: 'Ad ve soyad yalnızca harflerden mi oluşuyor?', tur: 'kural', alanlar: ['ogrenciAd'],
    denetle(b) {
      const v = al(b, 'ogrenciAd');
      const s = adSorunu(v);
      return s ? yanlis(bos(v) ? 'Ad soyad yazılmamış.' : `${tirnak(v)}: ${s}`, 'Adını ve soyadını kısaltmadan yaz.') : dogru(`${tirnak(v)} yazılmış.`);
    },
  },
  {
    no: 3, grup: 'Öğrencinin', ad: 'TC kimlik numarası', soru: 'TC kimlik numarası geçerli mi?', tur: 'kural', alanlar: ['tc'],
    denetle(b) {
      const v = al(b, 'tc');
      const o = '11 haneli kimlik numaranı kontrol edip yeniden yaz.';
      if (bos(v)) return yanlis('TC kimlik numarası yazılmamış.', o);
      const m = /^((?:\d\s?)+)(.*)$/s.exec(v);
      const n = m ? m[1].replace(/\s/g, '') : '';
      const ek = (m?.[2] ?? '').replace(/^[\s/,\-–()]+|[\s/,\-–()]+$/g, '');
      if (!n) return yanlis('Alanda kimlik numarası bulunamadı.', o);
      if (n.length !== 11) return yanlis(`Numara ${n.length} hane, 11 olmalı.`, o);
      if (!tcGecerli(n)) return yanlis('Numara doğrulama hanelerine uymuyor; bir rakam yanlış olabilir.', o);
      if (n.startsWith('99')) {
        return ek.replace(/[^\p{L}]/gu, '').length >= 2
          ? dogru(`Yabancı kimlik numarası geçerli, uyruk ${tirnak(ek)} yazılmış.`)
          : yanlis('Numara 99 ile başlıyor ama uyruk yazılmamış.', 'Numaranın yanına uyruğunu yaz.');
      }
      return dogru('Numara doğrulama hanelerine uyuyor.');
    },
  },
  {
    no: 4, grup: 'Öğrencinin', ad: 'E-posta ve telefon', soru: 'Öğrencinin e-posta adresi ve telefonu girilmiş mi, biçimleri doğru mu?', tur: 'kural', alanlar: ['ogrenciIletisim'],
    denetle(b) {
      const v = al(b, 'ogrenciIletisim');
      const eps = epostaBul(v);
      const tels = telefonlar(eps.reduce((t, e) => t.replace(e, '\n'), v));
      const s: string[] = [];
      if (!eps.length) s.push('e-posta yazılmamış');
      else if (!eps.some(epostaGecerli)) s.push(`${tirnak(eps[0])} geçerli bir e-posta değil`);
      if (!tels.length) s.push('telefon yazılmamış');
      else if (!tels.some(cepGecerli)) s.push(`${tirnak(tels[0])} geçerli bir cep telefonu değil`);
      return s.length
        ? yanlis(`${s.join(', ').replace(/^./, (c) => c.toLocaleUpperCase('tr'))}.`, 'E-posta adresini ve 5 ile başlayan cep numaranı birlikte yaz.')
        : dogru('E-posta ve cep telefonu yazılmış, biçimleri doğru.');
    },
  },
  {
    no: 5, grup: 'Staj yapılan yerin', ad: 'Firma adı', soru: 'Firma adı girilmiş mi?', tur: 'kural', alanlar: ['firmaAd'], dolulukYeter: true,
    denetle: doluMu('firmaAd', 'Firma adı', 'Firma adını yaz ya da alana firma kaşesi bastır.'),
  },
  {
    no: 6, grup: 'Staj yapılan yerin', ad: 'Faaliyet alanı', soru: 'Faaliyet alanı girilmiş mi?', tur: 'kural', alanlar: ['faaliyet'], dolulukYeter: true,
    denetle: doluMu('faaliyet', 'Faaliyet alanı', 'Firmanın faaliyet alanını yaz.'),
  },
  {
    no: 7, grup: 'Staj yapılan yerin', ad: 'Firma telefonu', soru: 'Firma telefon numarası girilmiş mi, uygun bir numara mı?', tur: 'kural', alanlar: ['firmaTel'],
    denetle(b) {
      const v = al(b, 'firmaTel');
      const o = 'Alan koduyla birlikte 10 haneli numarayı yaz.';
      if (bos(v)) {
        if (b.firmaKasesi && kasedeTel(al(b, 'firmaKaseMetni'))) return dogru('Alan boş, ama firma kaşesinde telefon yazıyor.', false);
        return yanlis(b.firmaKasesi ? 'Alan boş, kaşede de telefon okunamadı.' : 'Firma telefonu yazılmamış, kaşe de yok.', o, !b.firmaKasesi);
      }
      return telefonlar(v).some(telefonGecerli) ? dogru(`${tirnak(v)} telefon biçimine uyuyor.`) : yanlis(`${tirnak(v)} telefon biçimine uymuyor (kısa, dahili ya da eksik haneli).`, o);
    },
  },
  {
    no: 8, grup: 'Staj yapılan yerin', ad: 'Firma e-postası', soru: 'Firma e-posta adresi girilmiş mi, uygun biçimde mi?', tur: 'kural', alanlar: ['firmaEposta'],
    denetle(b) {
      const v = al(b, 'firmaEposta');
      const o = 'Firmanın e-posta adresini yaz.';
      if (bos(v)) {
        if (b.firmaKasesi && kasedeEposta(al(b, 'firmaKaseMetni'))) return dogru('Alan boş, ama firma kaşesinde e-posta yazıyor.', false);
        return yanlis(b.firmaKasesi ? 'Alan boş, kaşede de e-posta okunamadı.' : 'Firma e-postası yazılmamış, kaşe de yok.', o, !b.firmaKasesi);
      }
      return epostaGecerli(v) || (epostaBul(v).length > 1 && epostaBul(v).every(epostaGecerli))
        ? dogru(`${tirnak(v)} e-posta biçimine uyuyor.`)
        : yanlis(`${tirnak(v)} geçerli bir e-posta adresi değil.`, o);
    },
  },
  {
    no: 9, grup: 'Staj yapılan yerin', ad: 'Çalışan sayısı', soru: 'Firma çalışan sayısı girilmiş mi?', tur: 'model', alanlar: ['calisan'],
    denetle(b) {
      const v = al(b, 'calisan');
      const o = 'Çalışan sayısını rakamla ya da yazıyla yaz.';
      if (bos(v)) return yanlis('Çalışan sayısı yazılmamış.', o);
      const n = sayiBul(v);
      if (n === null) return yanlis(`${tirnak(v)} bir sayı belirtmiyor.`, o, false);
      return n > 0 ? dogru(`${tirnak(v)} yazılmış.`) : yanlis('Çalışan sayısı sıfırdan büyük olmalı.', o);
    },
  },
  {
    no: 10, grup: 'Staj yapılan yerin', ad: 'Mühendis sayısı', soru: 'Mühendis sayısı ve alanları girilmiş mi?', tur: 'model', alanlar: ['muhendis'],
    denetle(b) {
      const v = al(b, 'muhendis');
      const o = 'Sayıyla birlikte alanı da yaz, örneğin "2 (Bilgisayar Mühendisi)".';
      if (bos(v)) return yanlis('Mühendis sayısı yazılmamış.', o);
      const n = sayiBul(v);
      if (n === null) return yanlis(`${tirnak(v)} içinde sayı yok.`, o);
      if (n <= 0) return yanlis('Mühendis sayısı sıfırdan büyük olmalı.', o);
      const alan = muhendisAlani(v);
      if (alan === 'yok') return yanlis(`${tirnak(v)}: mühendislerin alanı belirtilmemiş.`, o);
      return dogru(`${tirnak(v)}: sayı ve alan yazılmış.`, alan === 'var');
    },
  },
  {
    no: 11, grup: 'Staj yapılan yerin', ad: 'Yurt dışı stajı', soru: 'Yurt dışı stajı bilgisi doğru biçimde girilmiş mi?', tur: 'kural', alanlar: ['yurtdisi'],
    denetle: ehMi('yurtdisi', 'Yurt dışı stajı'),
  },
  {
    no: 12, grup: 'Staj yapılan yerin', ad: 'Başlama ve bitiş tarihi', soru: 'Staj başlama ve bitiş tarihleri doğru girilmiş mi?', tur: 'kural', alanlar: ['baslama', 'bitis'],
    denetle(b) {
      const o = 'Tarihleri gün.ay.yıl sırasıyla yaz, örneğin 03.08.2026.';
      const s: string[] = [];
      const t = (['baslama', 'bitis'] as const).map((id) => {
        const v = al(b, id);
        const ad = id === 'baslama' ? 'Başlama' : 'Bitiş';
        if (bos(v)) s.push(`${ad} tarihi yazılmamış.`);
        const g = tarihCoz(v);
        if (!bos(v) && g === null) s.push(`${ad} tarihi ${tirnak(v)} geçerli bir tarih değil.`);
        return g;
      });
      if (s.length) return yanlis(s.join(' '), o);
      return t[0]! < t[1]! ? dogru(`${yaz(t[0]!)} – ${yaz(t[1]!)}.`) : yanlis('Başlama tarihi bitiş tarihinden önce değil.', o);
    },
  },
  {
    no: 13, grup: 'Staj yapılan yerin', ad: 'Cumartesi çalışma', soru: 'Cumartesi çalışma bilgisi doğru biçimde girilmiş mi?', tur: 'kural', alanlar: ['cumartesi'],
    denetle: ehMi('cumartesi', 'Cumartesi çalışma'),
  },
  {
    no: 14, grup: 'Staj yapılan yerin', ad: 'Ücret', soru: 'Ücret bilgisi doğru biçimde girilmiş mi?', tur: 'kural', alanlar: ['ucret'],
    denetle: ehMi('ucret', 'Ücret'),
  },
  {
    no: 15, grup: 'İşveren veya yetkilinin', ad: 'Yetkili ad soyad', soru: 'Yetkilinin adı soyadı girilmiş mi, yalnızca harflerden mi oluşuyor?', tur: 'kural', alanlar: ['yetkiliAd'],
    denetle(b) {
      const v = al(b, 'yetkiliAd');
      const s = yetkiliAdSorunu(v);
      return s ? yanlis(bos(v) ? 'Yetkilinin adı soyadı yazılmamış.' : `${tirnak(v)}: ${s}`, 'Yetkilinin adını ve soyadını yazdır.') : dogru(`${tirnak(v)} yazılmış.`);
    },
  },
  {
    no: 16, grup: 'İşveren veya yetkilinin', ad: 'Görev unvanı', soru: 'Yetkilinin görev unvanı girilmiş mi?', tur: 'kural', alanlar: ['unvan'], dolulukYeter: true,
    denetle: doluMu('unvan', 'Görev unvanı', 'Yetkilinin görev unvanını yazdır.'),
  },
  {
    no: 17, grup: 'İşveren veya yetkilinin', ad: 'Yetkili e-postası', soru: 'Yetkilinin e-posta adresi girilmiş mi, doğru biçimde mi?', tur: 'kural', alanlar: ['yetkiliEposta'],
    denetle(b) {
      const v = al(b, 'yetkiliEposta');
      const o = 'Yetkilinin e-posta adresini yazdır.';
      if (bos(v)) {
        if (b.kase.var && kasedeEposta(al(b, 'yetkiliKaseMetni'))) return dogru('Alan boş, ama kaşede e-posta yazıyor.', false);
        return yanlis('Yetkilinin e-postası yazılmamış, kaşede de okunmadı.', o, !b.kase.var);
      }
      return epostaGecerli(v) ? dogru(`${tirnak(v)} e-posta biçimine uyuyor.`) : yanlis(`${tirnak(v)} geçerli bir e-posta adresi değil.`, o);
    },
  },
  {
    no: 18, grup: 'İşveren veya yetkilinin', ad: 'Yetkili telefonu', soru: 'Yetkilinin telefon numarası girilmiş mi, doğru biçimde mi?', tur: 'kural', alanlar: ['yetkiliTel'],
    denetle(b) {
      const v = al(b, 'yetkiliTel');
      const o = 'Yetkilinin telefonunu alan koduyla yazdır.';
      if (bos(v)) {
        if (b.kase.var && kasedeTel(al(b, 'yetkiliKaseMetni'))) return dogru('Alan boş, ama kaşede telefon yazıyor.', false);
        return yanlis(b.kase.var ? 'Alan boş, kaşede de numara okunamadı.' : 'Yetkilinin telefonu yazılmamış.', o, !b.kase.var);
      }
      if (telefonlar(v).some(telefonGecerli)) return dogru(`${tirnak(v)} telefon biçimine uyuyor.`);
      const dahili = /^\d{2,6}$/.test(telSade(v.replace(/[^\d]/g, '')));
      const firma = telefonlar(al(b, 'firmaTel')).some(telefonGecerli) || kasedeTel(al(b, 'firmaKaseMetni')) || kasedeTel(al(b, 'yetkiliKaseMetni'));
      if (dahili && firma) return dogru(`${tirnak(v)} dahili numara; firmanın numarası da yazılı olduğu için geçerli.`);
      return yanlis(dahili ? `${tirnak(v)} dahili numara, ama firmanın geçerli bir numarası yazılmamış.` : `${tirnak(v)} telefon biçimine uymuyor.`, o);
    },
  },
  {
    no: 19, grup: 'İşveren veya yetkilinin', ad: 'Kaşe', soru: 'Kaşe var mı, ıslak mı, resim olarak yapıştırılmamış mı?', tur: 'pdf', alanlar: [],
    denetle: (b) => izKarari(b.kase, 'Kaşe', 'Formun çıktısını al, kaşeyi kâğıda bastır ve yeniden tara.'),
  },
  {
    no: 20, grup: 'İşveren veya yetkilinin', ad: 'Yetkili imzası', soru: 'Yetkilinin imzası var mı, ıslak mı, resim olarak yapıştırılmamış mı?', tur: 'pdf', alanlar: [],
    denetle: (b) => izKarari(b.yetkiliImza, 'Yetkili imzası', 'Yetkili formu kalemle imzalasın, sonra yeniden tara.'),
  },
  {
    no: 21, grup: 'Öğrencinin onayı', ad: 'Onay tarihi ve teslim', soru: 'Onay tarihi doğru mu, belge zamanında teslim edilmiş mi?', tur: 'kural', alanlar: ['onayTarihi', 'baslama'],
    denetle(b, a) {
      const v = al(b, 'onayTarihi');
      if (bos(v)) return yanlis('Öğrenci onayına tarih yazılmamış.', 'İmzanın yanına onay tarihini yaz.');
      const g = tarihCoz(v);
      if (g === null) return yanlis(`Onay tarihi ${tirnak(v)} geçerli bir tarih değil.`, 'Tarihi gün.ay.yıl sırasıyla yaz.');
      const y = isodan(a.yuklemeTarihi)!;
      if (g > y) return yanlis(`Onay tarihi (${yaz(g)}) yükleme tarihinden (${yaz(y)}) sonra.`, 'Onay tarihini ve yükleme tarihini kontrol et.');
      const bas = tarihCoz(al(b, 'baslama'));
      if (bas === null) return yanlis('Başlama tarihi okunamadığı için teslim süresi hesaplanamıyor.', 'Önce başlama tarihini düzelt.');
      const fark = bas - y;
      const son = yaz(bas - a.teslimGunu);
      return fark >= a.teslimGunu
        ? dogru(`Belge staj başlangıcından ${fark} gün önce yüklenmiş (en az ${a.teslimGunu}).`)
        : yanlis(`Belge ${fark < 0 ? 'staj başladıktan sonra' : `staj başlangıcından ${fark} gün önce`} yüklenmiş; en geç ${son} tarihinde yüklenmeliydi.`, 'Başlangıcı ileri al ya da staj komisyonuna danış.');
    },
  },
  {
    no: 22, grup: 'Öğrencinin onayı', ad: 'Öğrenci imzası', soru: 'Öğrenci imzası var mı, ıslak mı, resim olarak yapıştırılmamış mı?', tur: 'pdf', alanlar: [],
    denetle: (b) => izKarari(b.ogrenciImza, 'Öğrenci imzası', 'Formu kalemle imzala, sonra yeniden tara.'),
  },
  {
    no: 25, grup: 'Form ve tarihler', ad: 'Form başlık kutusu', soru: 'Form başlık kutusundaki bilgiler değiştirilmemiş mi?', tur: 'model',
    alanlar: ['dokumanNo', 'ilkYayin', 'revizyonTarihi', 'revizyonNo', 'sayfaNo'],
    denetle(b) {
      const o = 'Formu Rehber > Belgeler sayfasından yeniden indir, başlık kutusuna dokunma.';
      const s: string[] = [];
      const bak = (id: AlanId, ad: string, bek: string) => {
        const v = al(b, id).replace(/\s/g, '');
        if (v.toLocaleUpperCase('tr') !== bek) s.push(`${ad} ${v ? tirnak(v) : 'boş'}, ${bek} olmalı`);
      };
      bak('dokumanNo', 'Doküman No', 'KDYS.FR.0296');
      bak('ilkYayin', 'İlk Yayın Tarihi', '19.03.2025');
      bak('sayfaNo', 'Sayfa No', '1/1');
      const no = al(b, 'revizyonNo').replace(/\s/g, '');
      const ham = al(b, 'revizyonTarihi').replace(/\s/g, '');
      const t = bos(ham) ? '' : ham;
      const ilk = no === '00' && t === '';
      const guncel = no === '01' && t === '08.07.2026';
      if (!ilk && !guncel) s.push(`Revizyon No ${no ? tirnak(no) : 'boş'} ile Revizyon Tarihi ${t ? tirnak(t) : 'boş'} formun hiçbir sürümüne uymuyor`);
      return s.length ? yanlis(`${s.join('; ')}.`, o) : dogru(`Formun ${ilk ? 'ilk' : 'güncel'} sürümünün değerleri.`);
    },
  },
  {
    no: 26, grup: 'Form ve tarihler', ad: 'Staj tarihlerinin uygunluğu', soru: 'Staj tarihleri staj yapmaya uygun mu?', tur: 'kural', alanlar: ['stajTuru', 'baslama', 'bitis', 'cumartesi'],
    denetle(b) {
      const bas = tarihCoz(al(b, 'baslama'));
      const bit = tarihCoz(al(b, 'bitis'));
      const s: string[] = [];
      let emin = true;
      const tur = al(b, 'stajTuru');
      if (bos(tur)) s.push('Staj türü ve gün sayısı yazılmamış.');
      // "Staj-1 20 gün" gibi değerlerde staj sırasını gün sayısıyla karıştırma.
      else if (!/(^|\D)20(\D|$)|yirmi/i.test(tur)) s.push(`Gün sayısı alanında ${tirnak(tur)} yazıyor, 20 gün olmalı.`);
      if (bas === null || bit === null || bas >= bit) {
        s.push('Tarihler geçersiz olduğu için iş günü hesaplanamıyor.');
        return yanlis(s.join(' '), 'Önce madde 12\'deki tarihleri düzelt.');
      }
      const cmt = evetHayir(al(b, 'cumartesi')) === 'E';
      const n = isGunuSay(bas, bit, cmt);
      const olmali = yaz(bitisBul(bas, 20, cmt));
      let o: string | undefined;
      if (n !== 20) {
        s.push(`${yaz(bas)} – ${yaz(bit)} arası ${n} iş günü, tam 20 olmalı.`);
        o = `${yaz(bas)} başlangıcı için 20. iş günü ${olmali}.`;
      }
      const d = YAZ_DONEMI[yil(bas)];
      let not = '';
      if (!d) {
        s.push(`${yil(bas)} yılının akademik takvimi sistemde yok.`);
        emin = false;
      } else {
        if (bas < d.bas) {
          s.push(`Staj, bahar bütünlemesi bitmeden başlıyor (en erken ${yaz(d.bas)}).`);
          o ??= `Stajı ${yaz(d.bas)} ya da sonrasında başlat.`;
        }
        if (d.bit !== null && bit > d.bit) {
          s.push(`Staj güz yarıyılına denk geliyor (en geç ${yaz(d.bit)} tarihinde bitmeli).`);
          o ??= `Stajı ${yaz(d.bit)} tarihine kadar bitecek şekilde planla.`;
        }
        if (d.bit === null) {
          emin = false;
          not = ` ${yil(bas)} güz yarıyılının başlangıcı henüz yayımlanmadığı için bitişi takvimden kontrol et.`;
        }
      }
      return s.length ? yanlis(s.join(' '), o, emin || s.length > 1 || n !== 20) : dogru(`${yaz(bas)} – ${yaz(bit)} arası 20 iş günü ve yaz stajı dönemine uyuyor.${not}`, emin);
    },
  },
];

export function denetle(b: Belge, a: Ayarlar): Sonuc[] {
  const ilk = KURALLAR[0].denetle(b, a);
  if (ilk.karar === 'kapsamdisi') return [{ no: 0, ...ilk }];
  return KURALLAR.map((k) => {
    const s = k.denetle(b, a);
    const okunmayan = k.alanlar.find((id) => b.alanlar[id]?.dolu && !b.alanlar[id]!.deger);
    if (okunmayan && !k.dolulukYeter) return { no: k.no, karar: s.karar, emin: false, gerekce: 'Alan dolu ama yazı okunamadı.', oneri: s.oneri };
    const zayif = !k.dolulukYeter && k.alanlar.some((id) => {
      const x = b.alanlar[id];
      return x !== undefined && x.guven < GUVEN_ESIGI;
    });
    return { no: k.no, ...s, emin: s.emin && !zayif };
  });
}
