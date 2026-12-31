import { KURALLAR } from '../denetim/kurallar';
import { YAZ_DONEMI } from '../denetim/takvim';
import { yaz } from '../denetim/tarih';
import { TUR_ADI } from './etiketler';

export function Kurallar() {
  return (
    <main className="kural-sayfasi">
      <h1>Denetim kuralları</h1>
      <p className="alt">Bilgisayar Mühendisliği Staj Komisyonunun EK-1 (KDYS.FR.0296) için belirlediği maddeler. 23 ve 24 numaralı maddeler kaldırıldığı için listede yok.</p>
      <div className="tablo"><table>
        <thead><tr><th>Madde</th><th>Soru</th><th>Nasıl karar verilir</th></tr></thead>
        <tbody>{KURALLAR.map((k) => <tr key={k.no}><td className="no">{k.no}</td><td>{k.soru}</td><td>{TUR_ADI[k.tur]}</td></tr>)}</tbody>
      </table></div>
      <h2>Yaz stajı yapılabilecek dönem</h2>
      <p>Staj, bahar bütünlemesi bittikten sonra başlar ve güz yarıyılı başlamadan biter. Süresi tam 20 iş günüdür; resmî ve dinî bayramlar sayılmaz.</p>
      <div className="tablo"><table>
        <thead><tr><th>Yıl</th><th>En erken başlangıç</th><th>En geç bitiş</th></tr></thead>
        <tbody>{Object.entries(YAZ_DONEMI).map(([y, d]) => <tr key={y}><td className="no">{y}</td><td>{yaz(d.bas)}</td><td>{d.bit === null ? 'Güz takvimi henüz yayımlanmadı' : yaz(d.bit)}</td></tr>)}</tbody>
      </table></div>
      <h2>Resmî kaynaklar</h2>
      <ul>
        <li><a href="https://staj.civa.gen.tr/bilgi" target="_blank" rel="noreferrer">Staj Yönetim Sistemi: süreç ve sık sorulanlar</a></li>
        <li><a href="https://ceng.balikesir.edu.tr/staj" target="_blank" rel="noreferrer">Bilgisayar Mühendisliği staj sayfası</a></li>
        <li><a href="https://kalite.balikesir.edu.tr/formlar" target="_blank" rel="noreferrer">Güncel boş formlar</a></li>
      </ul>
      <p className="alt">Bu site ön denetim yapar. Son kararı staj komisyonu verir.</p>
    </main>
  );
}
