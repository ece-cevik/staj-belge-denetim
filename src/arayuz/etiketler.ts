import type { AlanId } from '../denetim/turler';

export const ALAN_ADI: Record<AlanId, string> = {
  ek: 'Sağ üstteki ibare', baslik: 'Form başlığı', dokumanNo: 'Doküman No', ilkYayin: 'İlk Yayın Tarihi', revizyonTarihi: 'Revizyon Tarihi',
  revizyonNo: 'Revizyon No', sayfaNo: 'Sayfa No', tc: 'T.C. Kimlik No / Uyruğu', ogrenciAd: 'Adı Soyadı', dogumTarihi: 'Doğum Tarihi',
  ogrenciNo: 'Öğrenci Numarası', oncekiStaj: 'Önceki stajlar', ogrenciIletisim: 'E-posta / Telefon', firmaAd: 'Firma adı', faaliyet: 'Faaliyet Alanı',
  firmaTel: 'Telefon No', faks: 'Faks No', firmaEposta: 'E-posta', calisan: 'Çalışan Sayısı', muhendis: 'Mühendis Sayısı', yurtdisi: 'Yurt dışı stajı mı?',
  baslama: 'Başlama Tarihi', bitis: 'Bitiş Tarihi', stajTuru: 'Staj türü ve gün sayısı', cumartesi: 'Cumartesi çalışılıyor mu?', ucret: 'Ücret alıyor mu?',
  yetkiliAd: 'Yetkilinin adı soyadı', unvan: 'Görev Unvanı', yetkiliEposta: 'Yetkilinin e-postası', yetkiliTel: 'Yetkilinin telefonu',
  onayTarihi: 'Onay tarihi', firmaKaseMetni: 'Firma kaşesindeki yazı', yetkiliKaseMetni: 'Kaşedeki yazı',
};
export const TUR_ADI = { kural: 'Kuralla karar', model: 'Anlam değerlendirmesi', pdf: 'Görüntü ve PDF incelemesi' } as const;
