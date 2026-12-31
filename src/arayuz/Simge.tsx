const YOLLAR = {
  zil: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0',
  sohbet: 'M4 5h16v11H9l-5 4z',
  kapat: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  belge: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  onay: 'M5 12.5l4.5 4.5L19 7.5',
  gonder: 'M4 12h15M13 6l6 6-6 6',
  yukle: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14',
} as const;
export const Simge = ({ ad, boy = 20 }: { ad: keyof typeof YOLLAR; boy?: number }) => (
  <svg width={boy} height={boy} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={YOLLAR[ad]} /></svg>
);
