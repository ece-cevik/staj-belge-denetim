import { useEffect, useState } from 'react';

/** Belge sayfası açılır açılmaz okuma modelini indirmeye başlar; 0-1 arası oran, bitince 1. */
export function useMotor(): number {
  const [oran, setOran] = useState(0);
  useEffect(() => {
    let canli = true;
    import('../okuma/hazirla').then((m) => m.motorHazirla((o) => canli && setOran((e) => (o === 1 ? 0.99 : Math.max(e, Math.floor(o * 50) / 50))))).then(() => canli && setOran(1)).catch(() => { /* Belge yüklenince yeniden denenir. */ });
    return () => { canli = false; };
  }, []);
  return oran;
}
export const motorMetni = (o: number) => (o > 0 && o < 1 ? `Okuma modeli hazırlanıyor, %${Math.round(o * 100)}. Yalnızca ilk seferde indirilir, belgeni şimdiden seçebilirsin.` : '');
