# EK-1 Denetim

Balıkesir Üniversitesi Bilgisayar Mühendisliği yaz stajı kabul formunu (EK-1, KDYS.FR.0296) staj komisyonunun 25 kuralına göre denetleyen web sitesi. Her madde için **doğru / yanlış** kararı, gerekçesi ve nasıl düzeltileceği gösterilir.

**Belge bilgisayardan çıkmaz.** Okuma, OCR ve denetim tarayıcıda yapılır; sunucu ve veritabanı yoktur. Sayfanın güvenlik politikası (CSP) başka adreslere bağlantıyı engeller, yalnızca aynı bilgisayardaki yerel modele izin verir.

## Nasıl çalışır?

1. **Açma:** PDF sayfası 288 dpi görüntüye çevrilir, metin katmanı ve gömülü resimlerin yeri okunur. JPG ve PNG de yüklenebilir.
2. **Hizalama:** Matbu sözcükler boş formla eşleştirilir (RANSAC). Eğik, yan dönmüş ya da perspektifli sayfa düzleştirilir, büyümüş satırların kaydırdığı hücreler düzeltilir.
3. **Okuma:** Bilgisayarda doldurulmuş formda metin katmanı, taranmış formda hücre hücre OCR (Tesseract) kullanılır.
4. **Kaşe ve imza:** Kutuya eklenmiş PDF resmi, dijital imza, dikdörtgen zemin izi ve mürekkep tonunun değişimi incelenir. Aynı görselin başka belgede tekrarı bildirilir.
5. **Karar:** Kesin kurallar kodla uygulanır (`src/denetim`). Okuma güveni düşükse madde "Kontrol et" olarak işaretlenir; okunan değer ve karar elle düzeltilebilir.
6. **Yerel yapay zekâ (isteğe bağlı):** Ayarlardan açılırsa emin olunamayan yerler aynı bilgisayardaki Ollama görsel dil modeline sorulur.

## Çalıştırma

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # kural testleri
npm run build && npm run test:uctan   # örnek belgelerle tarayıcı testi (playwright gerekir)
```

## Bilinen sınırlar

- El yazısını OCR güvenilir okuyamaz. Bu alanlar "Kontrol et" olur; yerel model açılabilir ya da değer elle yazılabilir.
- Islak kaşe ve imza kararı görüntüye dayalı bir tahmindir. Testler uydurma örneklerle yapıldı, gerçek belgelerle ölçülmedi.
- Yerel model `qwen2.5vl:3b` ile bir örnekte denendi: matbu değerleri doğru okudu, ekran kartsız bilgisayarda belge başına yaklaşık 3 dakika sürdü.
- 2027-28 akademik takvimi yayımlanınca `src/denetim/takvim.ts` güncellenmelidir. Yaz dönemleri ve dinî bayramlar bu dosyadadır.
- Kurallar dosyası teslim için 20 gün, Staj Yönetim Sistemi 10 gün diyor. Varsayılan 20'dir, ayarlardan değişir.

Örnek belgelerdeki kişi ve firma bilgileri uydurmadır (`scripts/ornek_uret.py`).
