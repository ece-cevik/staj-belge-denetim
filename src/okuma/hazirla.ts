import { ocrHazirla } from './ocr';
import { tanimaHazirla } from './tanima';

/** Okuma motorlarını aynı anda indirip açar. İlk seferden sonra tarayıcı önbelleğinden gelir. */
export const motorHazirla = (ilerle?: (oran: number) => void) => Promise.all([tanimaHazirla(ilerle), ocrHazirla()]);
