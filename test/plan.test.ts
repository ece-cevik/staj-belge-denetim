import { expect, it } from 'vitest';
import { gun, yaz } from '../src/denetim/tarih';
import { icsYap, planla } from '../src/ortak/plan';

it('tatilleri düşerek 20 iş günü sayar', () => {
  const p = planla(gun(2025, 7, 7), false, 20);
  expect([yaz(p.bit), p.sira.size, p.tatiller.map((t) => yaz(t.g)), yaz(p.sonYukleme)]).toEqual(['04.08.2025', 20, ['15.07.2025'], '17.06.2025']);
  expect(p.uyarilar).toEqual([]);
});
it('dönem dışını ve pazartesi olmayan başlangıcı bildirir', () => {
  expect(planla(gun(2026, 7, 6), false, 20).uyarilar.join()).toMatch(/en erken 15\.07\.2026/);
  expect(planla(gun(2026, 8, 24), false, 20).uyarilar.join()).toMatch(/güz yarıyılına taşıyor/);
  expect(planla(gun(2026, 8, 5), false, 20).uyarilar.join()).toMatch(/pazartesi/);
  expect(planla(gun(2026, 8, 30), true, 20).uyarilar.join()).toMatch(/iş günü değil/);
});
it('takvim dosyasında bitiş günü ertesi güne yazılır', () => expect(icsYap(planla(gun(2026, 8, 3), false, 20))).toContain('DTSTART;VALUE=DATE:20260803\r\nDTEND;VALUE=DATE:20260829'));
