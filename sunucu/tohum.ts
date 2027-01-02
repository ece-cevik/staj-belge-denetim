/** İlk açılışta bilgi bankasını ve deneme sürümünün uydurma kayıtlarını yazar. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Denetim } from '../src/ortak/tipler';
import { BILGILER } from '../src/ortak/bilgiler';
import { parolaOzetle } from './kimlik';
import { hesapla } from './uygulama';
import { calistir, DEMO, ekle, islem, tazele, tek } from './veri';

const KLASOR = process.env.VERCEL ? join(import.meta.dirname, 'ornek') : 'sunucu/ornek';

export async function sifirla() {
  await islem(async () => {
    for (const t of ['gonderim', 'sicil', 'sayfa_istegi', 'defter', 'basvuru', 'bildirim', 'soru', 'bilgi', 'oturum', 'dosya', 'kullanici', 'gunluk']) await calistir(`DELETE FROM ${t}`);
    await calistir("DELETE FROM ayar WHERE anahtar <> 'sema'");
    await tazele();
  });
}

export async function tohumla() {
  // Yeni sürümle gelen ve düzeltilen bilgiler işlenir; komisyonun değiştirdiği yanıtların kaynağı farklı olduğu için onlara dokunulmaz.
  for (const [soru, yanit, kaynak] of BILGILER) {
    if (await tek('SELECT 1 FROM bilgi WHERE soru = ?', soru)) await calistir("UPDATE bilgi SET yanit = ?, kaynak = ? WHERE soru = ? AND kaynak <> 'Staj komisyonu'", yanit, kaynak, soru);
    else await ekle('INSERT INTO bilgi (soru, yanit, kaynak) VALUES (?, ?, ?)', soru, yanit, kaynak);
  }
  if (await tek('SELECT 1 FROM kullanici LIMIT 1')) return;
  if (!DEMO) {
    const e = process.env.YONETICI_EPOSTA, p = process.env.YONETICI_PAROLA;
    if (!e || !p || p.length < 10) throw new Error('İlk kurulum için YONETICI_EPOSTA ve en az 10 karakterlik YONETICI_PAROLA ortam değişkenlerini ayarla.');
    await ekle("INSERT INTO kullanici (rol, ad, eposta, parola) VALUES ('yonetici', 'Yönetici', ?, ?)", e.toLowerCase(), await parolaOzetle(p));
    return;
  }
  const cozum = JSON.parse(readFileSync(join(KLASOR, 'cozum.json'), 'utf8'));
  // Deneme hesaplarına yalnızca giriş sayfasındaki düğmelerle girilir; parolaları rastgeledir.
  const parola = await parolaOzetle(randomBytes(24).toString('base64'));
  const kisi = (rol: string, ad: string, eposta: string, no: string | null) => ekle('INSERT INTO kullanici (rol, ad, eposta, ogrenci_no, parola, demo) VALUES (?, ?, ?, ?, ?, 1)', rol, ad, eposta, no, parola);
  const dosya = (sahip: number, yol: string, ad: string) => ekle("INSERT INTO dosya (sahip, ad, tur, veri) VALUES (?, ?, 'application/pdf', ?)", sahip, ad, readFileSync(join(KLASOR, yol)));
  const bildirim = (k: number, b: string, m: string, y: string, t: string, okundu = 1) => ekle('INSERT INTO bildirim (kullanici, baslik, metin, baglanti, okundu, tarih) VALUES (?, ?, ?, ?, ?, ?)', k, b, m, y, okundu, t);
  await islem(async () => {
    const deniz = await kisi('ogrenci', 'Deniz Örnek', 'deniz.ornek@example.com', '202313709945');
    const yon = await kisi('yonetici', 'Staj Komisyonu', 'komisyon@example.com', null);
    await kisi('danisman', 'Dr. Aylin Deneme', 'danisman@example.com', null);
    await bildirim(deniz, 'Hoş geldin', 'Staj başvurunu buradan yapabilir, her aşamayı izleyebilirsin.', 'stajlarim', '2026-07-10T09:00:00', 0);
    const OGR: [string, string, 1 | 2][] = [
      ['Elif Deneme', '202313709911', 1], ['Kerem Sınama', '202313709918', 1], ['Zeynep Taslak', '202213709927', 2], ['Mert Numune', '202313709933', 1], ['Selin Prova', '202213709939', 2], ['Bora Kurgu', '202313709946', 1],
      ['Derya Temsil', '202313709952', 1], ['Can Farazi', '202213709958', 2], ['Nil Örnekli', '202213709964', 1], ['Ozan Uydurma', '202213709971', 1], ['Ada Varsayım', '202113709977', 2],
    ];
    for (const [i, [ad, no, staj]] of OGR.entries()) {
      const n = i + 1, eski = n > 8;
      const id = await kisi('ogrenci', ad, `${no}@example.com`, no);
      const d: Denetim = cozum[`basvuru-${n}.pdf`];
      const yukleme = eski ? '2025-06-05' : '2026-07-09';
      const h = await hesapla(d, { id, no }, yukleme, staj);
      const b = await ekle('INSERT INTO basvuru (ogrenci, staj, durum, dosya, firma, baslama, bitis, denetim, ozet, uyarilar, yukleme, gonderildi, dogrulandi, buroya, obs) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, staj, eski ? 'onaylandi' : 'inceleniyor', await dosya(id, `basvuru-${n}.pdf`, `EK-1 ${ad}.pdf`), h.firma, h.baslama, h.bitis, JSON.stringify(d), JSON.stringify(h.ozet), JSON.stringify(h.uyarilar), yukleme, `${yukleme}T1${n % 10}:20:00`,
        eski || n <= 4 || n === 8 ? 1 : 0, eski ? '2025-06-10T10:00:00' : null, n === 11 ? '2025-10-20T14:00:00' : null);
      if (!eski) continue;
      const c = cozum[`defter-${n}.pdf`];
      await ekle('INSERT INTO defter (basvuru, dosya, durum, sayfalar, ozet, yuklendi) VALUES (?, ?, ?, ?, ?, ?)', b, await dosya(id, `defter-${n}.pdf`, `Staj defteri ${ad}.pdf`), n === 9 ? 'incelemede' : 'kabul', JSON.stringify(c.sayfalar), JSON.stringify(c.ozet), '2025-09-25T11:00:00');
      if (n > 9) await ekle('INSERT INTO sicil (basvuru, dosya, raf, notlar, yuklendi) VALUES (?, ?, ?, ?, ?)', b, await dosya(yon, `sicil-${n}.pdf`, `Sicil fişi ${ad}.pdf`), `2025-A-${n}`, 'Devam A, Sorumluluk A, Zamanında yapma B, Grup çalışması A, Gelişme isteği A', '2025-10-02T10:00:00');
    }
    await bildirim(yon, 'Yeni başvurular', 'İncelenmeyi bekleyen 8 başvuru var.', 'basvurular', '2026-07-10T09:00:00', 0);
    const soru = 'Staj yaptığım firma taşınırsa yeni adresi bildirmem gerekir mi?';
    await ekle("INSERT INTO soru (kullanici, metin, yanit, durum, kaynak, tarih) VALUES (?, ?, '', 'bekliyor', '', ?)", (await tek("SELECT id FROM kullanici WHERE ogrenci_no = '202313709911'"))!.id, soru, '2026-07-09T16:10:00');
    await bildirim(yon, 'Botun yanıtlayamadığı soru', soru, 'sorular', '2026-07-09T16:10:00', 0);
  });
}
