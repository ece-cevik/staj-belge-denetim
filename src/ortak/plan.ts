/** Başlangıç tarihinden staj planı çıkarır; hesaplar denetim kurallarıyla aynı takvimi kullanır. */
import { bitisBul, isGunu, tatilAdi, YAZ_DONEMI } from '../denetim/takvim';
import { type Gun, gunEkle, haftaGunu, isoYaz, yaz, yil } from '../denetim/tarih';

export interface Plan { bas: Gun; bit: Gun; /** Gün -> kaçıncı iş günü */ sira: Map<Gun, number>; tatiller: { g: Gun; ad: string }[]; sonYukleme: Gun; sigorta: Gun; uyarilar: string[] }

export function planla(bas: Gun, cumartesi: boolean, teslimGunu: number): Plan {
  const bit = bitisBul(bas, 20, cumartesi);
  const sira = new Map<Gun, number>(), tatiller: Plan['tatiller'] = [], uyarilar: string[] = [];
  for (let g = bas; g <= bit; g++) {
    if (isGunu(g, cumartesi)) sira.set(g, sira.size + 1);
    else if (haftaGunu(g) !== 0 && (haftaGunu(g) !== 6 || cumartesi)) tatiller.push({ g, ad: tatilAdi(g) ?? '' });
  }
  const d = YAZ_DONEMI[yil(bas)];
  if (!isGunu(bas, cumartesi)) uyarilar.push(`${yaz(bas)} iş günü değil. Başka bir başlangıç günü seç.`);
  else if (haftaGunu(bas) !== 1) uyarilar.push('Stajın pazartesi başlaması beklenir. Başka gün başlayacaksan gerekçe yazman gerekir.');
  if (!d) uyarilar.push(`${yil(bas)} yaz stajı dönemi takvimde yok.`);
  else if (bas < d.bas) uyarilar.push(`Yaz stajı en erken ${yaz(d.bas)} tarihinde başlayabilir.`);
  else if (d.bit === null) uyarilar.push(`${yil(bas)} güz yarıyılının başlangıcı henüz yayımlanmadı. Stajın dersler başlamadan bitmeli.`);
  else if (bit > d.bit) uyarilar.push(`Staj güz yarıyılına taşıyor. En geç ${yaz(d.bit)} tarihinde bitmeli.`);
  return { bas, bit, sira, tatiller, sonYukleme: gunEkle(bas, -teslimGunu), sigorta: gunEkle(bas, -3), uyarilar };
}

/** Telefon ve bilgisayar takvimlerinin açabildiği iCalendar dosyası. */
export function icsYap(p: Plan): string {
  const g = (x: Gun) => isoYaz(x).replaceAll('-', '');
  const olay = (ad: string, a: Gun, b: Gun) => ['BEGIN:VEVENT', `UID:${g(a)}-${g(b)}-${ad.length}@staj-sistemi`, `DTSTAMP:${g(a)}T000000Z`, `DTSTART;VALUE=DATE:${g(a)}`, `DTEND;VALUE=DATE:${g(b + 1)}`, `SUMMARY:${ad}`, 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Staj Sistemi//TR', ...olay('EK-1 formunu yüklemek için son gün', p.sonYukleme, p.sonYukleme), ...olay('e-Devlet sigorta girişini kontrol et', p.sigorta, p.sigorta), ...olay('Yaz stajı', p.bas, p.bit), 'END:VCALENDAR', ''].join('\r\n');
}
