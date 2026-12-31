import type { ModelAyari } from '../okuma/model';
import type { Okuma } from '../okuma/oku';

export interface Ayar { teslimGunu: number; model: ModelAyari }
const VARSAYILAN: ModelAyari = { acik: false, adres: 'http://localhost:11434', model: '' };

export function ayarOku(): Ayar {
  try {
    const a = JSON.parse(localStorage.getItem('ek1-ayar') ?? '{}');
    return { teslimGunu: a.teslimGunu === 10 ? 10 : 20, model: { ...VARSAYILAN, ...a.model } };
  } catch {
    return { teslimGunu: 20, model: VARSAYILAN };
  }
}
export function ayarSakla(a: Ayar) {
  try { localStorage.setItem('ek1-ayar', JSON.stringify(a)); } catch { /* Depolama kapalıysa ayar yalnızca bu oturumda geçerli. */ }
}

/** Formu bu tarayıcıda okur; yerel model açıksa ikinci okuma da yapılır. Sayfa görüntüsünün blob adresini döndürür. */
export async function okut(dosya: File, m: ModelAyari, ilerle: (o: number, a: string) => void): Promise<{ okuma: Okuma; gorsel?: string }> {
  const { belgeOku } = await import('../okuma/oku');
  let okuma = await belgeOku(dosya, ilerle);
  if (m.acik && m.model && okuma.tarama) {
    try {
      const { modelleOku } = await import('../okuma/model');
      okuma = await modelleOku(okuma, m, ilerle);
    } catch {
      okuma.uyarilar.push('Yerel modele ulaşılamadı; sonuç onsuz üretildi. Ayarlardan bağlantıyı kontrol et.');
    }
  }
  const blob = await new Promise<Blob | null>((r) => okuma.tuval.toBlob(r, 'image/jpeg', 0.85));
  // Tuval artık gerekmiyor, belleği bırak.
  okuma.tuval.width = okuma.tuval.height = 0;
  return { okuma, gorsel: blob ? URL.createObjectURL(blob) : undefined };
}

export function hataMetni(e: unknown): string {
  const ad = (e as Error)?.name;
  return ad === 'PasswordException' ? 'PDF parola korumalı. Parolasını kaldırıp yeniden yükle.' : ad === 'InvalidPDFException' ? 'Dosya bozuk ya da geçerli bir PDF değil.' : 'Dosya okunamadı. PDF, JPG ya da PNG olduğundan emin ol ve yeniden dene.';
}
