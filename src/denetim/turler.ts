export type AlanId =
  | 'ek' | 'baslik'
  | 'dokumanNo' | 'ilkYayin' | 'revizyonTarihi' | 'revizyonNo' | 'sayfaNo'
  | 'tc' | 'ogrenciAd' | 'dogumTarihi' | 'ogrenciNo' | 'oncekiStaj' | 'ogrenciIletisim'
  | 'firmaAd' | 'faaliyet' | 'firmaTel' | 'faks' | 'firmaEposta' | 'calisan' | 'muhendis'
  | 'yurtdisi' | 'baslama' | 'bitis' | 'stajTuru' | 'cumartesi' | 'ucret'
  | 'yetkiliAd' | 'unvan' | 'yetkiliEposta' | 'yetkiliTel'
  | 'onayTarihi' | 'firmaKaseMetni' | 'yetkiliKaseMetni';

export type Kaynak = 'metin' | 'ocr' | 'model' | 'elle' | 'yok';

export interface Alan {
  deger: string;
  /** 0-1 arası okuma güveni. */
  guven: number;
  kaynak: Kaynak;
  /** Alanda mürekkep var; ne yazdığı okunamasa da boş değildir. */
  dolu?: boolean;
}

/** Kaşe ya da imza incelemesinin sonucu. */
export interface Iz {
  var: boolean;
  islak: boolean;
  yapistirma: boolean;
  /** Karar güvenilir mi, yoksa insan bakmalı mı? */
  emin: boolean;
  aciklama: string;
}

export interface Belge {
  alanlar: Partial<Record<AlanId, Alan>>;
  /** Firma bölümüne kaşe basılmış mı? */
  firmaKasesi: boolean;
  /** İmza/Kaşe kutusunda kaşe var mı, yetkili bölümünde okunabilen metin olabilir. */
  kase: Iz;
  yetkiliImza: Iz;
  ogrenciImza: Iz;
}

export interface Ayarlar {
  /** Yükleme ile staj başlangıcı arasında gereken en az gün. */
  teslimGunu: number;
  /** YYYY-MM-DD */
  yuklemeTarihi: string;
}

export type Karar = 'dogru' | 'yanlis' | 'kapsamdisi';

export interface Sonuc {
  no: number;
  karar: Karar;
  /** false ise sonuç insan gözüyle doğrulanmalı. */
  emin: boolean;
  gerekce: string;
  oneri?: string;
}
