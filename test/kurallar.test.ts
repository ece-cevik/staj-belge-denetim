import { describe, expect, it } from 'vitest';
import { denetle, KURALLAR } from '../src/denetim/kurallar';
import type { AlanId, Belge, Iz } from '../src/denetim/turler';
import { tarihCoz, gun } from '../src/denetim/tarih';
import { sayiBul, tcGecerli, telefonGecerli, epostaGecerli } from '../src/denetim/bicim';
import { isGunuSay } from '../src/denetim/takvim';

const iz: Iz = { var: true, islak: true, yapistirma: false, emin: true, aciklama: 'x' };
const TEMEL: Partial<Record<AlanId, string>> = {
  ek: 'EK-1', baslik: 'ZORUNLU STAJ KABUL FORMU (Yaz stajı)', dokumanNo: 'KDYS.FR.0296', ilkYayin: '19.03.2025',
  revizyonTarihi: '', revizyonNo: '00', sayfaNo: '1/1', tc: '10000000146 / T.C.', ogrenciAd: 'Deniz Örnek',
  ogrenciNo: '202313709945', ogrenciIletisim: 'deniz@example.com / 0532 000 00 00', firmaAd: 'Örnek A.Ş.', faaliyet: 'Yazılım',
  firmaTel: '0266 000 00 00', firmaEposta: 'bilgi@example.com', calisan: '50', muhendis: '2 (Bilgisayar Mühendisi)', yurtdisi: 'H',
  baslama: '03.08.2026', bitis: '28.08.2026', stajTuru: 'Staj I - 20 gün', cumartesi: 'H', ucret: 'H', yetkiliAd: 'Ali Örnek',
  unvan: 'Müdür', yetkiliEposta: 'ali@example.com', yetkiliTel: '0532 000 00 01', onayTarihi: '01.07.2026',
};
function karar(no: number, d: Partial<Record<AlanId, string>> = {}, ek: Partial<Belge> = {}, a = {}) {
  const alanlar: Belge['alanlar'] = {};
  for (const [k, v] of Object.entries({ ...TEMEL, ...d })) alanlar[k as AlanId] = { deger: v!, guven: 1, kaynak: 'metin' };
  const r = denetle({ alanlar, firmaKasesi: false, kase: iz, yetkiliImza: iz, ogrenciImza: iz, ...ek }, { teslimGunu: 20, yuklemeTarihi: '2026-07-10', ...a });
  return r.find((x) => x.no === no)?.karar;
}
const tablo = (no: number, alan: AlanId, iyi: string[], kotu: string[]) =>
  it(`madde ${no}`, () => {
    for (const v of iyi) expect([v, karar(no, { [alan]: v })]).toEqual([v, 'dogru']);
    for (const v of kotu) expect([v, karar(no, { [alan]: v })]).toEqual([v, 'yanlis']);
  });

describe('kurallar', () => {
  it('25 madde var, kusursuz belge hepsinden geçer', () => {
    expect(KURALLAR).toHaveLength(25);
    for (const k of KURALLAR) expect([k.no, karar(k.no)]).toEqual([k.no, 'dogru']);
  });
  it('madde 0: tür ve çelişki', () => {
    const d = 'ZORUNLU STAJ KABUL FORMU (Dönem İçi)';
    expect(karar(0, { ek: 'EK-1A', baslik: d })).toBe('kapsamdisi');
    expect(karar(0, { ek: 'EK-1', baslik: d })).toBe('yanlis');
    expect(karar(0, { ek: 'EK-1A' })).toBe('yanlis');
    expect(karar(1, { ek: 'EK-1A', baslik: d })).toBeUndefined();
  });
  tablo(1, 'ogrenciNo', ['202313709945', '201513709901'], ['201213709945', '20231370994', '202713709945', '202313609945', '']);
  tablo(2, 'ogrenciAd', ['Şule Çığ', 'ALİ CAN ÖZ'], ['Ali', 'Ali Y', 'Ali Y.', 'Al1 Can', '-', 'yok']);
  tablo(3, 'tc', ['10000000146', '10000000146 / Türk'], ['10000000147', '1000000014', '01000000146', '']);
  it('madde 3: 99 ile başlayan numarada uyruk gerekir', () => {
    let n = '';
    for (let i = 0; i < 100 && !n; i++) {
      const s = `991234567${String(i).padStart(2, '0')}`;
      if (tcGecerli(s)) n = s;
    }
    expect(n).not.toBe('');
    expect(karar(3, { tc: n })).toBe('yanlis');
    expect(karar(3, { tc: `${n} / Suriye` })).toBe('dogru');
  });
  tablo(4, 'ogrenciIletisim', ['a@b.com\n+90 532 000 00 00', '5320000000 a@b.com', 'a@b.com - 0532-000-00-00'], ['a@b.com', '05320000000', 'a@b 05320000000', 'a@b.com 0266 000 00 00']);
  tablo(7, 'firmaTel', ['0850 222 07 24', '+90 216 234 3410', '444 1 234', '612 1400 / 0266 612 14 00'], ['612 1400', '10116', '', '—']);
  tablo(8, 'firmaEposta', ['a@b.com.tr'], ['a@b', 'a@@b.com', 'a b@c.com', '@b.com', '']);
  tablo(9, 'calisan', ['50', 'elli', '1.250', '50+', 'yüzelli kişi'], ['0', 'çok', '', 'yok']);
  tablo(10, 'muhendis', ['2 (Bilgisayar Mühendisi)', '10 Elektronik, 20 Makine', 'iki yazılım mühendisi'], ['18', '18 mühendis', 'Bilgisayar', '0 (Bilgisayar)', '']);
  tablo(11, 'yurtdisi', ['H', 'Hayır', 'e', 'EVET'], ['', '—', 'X']);
  tablo(12, 'baslama', ['3 Ağustos 2026', '03/08/2026', '03-08-2026', '3 AĞUSTOS 2026'], ['31.06.2026', '08.2026', '2026-08-03', '29.08.2026', '']);
  tablo(15, 'yetkiliAd', ['Doç. Dr. Hüseyin GÜNEŞ', 'H. Alper Yılmaz', 'Ali Örnek'], ['Dr. Ali', 'Ali', 'Ali 3', '']);
  it('madde 7/8/17/18: kaşe istisnası ve dahili numara', () => {
    const k = { firmaKasesi: true };
    expect(karar(7, { firmaTel: '', firmaKaseMetni: 'Örnek Ltd.\nTel: 0 266 612 14 00' }, k)).toBe('dogru');
    expect(karar(8, { firmaEposta: '', firmaKaseMetni: 'bilgi@ornek.com' }, k)).toBe('dogru');
    expect(karar(7, { firmaTel: '612', firmaKaseMetni: 'Tel: 0 266 612 14 00' }, k)).toBe('yanlis');
    expect(karar(18, { yetkiliTel: '10116' })).toBe('dogru');
    expect(karar(18, { yetkiliTel: '10116', firmaTel: '612 1400' })).toBe('yanlis');
    expect(karar(18, { yetkiliTel: '' })).toBe('yanlis');
    expect(karar(17, { yetkiliEposta: '', yetkiliKaseMetni: 'ali@ornek.com' })).toBe('dogru');
  });
  it('madde 19/20/22: üç koşul da gerekir', () => {
    for (const [no, ad] of [[19, 'kase'], [20, 'yetkiliImza'], [22, 'ogrenciImza']] as const)
      for (const f of [{ var: false }, { islak: false }, { yapistirma: true }]) expect(karar(no, {}, { [ad]: { ...iz, ...f } })).toBe('yanlis');
  });
  it('madde 21: teslim süresi', () => {
    expect(karar(21, {}, {}, { yuklemeTarihi: '2026-07-14' })).toBe('dogru');
    expect(karar(21, {}, {}, { yuklemeTarihi: '2026-07-15' })).toBe('yanlis');
    expect(karar(21, {}, {}, { yuklemeTarihi: '2026-07-15', teslimGunu: 10 })).toBe('dogru');
    expect(karar(21, { onayTarihi: '11.07.2026' })).toBe('yanlis');
    expect(karar(21, { onayTarihi: '' })).toBe('yanlis');
  });
  it('madde 25: iki sürüm karışmaz', () => {
    expect(karar(25, { revizyonNo: '01', revizyonTarihi: '08.07.2026' })).toBe('dogru');
    expect(karar(25, { revizyonNo: '01' })).toBe('yanlis');
    expect(karar(25, { revizyonTarihi: '14/07/2026' })).toBe('yanlis');
  });
  it('madde 26: dosyadaki örnekler', () => {
    expect(karar(26)).toBe('dogru');
    expect(karar(26, { baslama: '20.07.2026', bitis: '21.08.2026' })).toBe('yanlis');
    expect(isGunuSay(gun(2026, 7, 20), gun(2026, 8, 21), false)).toBe(25);
    expect(karar(26, { baslama: '21.09.2026', bitis: '13.10.2026' })).toBe('yanlis');
    expect(karar(26, { cumartesi: 'E' })).toBe('yanlis');
    expect(karar(26, { cumartesi: 'E', bitis: '25.08.2026' })).toBe('dogru');
    expect(karar(26, { stajTuru: 'Staj 1 / 25 gün' })).toBe('yanlis');
    expect(karar(26, { baslama: '15.07.2026', bitis: '12.08.2026' })).toBe('dogru'); // 15 Temmuz sayılmaz
  });
  it('biçimler', () => {
    expect(tarihCoz('29.02.2027')).toBeNull();
    expect(tarihCoz('3 agustos 2026')).toBe(gun(2026, 8, 3));
    expect(sayiBul('yüz yirmi beş')).toBe(125);
    expect(telefonGecerli('(0266) 612 14 00')).toBe(true);
    expect(telefonGecerli('0132 612 14 00')).toBe(false);
    expect(epostaGecerli('a@b.')).toBe(false);
  });
});
