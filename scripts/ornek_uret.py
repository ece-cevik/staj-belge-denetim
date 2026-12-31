"""Uydurma bilgilerle örnek EK-1 belgeleri üretir. Hiçbir gerçek kişi ya da firmaya ait veri yoktur.

Kullanım: python3 scripts/ornek_uret.py   (reportlab, pypdf, pypdfium2, pillow, numpy gerekir)
"""
import io, math, random, sys
from pathlib import Path
import numpy as np
import pypdfium2
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pypdf import PdfReader, PdfWriter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

KOK = Path(__file__).resolve().parent.parent
FORM = KOK / 'test/form'
CIKTI = KOK / 'public/ornekler'
TEST = KOK / 'test/belgeler'
YAZI = '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'
KALIN = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
pdfmetrics.registerFont(TTFont('Y', YAZI))
H = 841.92

YER = dict(
    revizyonTarihi=(471, 62), tc=(161, 230), ogrenciAd=(161, 245), dogum=(161, 264), ogrenciNo=(161, 283), once=(400, 232),
    iletisim=(400, 283, 7.2), firmaAd=(145, 312), faaliyet=(145, 329), firmaTel=(145, 343), firmaEposta=(145, 373), calisan=(145, 388),
    muhendis=(145, 406), yurtdisi=(435, 312), baslama=(435, 329), bitis=(435, 343), tur=(435, 364), cumartesi=(435, 388), ucret=(435, 406),
    yetkiliAd=(123, 438), unvan=(123, 453), yetkiliEposta=(123, 467), yetkiliTel=(123, 482), onay=(68, 632),
)
TEMEL = dict(
    tc='10000000146 / T.C.', ogrenciAd='Deniz Örnek', dogum='14.03.2005', ogrenciNo='202313709945', once='Yok',
    iletisim='deniz.ornek@example.com / 0532 000 00 00', firmaAd='Örnek Yazılım A.Ş.', faaliyet='Yazılım geliştirme',
    firmaTel='0266 000 00 00', firmaEposta='bilgi@example.com', calisan='45', muhendis='12 (Bilgisayar Mühendisi)', yurtdisi='H',
    baslama='03.08.2026', bitis='28.08.2026', tur='Staj I - 20 gün', cumartesi='H', ucret='H', yetkiliAd='Ali Deneme',
    unvan='Yazılım Müdürü', yetkiliEposta='ali.deneme@example.com', yetkiliTel='0532 000 00 01', onay='01.07.2026',
)


def doldur(form, degerler, resimler=()):
    b = io.BytesIO()
    c = canvas.Canvas(b, pagesize=(595.32, H))
    for ad, v in degerler.items():
        if not v:
            continue
        x, y, *boy = YER[ad]
        c.setFont('Y', boy[0] if boy else 9.5)
        c.drawString(x, H - y, v)
    for img, (x, y, w, h) in resimler:
        c.drawImage(ImageReader(img), x, H - y - h, w, h, mask='auto')
    c.save()
    s = PdfReader(FORM / form).pages[0]
    s.merge_page(PdfReader(io.BytesIO(b.getvalue())).pages[0])
    w = PdfWriter()
    w.add_page(s)
    o = io.BytesIO()
    w.write(o)
    return o.getvalue()


def murekkep(boyut, ciz, renk, tohum):
    """Koyuluğu yer yer değişen, kenarı hafif dağınık mürekkep katmanı."""
    r = np.random.default_rng(tohum)
    m = Image.new('L', boyut, 0)
    ciz(ImageDraw.Draw(m))
    m = m.filter(ImageFilter.GaussianBlur(0.8))
    kaba = Image.fromarray(r.integers(120, 256, (boyut[1] // 14 + 2, boyut[0] // 14 + 2), dtype=np.uint8)).resize(boyut, Image.BICUBIC)
    a = np.asarray(m, float) / 255 * np.asarray(kaba, float) / 255
    k = Image.new('RGBA', boyut, renk + (0,))
    k.putalpha(Image.fromarray((a * 255).clip(0, 255).astype(np.uint8)))
    return k


def imza(w, h, tohum, renk=(28, 48, 140)):
    r = random.Random(tohum)
    n = [(w * (0.06 + 0.88 * i / 11), h * (0.5 + (0.42 if i % 2 else -0.42) * r.uniform(0.35, 1))) for i in range(12)]

    def ciz(d):
        for i in range(len(n) - 3):
            for t in range(40):
                u = t / 40
                p = [0.5 * (2 * n[i + 1][j] + (n[i + 2][j] - n[i][j]) * u + (2 * n[i][j] - 5 * n[i + 1][j] + 4 * n[i + 2][j] - n[i + 3][j]) * u * u
                            + (3 * n[i + 1][j] - n[i][j] - 3 * n[i + 2][j] + n[i + 3][j]) * u ** 3) for j in (0, 1)]
                k = h * 0.022 * (1.1 + 0.5 * math.sin(i + u * 5))
                d.ellipse((p[0] - k, p[1] - k, p[0] + k, p[1] + k), fill=255)
    return murekkep((w, h), ciz, renk, tohum)


def kase(w, h, satirlar, tohum, renk=(40, 50, 150)):
    def ciz(d):
        b = int(h / (len(satirlar) + 0.8))
        for i, s in enumerate(satirlar):
            boy = int(b * (0.86 if i == 0 else 0.68))
            f = ImageFont.truetype(KALIN, boy)
            while f.getlength(s) > w * 0.94:
                boy -= 1
                f = ImageFont.truetype(KALIN, boy)
            d.text((w / 2, b * (i + 0.9)), s, fill=255, font=f, anchor='mm')
    return murekkep((w, h), ciz, renk, tohum)


def kagida(pdf, dpi=200):
    return pypdfium2.PdfDocument(pdf)[0].render(scale=dpi / 72).to_pil().convert('RGB')


def bas(sayfa, katman, x, y, aci=0):
    k = katman.rotate(aci, expand=True, resample=Image.BICUBIC)
    o = sayfa.width / 595.32
    sayfa.paste(k, (int(x * o), int(y * o)), k)


def tara(im, aci=0.6, tohum=1):
    r = np.random.default_rng(tohum)
    im = im.rotate(aci, resample=Image.BICUBIC, fillcolor=(250, 250, 248))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.6)), float) * np.array([0.975, 0.97, 0.955])
    return Image.fromarray((a + r.normal(0, 3, a.shape)).clip(0, 255).astype(np.uint8))


def kaydet(im, yol, dpi=200):
    im.save(yol, 'PDF', resolution=dpi, quality=80) if yol.suffix == '.pdf' else im.save(yol, quality=85)


KASE = ['ÖRNEK YAZILIM A.Ş.', 'Ali DENEME', 'Yazılım Müdürü', 'Tel: 0266 000 00 00']


def islak(sayfa, t=1):
    o = sayfa.width / 595.32
    bas(sayfa, kase(int(98 * o), int(38 * o), KASE, t), 440, 444, 2)
    bas(sayfa, imza(int(80 * o), int(36 * o), t + 5), 476, 447, 4)
    bas(sayfa, imza(int(75 * o), int(26 * o), t + 9), 180, 607, 3)


def el_yazisi(sayfa, degerler, tohum, renk=(45, 45, 60)):
    """Değerleri el yazısı yazı tipiyle, hafif eğik ve düzensiz basar."""
    from fontTools.ttLib import TTFont as F
    f = F(KOK / 'node_modules/@fontsource/caveat/files/caveat-latin-700-normal.woff2')
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    o = sayfa.width / 595.32
    r = random.Random(tohum)
    for ad, v in degerler.items():
        x, y, *_ = YER[ad]
        for i, satir in enumerate(v.split('\n')):
            boy = 13.5 if '\n' not in v else 11
            yazi = ImageFont.truetype(io.BytesIO(b.getvalue()), int(boy * o))
            w, h = int(yazi.getlength(satir)) + 20, int(boy * 1.5 * o)
            k = murekkep((w, h), lambda d: d.text((8, 0), satir, fill=255, font=yazi), renk, tohum + i)
            bas(sayfa, k, x + r.uniform(0, 3), y - boy * 1.02 + i * 10.5 - (6 if '\n' in v else 0), r.uniform(-0.8, 0.8))


def main():
    CIKTI.mkdir(parents=True, exist_ok=True)
    TEST.mkdir(parents=True, exist_ok=True)
    s = kagida(doldur('EK-1.pdf', TEMEL))
    islak(s)
    kaydet(tara(s), CIKTI / 'ornek-1-sorunsuz.pdf')

    # Bilgisayarda doldurulmuş, kaşe ve imza resim olarak eklenmiş
    zemin = Image.new('RGB', (420, 170), (236, 240, 232))
    k = kase(400, 150, KASE, 3)
    zemin.paste(k, (10, 10), k)
    im = Image.new('RGB', (300, 110), (214, 232, 205))
    g = imza(280, 100, 8)
    im.paste(g, (10, 5), g)
    d = dict(TEMEL, iletisim='deniz.ornek@example.com', firmaTel='612 1400', muhendis='18', yurtdisi='', yetkiliTel='')
    (CIKTI / 'ornek-2-yapistirma-kase.pdf').write_bytes(doldur('EK-1.pdf', d, [(zemin, (425, 444, 100, 39)), (im, (180, 606, 80, 26))]))

    d = dict(TEMEL, tc='10000000147', ogrenciNo='201213709945', revizyonTarihi='14/07/2026', baslama='20.07.2026', bitis='21.08.2026', onay='05.07.2026', firmaEposta='')
    s = kagida(doldur('EK-1.pdf', d))
    o = s.width / 595.32
    bas(s, kase(int(98 * o), int(38 * o), KASE, 4), 440, 444, -2)
    kaydet(tara(s, -0.9, 2), CIKTI / 'ornek-3-tarih-hatali.pdf')
    (CIKTI / 'ornek-4-donem-ici.pdf').write_bytes((FORM / 'EK-1A.pdf').read_bytes())

    # Öğrenci kısmı bilgisayarda (yazı hücre çizgisine değiyor), firma kısmı el yazısıyla doldurulmuş
    EL = ['firmaAd', 'faaliyet', 'firmaTel', 'firmaEposta', 'calisan', 'muhendis', 'yetkiliAd', 'unvan', 'yetkiliEposta', 'yetkiliTel']
    eski = {k: YER[k] for k in ('tc', 'ogrenciAd', 'ogrenciNo', 'iletisim', 'baslama', 'bitis', 'onay')}
    for k in eski:
        YER[k] = (YER[k][0] - 2, YER[k][1] - 4.2, *YER[k][2:])
    YER['onay'] = (64, 632)
    s = kagida(doldur('EK-1.pdf', {k: v for k, v in TEMEL.items() if k not in EL}))
    YER.update(eski)
    el_yazisi(s, dict(firmaAd='DENEME OYUN LTD', faaliyet='Oyun, Mobil', firmaTel='0266 000 00 00', firmaEposta='info@example.com', calisan='5',
                      muhendis='2 Makine\n3 Bilgisayar', yetkiliAd='Dr. Ali Deneme', unvan='CTO', yetkiliEposta='ali@example.com', yetkiliTel='532 000 00 01'), 40)
    o = s.width / 595.32
    bas(s, kase(int(118 * o), int(38 * o), KASE, 41, (110, 110, 115)), 432, 440, 1)
    bas(s, imza(int(80 * o), int(36 * o), 46, (40, 40, 45)), 470, 446, 4)
    bas(s, imza(int(75 * o), int(26 * o), 50, (40, 40, 45)), 180, 607, 3)
    kaydet(tara(s, 0.3, 9), CIKTI / 'ornek-5-el-yazisi.pdf')

    # Yalnızca testlerde kullanılan zor koşullar
    s = kagida(doldur('EK-1.pdf', TEMEL), 220)
    islak(s, 20)
    w, h = s.size
    foto = Image.new('RGB', (w + 300, h + 300), (92, 74, 60))
    foto.paste(s, (150, 150))
    W, Y = foto.size
    es = []
    kose = [(0, 0), (W, 0), (W, Y), (0, Y)]
    kaynak = [(40, 60), (W - 90, 20), (W - 20, Y - 70), (100, Y - 20)]
    for (x, y), (u, v) in zip(kose, kaynak):
        es += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    kat = np.linalg.solve(np.array(es, float), np.array(kaynak, float).reshape(8))
    foto = foto.transform(foto.size, Image.PERSPECTIVE, tuple(kat), Image.BICUBIC)
    golge = np.linspace(0.72, 1.0, W)[None, :, None]
    foto = Image.fromarray((np.asarray(foto, float) * golge).clip(0, 255).astype(np.uint8))
    kaydet(tara(foto, 0, 3).rotate(90, expand=True), TEST / 'telefon-foto.jpg')
    # Word'de uzun yazılan firma adı satırı büyütmüş, altındaki her şey aşağı kaymış
    s = kagida(doldur('EK-1.pdf', TEMEL))
    islak(s, 30)
    o = s.width / 595.32
    y, ek = int(315 * o), int(24 * o)
    b = Image.new('RGB', s.size, 'white')
    b.paste(s.crop((0, 0, s.width, y)), (0, 0))
    b.paste(s.crop((0, y - 1, s.width, y)).resize((s.width, ek)), (0, y))
    b.paste(s.crop((0, y, s.width, s.height - ek)), (0, y + ek))
    kaydet(tara(b, 0.4, 6), TEST / 'buyumus-satir.pdf')
    # Resim yapıştırılıp sonra tek görüntüye düzleştirilmiş
    kaydet(tara(kagida(doldur('EK-1.pdf', TEMEL, [(zemin, (425, 444, 100, 39)), (im, (180, 606, 80, 26))])), 0.3, 5), TEST / 'duzlesmis-yapistirma.pdf')
    (TEST / 'imzasiz-dijital.pdf').write_bytes(doldur('EK-1.pdf', TEMEL))


if __name__ == '__main__':
    main()
