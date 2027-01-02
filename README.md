# BAUN Staj Sistemi

Balıkesir Üniversitesi Bilgisayar Mühendisliği yaz stajı sürecini tek sitede toplayan ödev projesi: EK-1 formunun otomatik denetimi, online başvuru, toplu onay, staj defteri, sicil fişi arşivi, OBS listesi ve soru-cevap asistanı.

> Deneme sürümündeki bütün kişi, firma ve belgeler uydurmadır. Üniversitenin resmî sistemi değildir.

## Modüller

| Modül | Ne yapar |
|---|---|
| Staj rehberi | Açılış sayfasından "Nasıl staj yaparım?" adımlarına, doldurulacak belgelere, el kitabına, yönergeye ve sık sorulanlara götürür. |
| Takvim | Başlangıç gününden 20 iş gününü sayar, son tarihleri gösterir, takvim dosyası verir. |
| Hızlı denetim | EK-1 formunu giriş istemeden 25 maddeye göre inceler. Belge tarayıcıdan çıkmaz. |
| Başvuru | Öğrenci formu yükler, hataları göndermeden görür. Katılmadığı madde için komisyona açıklama yazabilir. Komisyon düzeltme isteyince gerekçeler öğrenciye gider. |
| Toplu onay | Komisyonun tarayıcısı belgeleri yeniden okur. Yalnızca 25 maddesi de sorunsuz çıkan başvurular topluca onaylanır, tek Excel dosyası büro adresine gönderilir. |
| Staj defteri | Boş, kısa, tarihsiz, imzasız ve iş günü dışı sayfaları bulur, defterden cümle seçerek özet çıkarır. Yalnızca hatalı sayfalar yeniden istenebilir. |
| Sicil fişi | Zarfla gelen fiş taranıp arşive eklenir, aranabilir. Öğrenciye açılmaz. |
| OBS listesi | Belgeleri tamamlanan öğrenciler danışmana liste ve Excel olarak sunulur. Listede kimlik numarası yoktur. |
| Bildirimler | Site içinde her aşamada. E-posta ve Telegram, sunucu ayarları girilince çalışır. |
| Staj asistanı | Soru sor sayfasında ve sağ alttaki pencerede sohbet eder. Bilgi bankası ve akademik takvimden yanıt verir, konu dışını reddeder. Bilmediğini komisyona iletir, komisyonun yanıtını öğrenir. |
| İşlem günlüğü | Komisyon üyelerinin onay, belge açma ve ayar işlemlerini kaydeder. |

## Kişisel veri

- Belge okuma, OCR, denetim ve özet kullanıcının tarayıcısında yapılır. Hiçbir belge ya da soru dışarıdaki bir yapay zekâ servisine gönderilmez. İstenirse aynı bilgisayardaki Ollama modeli ikinci görüş verir.
- Başvurusu yapılan dosyalar sitenin kendi veritabanında durur. **Gerçek evrak kullanılacaksa site üniversitenin kendi sunucusuna kurulmalıdır**; Vercel ve Neon yurt dışı bulut hizmetleridir, oradaki yayın yalnızca uydurma evrak içindir.

## Çalıştırma

Node.js 22 ya da üstü gerekir. Ayrıca veritabanı kurmak gerekmez: `DATABASE_URL` yoksa gömülü Postgres (PGlite) kullanılır.

```bash
npm install
npm run build
DEMO=1 npm start        # http://localhost:3000, uydurma kayıtlarla
npm test                # kural ve asistan testleri
npm run test:uctan      # örnek belgelerin okunması (playwright gerekir)
npm run test:sistem     # başvurudan OBS'ye bütün akış (playwright gerekir)
```

Windows'ta (PowerShell): `$env:DEMO=1; npm start`

## Yayın (Vercel)

1. Vercel'de bu depoyu içe aktarıp **Deploy** de. Rehber, takvim ve hızlı denetim hemen çalışır.
2. Projenin **Storage** sekmesinden **Neon (Postgres)** ekle, bölge olarak **Frankfurt** seç ve projeye bağla. `DATABASE_URL` kendiliğinden eklenir.
3. **Deployments → Redeploy** de. Tablolar ve uydurma kayıtlar ilk ziyarette oluşur, sonra kalıcıdır.

Ana dala gönderilen her değişiklik kendiliğinden yayınlanır. `scripts/vercel.mjs` yayın çıktısını (Build Output API) üretir: statik site CDN'den, `/api` tek bir Node.js işlevinden sunulur. Vercel tek istekte en çok 4,5 MB kabul ettiği için dosyalar 4 MB'lık parçalarla yüklenir; belge sınırı 30 MB'tır. Deneme verileri Ayarlar sayfasından sıfırlanabilir.

### Ortam değişkenleri

| Ad | Anlamı |
|---|---|
| `DEMO=1` | Uydurma kayıtlar ve tek tıkla deneme girişi. Kapalıyken `YONETICI_EPOSTA` ve `YONETICI_PAROLA` (en az 10 karakter) ilk yöneticiyi oluşturur. Vercel'de varsayılan olarak açıktır. |
| `DATABASE_URL` | Postgres bağlantı adresi. Gerçek kullanımda üniversitenin kendi Postgres sunucusu yazılır. |
| `VERITABANI` | `DATABASE_URL` yokken gömülü veritabanının klasörü, varsayılan `veri/staj` |
| `SMTP_URL`, `EPOSTA_KIMDEN` | E-posta gönderimi |
| `TELEGRAM_BOT_TOKEN` | Telegram bildirimleri |
| `NODE_ENV=production` | Oturum çerezi yalnızca HTTPS ile gönderilir |

## Kod

- `src/denetim`: 25 kural, akademik takvim. Tarayıcı ve sunucu aynı kodu kullanır.
- `src/okuma`: PDF, tarama, el yazısı, kaşe ve imza okuma (pdf.js, PP-OCRv6, Tesseract).
- `src/ortak`: ortak tipler, soru-cevap asistanı ve bilgi bankası, karar hesabı, defter denetimi ve özeti.
- `src/arayuz`: ekranlar (React).
- `sunucu`: API, oturum, veritabanı, Excel, bildirim (Hono, Postgres).
- `scripts/ornek_uret.py`, `scripts/evrak_uret.py`, `scripts/ornek_coz.mjs`: uydurma evrakları üretir ve çözer.

## Bilinen sınırlar

- El yazısı, ıslak kaşe ve imza kararı kesin değildir; emin olunmayan madde "Kontrol et" olur. Gerçek belgelerle doğruluk ölçülmedi.
- Defter özeti cümle seçerek çıkarılır. Kendi cümleleriyle özet için yerel Ollama modeli gerekir.
- Asistan yapay zekâ modeli değil, arama ve takvim hesabıdır. Bilmediğini uydurmaz, komisyona iletir.
- WhatsApp bildirimi yoktur (ücretli iş hesabı gerekir). OBS'ye doğrudan bağlantı yoktur, liste elle işlenir.
- Kurallar dosyası teslim için 20 gün, Staj Yönetim Sistemi 10 gün diyor. Varsayılan 20'dir, Ayarlar'dan değişir.
- 2027-28 akademik takvimi yayımlanınca Ayarlar'dan eklenmelidir.
