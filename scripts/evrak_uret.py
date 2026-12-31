"""Deneme sürümünün uydurma evraklarını üretir: başvuru formları, staj defterleri, sicil fişleri.

Kullanım: python3 scripts/evrak_uret.py   (ornek_uret.py ile aynı paketler gerekir)
"""
import io, sys
from datetime import date, timedelta
from pathlib import Path
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
sys.path.insert(0, str(Path(__file__).parent))
from ornek_uret import TEMEL, CIKTI, KOK, bas, doldur, imza, islak, kagida, kase, tara

HEDEF = KOK / 'sunucu/ornek'
D = '/usr/share/fonts/truetype/liberation/LiberationSans-%s.ttf'
pdfmetrics.registerFont(TTFont('S', D % 'Regular'))
pdfmetrics.registerFont(TTFont('SB', D % 'Bold'))
W, H = 595.32, 841.92

# ad, numara, firma, başlama, bitiş, onay, tür, form türü
KISILER = [
    ('Elif Deneme', '202313709911', 'Kurgu Bilişim Ltd.', '03.08.2026', '28.08.2026', '02.07.2026', 'Staj I - 20 gün', ''),
    ('Kerem Sınama', '202313709918', 'Numune Yazılım A.Ş.', '03.08.2026', '28.08.2026', '01.07.2026', 'Staj I - 20 gün', ''),
    ('Zeynep Taslak', '202213709927', 'Farazi Teknoloji A.Ş.', '10.08.2026', '04.09.2026', '03.07.2026', 'Staj II - 20 gün', ''),
    ('Mert Numune', '202313709933', 'Temsili Robotik Ltd.', '03.08.2026', '28.08.2026', '06.07.2026', 'Staj I - 20 gün', ''),
    ('Selin Prova', '202213709939', 'Örnek Siber Güvenlik', '03.08.2026', '28.08.2026', '02.07.2026', 'Staj II - 20 gün', ''),
    ('Bora Kurgu', '202313709946', 'Deneme Oyun Ltd.', '03.08.2026', '28.08.2026', '07.07.2026', 'Staj I - 20 gün', ''),
    ('Derya Temsil', '202313709952', 'Kurgu Bilişim Ltd.', '03.08.2026', '04.09.2026', '02.07.2026', 'Staj I - 20 gün', 'imzasiz'),
    ('Can Farazi', '202213709958', 'Numune Yazılım A.Ş.', '03.08.2026', '28.08.2026', '01.07.2026', 'Staj II - 20 gün', 'yapistirma'),
    ('Nil Örnekli', '202213709964', 'Farazi Teknoloji A.Ş.', '07.07.2025', '04.08.2025', '02.06.2025', 'Staj I - 20 gün', ''),
    ('Ozan Uydurma', '202213709971', 'Temsili Robotik Ltd.', '07.07.2025', '04.08.2025', '03.06.2025', 'Staj I - 20 gün', ''),
    ('Ada Varsayım', '202113709977', 'Örnek Siber Güvenlik', '07.07.2025', '04.08.2025', '04.06.2025', 'Staj II - 20 gün', ''),
]

KONULAR = [
    ('Kurum tanıtımı ve çalışma ortamı', 'Stajımın ilk gününde kurumun birimleri ve çalışma düzeni tanıtıldı. Yazılım ekibinin haftalık planlama toplantısına katıldım. Bana ayrılan bilgisayara Git, Node.js ve PostgreSQL kurdum. Staj sorumlum, geliştireceğim stok takip uygulamasının kapsamını anlattı.'),
    ('Gereksinim analizi', 'Stok takip uygulaması için gereksinimleri çıkardık. Depo sorumlusu ile görüşüp günlük iş akışını dinledim. Kullanıcı hikâyelerini yazdım ve önceliklerine göre sıraladım. En önemli gereksinim, ürün giriş ve çıkışının barkodla yapılabilmesiydi.'),
    ('Veritabanı tasarımı', 'PostgreSQL üzerinde ürün, depo ve hareket tablolarını tasarladım. Tablolar arasındaki ilişkileri varlık ilişki şemasında gösterdim. Yinelenen veriyi önlemek için üçüncü normal forma kadar indirgeme yaptım. Tasarımı staj sorumlumla gözden geçirdik.'),
    ('Sürüm kontrolü ve dal yönetimi', 'Git ile dal açma, birleştirme ve çakışma çözme üzerinde çalıştım. Ekipte her iş için ayrı dal açılıyor ve kod incelemesinden sonra birleştiriliyor. İlk birleştirme isteğimi gönderdim. Gelen yorumlara göre değişken adlarını düzelttim.'),
    ('Sunucu tarafı giriş', 'Node.js ve Express ile sunucu projesini başlattım. Katmanlı bir klasör yapısı kurdum. Ürün listeleme ve ürün ekleme uçlarını yazdım. İstekleri Postman ile deneyip dönen durum kodlarını kontrol ettim.'),
    ('Veri doğrulama', 'Kullanıcıdan gelen verilerin doğrulanması üzerinde çalıştım. Eksik ya da hatalı alanlarda anlaşılır hata iletileri döndürdüm. SQL enjeksiyonunu önlemek için parametreli sorgular kullandım. Doğrulama kurallarını ortak bir modüle topladım.'),
    ('Kimlik doğrulama', 'Uygulamaya oturum açma özelliği ekledim. Parolaları düz metin yerine tuzlanmış özet olarak sakladım. Yönetici ve depo görevlisi rollerini ayırdım. Yetkisiz isteklerin reddedildiğini denemelerle gördüm.'),
    ('Birim testleri', 'Jest kullanarak servis katmanı için birim testleri yazdım. Stok miktarının sıfırın altına düşmemesi kuralını test ettim. İki testte hata buldum ve ilgili işlevleri düzelttim. Test kapsamı yüzde yetmişe ulaştı.'),
    ('Arayüz tasarımı', 'React ile ürün listesi ekranını hazırladım. Bileşenleri yeniden kullanılabilir olacak şekilde böldüm. Ekran okuyucularla uyum için etiketleri düzenledim. Tasarımı depo görevlisine gösterip görüşünü aldım.'),
    ('Arayüz ve sunucu bağlantısı', 'Arayüzü sunucu uçlarına bağladım. Yükleniyor ve hata durumlarını kullanıcıya gösterdim. Gereksiz istekleri azaltmak için arama kutusuna gecikme ekledim. Ağ sekmesinden istek sürelerini inceledim.'),
    ('Barkod okuma', 'Tarayıcı kamerasıyla barkod okuma özelliğini araştırdım. Açık kaynaklı bir kütüphaneyi projeye ekledim. Düşük ışıkta okuma oranı düştüğü için görüntüye karşıtlık artırma uyguladım. On üründen dokuzu ilk denemede okundu.'),
    ('Raporlama', 'Günlük stok hareketlerini özetleyen rapor ekranını yazdım. SQL gruplama ve pencere işlevlerini kullandım. Raporu Excel dosyası olarak indirme seçeneği ekledim. Büyük tabloda sorgu süresini ölçtüm.'),
    ('Sorgu iyileştirme', 'Yavaş çalışan rapor sorgusunu inceledim. Sorgu planında tablo taraması yapıldığını gördüm. Hareket tarihine dizin ekleyince süre 1,8 saniyeden 90 milisaniyeye indi. Dizinlerin yazma maliyetini de öğrendim.'),
    ('Kod inceleme', 'Ekip arkadaşlarımın kodlarını inceleme toplantısına katıldım. Yinelenen kodları ortak işlevlere taşıdım. ESLint kurallarını projeye uyguladım. Okunabilirliğin bakım süresine etkisini konuştuk.'),
    ('Docker ile paketleme', 'Uygulamayı Docker kapsayıcısına aldım. Çok aşamalı derleme ile imaj boyutunu küçülttüm. Veritabanı ve sunucuyu docker compose ile birlikte çalıştırdım. Ortam değişkenlerini dosyadan okuttum.'),
    ('Sürekli tümleştirme', 'Her kod gönderiminde testlerin çalışması için iş akışı hazırladım. Testler geçmeden birleştirmeyi engelledim. Derleme süresini önbellek kullanarak yarıya indirdim. Hatalı bir gönderimle akışı denedim.'),
    ('Güvenlik kontrolü', 'OWASP ilk on listesini inceledim ve uygulamamı buna göre gözden geçirdim. Eksik olan istek sınırlamasını ekledim. Bağımlılıklardaki bilinen açıkları taradım. İki kütüphaneyi güncelledim.'),
    ('Kullanıcı denemesi', 'Uygulamayı depo görevlisiyle birlikte denedik. Ürün arama ekranında iki adımın fazla olduğunu fark ettik. Akışı sadeleştirip yeniden denedik. Bir ürünün kaydedilmesi ortalama on iki saniyeye indi.'),
    ('Belgeleme', 'Projenin kurulum ve kullanım belgelerini yazdım. API uçlarını örnek istek ve yanıtlarla açıkladım. Veritabanı şemasını güncelledim. Belgeyi projeyi bilmeyen bir ekip üyesi izleyerek kurulumu tamamladı.'),
    ('Sunum ve kapanış', 'Hazırladığım uygulamayı ekibe sundum. Gelen soruları yanıtladım ve geliştirme önerilerini not aldım. Kaynak kodu ve belgeleri teslim ettim. Staj boyunca bir yazılımın gereksinimden yayına kadar olan sürecini öğrendim.'),
]


def png(im):
    b = io.BytesIO()
    im.save(b, 'PNG')
    b.seek(0)
    return ImageReader(b)


def sar(c, metin, x, y, en, font='S', boy=12, ara=18):
    c.setFont(font, boy)
    satir = ''
    for s in metin.split():
        d = f'{satir} {s}'.strip()
        if pdfmetrics.stringWidth(d, font, boy) > en:
            c.drawString(x, y, satir)
            y -= ara
            satir = s
        else:
            satir = d
    c.drawString(x, y, satir)
    return y - ara


def is_gunleri(bas_):
    g = bas_
    while True:
        if g.weekday() < 5 and (g.month, g.day) not in ((7, 15), (8, 30)):
            yield g
        g += timedelta(1)


def defter(yol, ad, no, firma, tur, bas_, hatali=True):
    c = canvas.Canvas(str(yol), pagesize=(W, H), pageCompression=1)
    c.setFillColorRGB(.29, .67, .78); c.rect(0, H - 40, W, 40, 0, 1); c.rect(0, 0, W, 70, 0, 1); c.setFillColorRGB(0, 0, 0)
    for y, s, b in ((760, 'T.C.', 18), (735, 'BALIKESİR ÜNİVERSİTESİ', 18), (710, 'MÜHENDİSLİK FAKÜLTESİ', 18), (640, 'STAJ DEFTERİ', 28), (560, 'BÖLÜM : Bilgisayar Mühendisliği', 15)):
        c.setFont('SB', b); c.drawCentredString(W / 2, y, s)
    for i, (a, v) in enumerate((('Adı – Soyadı', ad), ('T.C. Kimlik No', '10000000146'), ('Öğrenci No', no), ('Staj Türü', tur), ('Staj Yeri', firma))):
        c.setFont('SB', 12); c.drawString(130, 470 - i * 22, a); c.drawString(250, 470 - i * 22, ':'); c.setFont('S', 12); c.drawString(262, 470 - i * 22, v)
    c.setFont('S', 10); c.drawString(60, 150, 'ÖRNEK BELGE: Kişi, firma ve içerik uydurmadır.')
    c.showPage()
    k = png(kase(420, 150, [firma.upper().replace('I', 'I'), 'Ali DENEME', 'Yazılım Müdürü'], 11)); im = png(imza(320, 140, 17))
    g = is_gunleri(bas_)
    for i, (konu, yazi) in enumerate(KONULAR):
        gun = next(g)
        c.setFont('SB', 13); c.drawString(60, 780, konu)
        kisa = hatali and i == 8
        y = sar(c, 'Arayüz üzerinde çalıştım.' if kisa else yazi, 60, 752, 475)
        if not kisa:
            y = sar(c, 'Gün sonunda yaptıklarımı staj sorumlumla değerlendirdik ve ertesi günün işlerini planladık.', 60, y - 8, 475)
        c.rect(60, 62, 475, 78); c.line(60, 108, 320, 108); c.line(320, 62, 320, 140); c.line(490, 62, 490, 140)
        c.setFont('SB', 10); c.drawString(66, 122, 'Tarih:'); c.drawString(66, 90, 'Konu:')
        c.setFont('S', 10)
        if not (hatali and i == 13):
            c.drawString(104, 122, gun.strftime('%d.%m.%Y'))
        c.drawString(104, 90, konu)
        c.setFont('S', 7); c.drawCentredString(405, 67, '(Kaşe ve İmza)'); c.drawCentredString(512, 67, '(Sayfa No)')
        c.setFont('S', 11); c.drawCentredString(512, 100, str(i + 1))
        if not (hatali and i == 16):
            c.drawImage(k, 330, 84, 118, 42, mask='auto'); c.drawImage(im, 400, 80, 80, 36, mask='auto')
        c.showPage()
    c.save()


def sicil(yol, ad, no, firma, bas_, bit):
    c = canvas.Canvas(str(yol), pagesize=(W, H), pageCompression=1)
    for y, s in ((800, '-GİZLİ-'), (775, 'T.C. BALIKESİR ÜNİVERSİTESİ'), (760, 'MÜHENDİSLİK FAKÜLTESİ'), (745, 'BİLGİSAYAR MÜHENDİSLİĞİ BÖLÜMÜ'), (730, 'STAJ SİCİL FİŞİ')):
        c.setFont('SB', 11); c.drawCentredString(W / 2, y, s)
    sat = [('ÖĞRENCİNİN', ''), ('Adı-Soyadı:', ad), ('Öğrenci No:', no), ('İşletme Adı:', firma), ('Staj Konusu:', 'Stok takip uygulaması'), ('Çalıştığı Kısımlar:', 'Yazılım geliştirme'), ('Staj Tarihleri:', f'{bas_} - {bit}'),
           ('AMİRİN DEĞERLENDİRMESİ', ''), ('Devam Durumu', ': A'), ('Sorumluluk Duygusu', ': A'), ('İşi Vaktinde ve Tam Yapma', ': B'), ('Grup Çalışmasına Yatkınlık', ': A'), ('Kendisini Geliştirme İsteği', ': A'), ('AMİRİN', ''), ('Adı - Soyadı', 'Ali Deneme'), ('Unvanı', 'Yazılım Müdürü')]
    for i, (a, v) in enumerate(sat):
        y = 700 - i * 24
        c.setFont('S' if v else 'SB', 11); c.drawString(65, y, a); c.drawString(230, y, v)
    c.drawImage(png(kase(420, 150, [firma.upper(), 'Ali DENEME', 'Yazılım Müdürü'], 11)), 380, 330, 140, 50, mask='auto')
    c.drawImage(png(imza(320, 140, 17)), 430, 325, 90, 40, mask='auto')
    c.setFont('S', 9); c.drawString(65, 60, 'ÖRNEK BELGE: Kişi, firma ve değerlendirme uydurmadır.')
    c.save()


def main():
    HEDEF.mkdir(parents=True, exist_ok=True)
    for i, (ad, no, firma, b, e, onay, tur, tip) in enumerate(KISILER, 1):
        d = dict(TEMEL, ogrenciAd=ad, ogrenciNo=no, firmaAd=firma, baslama=b, bitis=e, onay=onay, tur=tur, iletisim=f'{ad.split()[0].lower().translate(str.maketrans("ışğüöç", "isguoc"))}@example.com / 0532 000 00 00')
        r = []
        if tip == 'yapistirma':
            from PIL import Image
            z = Image.new('RGB', (420, 170), (236, 240, 232)); k = kase(400, 150, [firma.upper(), 'Ali DENEME', 'Yazılım Müdürü'], 3); z.paste(k, (10, 10), k)
            m = Image.new('RGB', (300, 110), (214, 232, 205)); g = imza(280, 100, 8); m.paste(g, (10, 5), g)
            (HEDEF / f'basvuru-{i}.pdf').write_bytes(doldur('EK-1.pdf', d, [(z, (425, 444, 100, 39)), (m, (180, 606, 80, 26))]))
            continue
        s = kagida(doldur('EK-1.pdf', d), 180)
        if tip != 'imzasiz':
            islak(s, i * 7)
        tara(s, 0.3 if i % 2 else -0.4, i).save(HEDEF / f'basvuru-{i}.pdf', 'PDF', resolution=180, quality=70)
    defter(CIKTI / 'ornek-defter.pdf', 'Deniz Örnek', '202313709945', 'Örnek Yazılım A.Ş.', 'Staj I', date(2026, 8, 3))
    sicil(CIKTI / 'ornek-sicil-fisi.pdf', 'Deniz Örnek', '202313709945', 'Örnek Yazılım A.Ş.', '03.08.2026', '28.08.2026')
    for i in (9, 10, 11):
        ad, no, firma, b, e, _, tur, _ = KISILER[i - 1]
        defter(HEDEF / f'defter-{i}.pdf', ad, no, firma, tur[:-9], date(2025, 7, 7), hatali=i == 9)
        if i > 9:
            sicil(HEDEF / f'sicil-{i}.pdf', ad, no, firma, b, e)


if __name__ == '__main__':
    main()
