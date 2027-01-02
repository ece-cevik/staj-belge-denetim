import type { Belge, Karar } from '../denetim/turler';

export type Rol = 'ogrenci' | 'yonetici' | 'danisman';
export interface Kullanici { id: number; rol: Rol; ad: string; eposta: string; ogrenciNo: string | null; telegram: string | null; epostaBildirim: boolean }

export type BasvuruDurumu = 'inceleniyor' | 'duzeltme' | 'onaylandi' | 'reddedildi';
export type DefterDurumu = 'incelemede' | 'duzeltme' | 'kabul';

/** Tarayıcıda okunan belge ile kullanıcı düzeltmeleri; kararlar sunucuda aynı kurallarla yeniden hesaplanır. */
export interface Denetim { belge: Belge; duzeltmeler: Record<string, string>; kararlar: Record<number, Karar>;
  /** Kaşe ve imza kutularına eklenmiş görsellerin parmak izleri; başka başvuruda tekrarı aranır. */
  ozetler: { kase: string[]; ogrenciImza: string[] };
}
export interface DenetimOzeti { dogru: number; yanlis: number; kontrol: number; disi: boolean }

export interface SayfaBilgisi { no: number; kelime: number; tarih: string | null; konu: string; sorunlar: string[] }
export interface DefterOzeti { cumleler: { sayfa: number; metin: string }[]; terimler: string[] }
export interface SayfaIstegi { sayfa: number; not: string; dosya: number | null }

export interface Defter {
  id: number; basvuru: number; dosya: number; durum: DefterDurumu; sayfalar: SayfaBilgisi[]; ozet: DefterOzeti; yuklendi: string; istekler: SayfaIstegi[]; not: string;
}
export interface Sicil { id: number; basvuru: number; dosya: number; raf: string; notlar: string; yuklendi: string }

export interface Basvuru {
  id: number; ogrenci: { id: number; ad: string; no: string; eposta: string }; staj: 1 | 2; durum: BasvuruDurumu; dosya: number; dosyaAdi: string;
  firma: string; baslama: string | null; bitis: string | null; denetim: Denetim; ozet: DenetimOzeti; yuklemeTarihi: string; gonderildi: string;
  /** Komisyonun tarayıcısında yeniden denetlendi mi? */
  dogrulandi: boolean;
  /** Form ile hesap ya da başka başvurular arasındaki uyuşmazlıklar. */
  uyarilar: string[]; not: string;
  /** Öğrencinin ön denetim sonucuna itirazı ya da komisyona açıklaması. */
  itiraz: string; buroya: string | null; obs: string | null; defter: Defter | null; sicil: Sicil | null;
}

export interface Bildirim { id: number; baslik: string; metin: string; baglanti: string; okundu: boolean; tarih: string }
export interface Soru { id: number; kisi: string | null; metin: string; yanit: string; durum: 'yanitlandi' | 'bekliyor' | 'konudisi'; kaynak: string; tarih: string; duzeltildi: boolean }
export interface Bilgi { id: number; soru: string; yanit: string; kaynak: string }
export interface TakvimKaydi { donemler: { yil: number; bas: string; bit: string | null }[]; tatiller: { bas: string; bit: string; ad: string }[] }
export interface GenelAyar { buroEposta: string; teslimGunu: number; basvuruAcik: boolean; demoTarih: string }
export interface Durum { kullanici: Kullanici | null; bugun: string; demo: boolean; takvim: TakvimKaydi; teslimGunu: number; basvuruAcik: boolean; kanallar: { eposta: boolean; telegram: boolean } }
export interface GunlukKaydi { id: number; kisi: string; islem: string; tarih: string }
export interface Gonderim { id: number; kime: string; adet: number; durum: string; dosya: number; tarih: string }

/** Komisyonun elini sürmeden topluca onaylayabileceği başvuru: yeniden denetlenmiş ve hiçbir maddede sorun yok. */
export const sorunsuz = (b: Basvuru) => b.durum === 'inceleniyor' && b.dogrulandi && !b.uyarilar.length && !b.ozet.disi && b.ozet.yanlis === 0 && b.ozet.kontrol === 0;
export const tamamlandi = (b: Basvuru) => b.durum === 'onaylandi' && b.defter?.durum === 'kabul' && b.sicil !== null;

/** Danışmanın gördüğü OBS satırı; kimlik ve belge içermez. */
export interface ObsSatiri { id: number; no: string; ad: string; staj: 1 | 2; firma: string; baslama: string | null; bitis: string | null; isGunu: number | null; obs: string | null }
