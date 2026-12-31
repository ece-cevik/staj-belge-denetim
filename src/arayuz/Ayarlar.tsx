import { useEffect, useRef, useState } from 'react';
import { type ModelAyari, modelleriAl } from '../okuma/model';

import type { Ayar } from './okut';

export function Ayarlar({ ayar, degistir, kapat, yalnizModel }: { ayar: Ayar; degistir: (a: Ayar) => void; kapat: () => void; yalnizModel?: boolean }) {
  const d = useRef<HTMLDialogElement>(null);
  const [modeller, setModeller] = useState<string[]>([]);
  const [durum, setDurum] = useState('');
  useEffect(() => { d.current?.showModal(); }, []);
  const m = ayar.model;
  const model = (y: Partial<ModelAyari>) => degistir({ ...ayar, model: { ...m, ...y } });

  const baglan = async () => {
    setDurum('Bağlanılıyor…');
    try {
      const l = await modelleriAl(m.adres);
      setModeller(l);
      if (l.length && !l.includes(m.model)) model({ model: l[0] });
      setDurum(l.length ? `Bağlandı, ${l.length} model bulundu.` : 'Bağlandı ama yüklü model yok. Önce bir görsel dil modeli indir.');
    } catch (e) {
      setDurum(e instanceof TypeError || (e as Error).name === 'TimeoutError' ? 'Ollama yanıt vermedi. Çalıştığından ve bu siteye izin verdiğinden emin ol.' : (e as Error).message);
    }
  };

  return (
    <dialog ref={d} onClose={kapat} aria-labelledby="ayar-baslik">
      <h2 id="ayar-baslik">Ayarlar</h2>
      {!yalnizModel && <fieldset>
        <legend>Teslim süresi (madde 21)</legend>
        <label className="secenek"><input type="radio" name="gun" checked={ayar.teslimGunu === 20} onChange={() => degistir({ ...ayar, teslimGunu: 20 })} /><span><strong>20 gün</strong> Denetim kurallarında ve formun altındaki notta yazan süre</span></label>
        <label className="secenek"><input type="radio" name="gun" checked={ayar.teslimGunu === 10} onChange={() => degistir({ ...ayar, teslimGunu: 10 })} /><span><strong>10 gün</strong> Staj Yönetim Sistemi'nin uyguladığı süre</span></label>
      </fieldset>}
      <fieldset>
        <legend>Yerel yapay zekâ (isteğe bağlı)</legend>
        <p>El yazısı, kaşe ve imzada ikinci görüş verir. Bilgisayarında çalışan <a href="https://ollama.com" target="_blank" rel="noreferrer">Ollama</a> görsel dil modelini kullanır, belge yine dışarı çıkmaz.</p>
        <label className="secenek"><input type="checkbox" checked={m.acik} onChange={(e) => model({ acik: e.target.checked })} /><span>Taranmış belgelerde yerel modeli kullan</span></label>
        {m.acik && (
          <div className="model">
            <label>Adres <input value={m.adres} onChange={(e) => model({ adres: e.target.value })} spellCheck={false} /></label>
            <button className="dugme" onClick={baglan}>Bağlan</button>
            <label>Model
              <select value={m.model} onChange={(e) => model({ model: e.target.value })}>
                {!m.model && <option value="">Önce bağlan</option>}
                {[...new Set([...(m.model ? [m.model] : []), ...modeller])].map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <p role="status">{durum}</p>
            <details>
              <summary>Nasıl kurulur?</summary>
              <ol>
                <li>Ollama'yı kur, terminalde <code>ollama pull qwen2.5vl:3b</code> yaz.</li>
                <li><code>OLLAMA_ORIGINS</code> ortam değişkenine bu adresi yaz ve Ollama'yı yeniden başlat: <code>{location.origin}</code></li>
                <li>Tarayıcı yerel ağa erişim izni isterse izin ver.</li>
              </ol>
            </details>
          </div>
        )}
      </fieldset>
      <button className="dugme ana" onClick={() => d.current?.close()}>Tamam</button>
    </dialog>
  );
}
