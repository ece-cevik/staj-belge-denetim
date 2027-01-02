import { useState } from 'react';
import { AKADEMIK, ozelTatiller, tatilAdi, YAZ_DONEMI } from '../denetim/takvim';
import { type Gun, gun, haftaGunu, isodan, isoYaz, yaz, yil } from '../denetim/tarih';
import { icsYap, planla } from '../ortak/plan';

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN_ADI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const uzun = (g: Gun) => { const d = new Date(g * 86400000); return `${d.getUTCDate()} ${AY[d.getUTCMonth()]} ${GUN_ADI[haftaGunu(g)]}`; };

/** Dönemin başından sonraki ilk pazartesi. */
function ilkPazartesi(bugun: Gun): Gun {
  const d = Object.values(YAZ_DONEMI).find((x) => (x.bit ?? x.bas + 50) - 27 > bugun) ?? Object.values(YAZ_DONEMI).at(-1)!;
  let g = Math.max(d.bas, bugun);
  while (haftaGunu(g) !== 1) g++;
  return g;
}

export function Takvim({ bugun, teslimGunu }: { bugun: string; teslimGunu: number }) {
  const b = isodan(bugun)!;
  const [bas, setBas] = useState(() => ilkPazartesi(b));
  const [cmt, setCmt] = useState(false);
  const p = planla(bas, cmt, teslimGunu);
  const y = yil(bas), d = YAZ_DONEMI[y];
  const ilk = new Date(bas * 86400000), son = new Date(p.bit * 86400000);
  const aylar: [number, number][] = [];
  for (let m = ilk.getUTCFullYear() * 12 + ilk.getUTCMonth(); m <= son.getUTCFullYear() * 12 + son.getUTCMonth(); m++) aylar.push([Math.floor(m / 12), m % 12]);
  if (aylar.length === 1) aylar.push(aylar[0][1] === 11 ? [aylar[0][0] + 1, 0] : [aylar[0][0], aylar[0][1] + 1]);
  const indir = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([icsYap(p)], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'staj-takvimim.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const tatiller: { bas: Gun; bit: Gun; ad: string }[] = [];
  for (let g = gun(y, 6, 1); g <= gun(y, 10, 31); g++) {
    const ad = tatilAdi(g);
    if (ad && !ozelTatiller().some((t) => g >= t.bas && g <= t.bit)) tatiller.push({ bas: g, bit: g, ad });
  }
  const olaylar = [...AKADEMIK.filter((x) => x.yil === y), ...tatiller, ...ozelTatiller().filter((t) => yil(t.bas) === y)].sort((a, c) => a.bas - c.bas);

  return (
    <main className="sayfa takvim">
      <h1>Stajın hangi gün biter?</h1>
      <p className="alt">Takvimden başlangıç gününü seç. 20 iş günü, pazarlar ve resmî tatiller düşülerek numaralanır.</p>
      <div className="plan">
        <section className="plan-ozet kart" aria-live="polite">
          <label>Başlangıç<input type="date" value={isoYaz(bas)} min="2023-06-01" max="2030-12-31" onChange={(e) => { const g = isodan(e.target.value); if (g !== null && yil(g) >= 2023 && yil(g) <= 2030) setBas(g); }} /></label>
          <label className="secenek"><input type="checkbox" checked={cmt} onChange={(e) => setCmt(e.target.checked)} /><span>İşyeri cumartesi de çalışıyor</span></label>
          <p className="bitis"><span>Son staj günü</span><strong>{uzun(p.bit)}</strong><span>{yaz(p.bas)} – {yaz(p.bit)}</span></p>
          {p.uyarilar.map((u) => <p key={u} className="uyari">{u}</p>)}
          <dl>
            <div><dt>{yaz(p.sonYukleme)}</dt><dd>EK-1 formunu yüklemek için son gün{p.sonYukleme < b && <em> (geçti)</em>}</dd></div>
            <div><dt>{yaz(p.sigorta)}</dt><dd>e-Devlet'te sigorta girişini kontrol et</dd></div>
            {p.tatiller.map((t) => <div key={t.g}><dt>{yaz(t.g)}</dt><dd>{t.ad}, staj günü sayılmaz</dd></div>)}
          </dl>
          <button className="dugme" onClick={indir}>Takvimime ekle</button>
        </section>
        <div className="aylar">{aylar.map(([yy, a]) => {
          const g1 = gun(yy, a + 1, 1), n = new Date(Date.UTC(yy, a + 1, 0)).getUTCDate();
          return (
            <section key={`${yy}-${a}`} className="ay" aria-label={`${AY[a]} ${yy}`}>
              <h2>{AY[a]} {yy}</h2>
              <div className="gunler">
                {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((x) => <span key={x} className="gun-adi" aria-hidden="true">{x}</span>)}
                {Array.from({ length: n }, (_, i) => {
                  const g = g1 + i, s = p.sira.get(g), t = tatilAdi(g);
                  const disi = d && (g < d.bas || (d.bit !== null && g > d.bit));
                  return <button key={i} style={i ? undefined : { gridColumnStart: ((haftaGunu(g) + 6) % 7) + 1 }} className={`gun ${s ? 'is' : ''} ${t ? 'tatil' : ''} ${disi ? 'disi' : ''} ${g === bas || g === p.bit ? 'uc' : ''}`} aria-pressed={g === bas} aria-label={`${uzun(g)}${s ? `, ${s}. iş günü` : ''}${t ? `, ${t}` : ''}`} title={t ?? undefined} onClick={() => setBas(g)}><b>{i + 1}</b>{s ? <small>{s}. gün</small> : t ? <small>tatil</small> : null}</button>;
                })}
              </div>
            </section>
          );
        })}</div>
      </div>

      <h2>{y} yazında staj dönemi</h2>
      <p>{d ? <>En erken <strong>{yaz(d.bas)}</strong> tarihinde başlar{d.bit ? <>, en geç <strong>{yaz(d.bit)}</strong> tarihinde biter.</> : '. Güz yarıyılının başlangıcı yayımlanınca son gün belli olacak.'}</> : 'Bu yılın takvimi henüz eklenmedi.'}</p>
      {olaylar.length > 0 && <div className="tablo"><table><thead><tr><th>Tarih</th><th>Olay</th></tr></thead><tbody>{olaylar.map((o) => <tr key={`${o.bas}${o.ad}`}><td className="tarih">{yaz(o.bas)}{o.bit !== o.bas && ` – ${yaz(o.bit)}`}</td><td>{o.ad}</td></tr>)}</tbody></table></div>}
      <p className="alt">Kaynak: Balıkesir Üniversitesi Mühendislik Fakültesi akademik takvimi.</p>
    </main>
  );
}
