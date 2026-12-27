// Minimum Support Prices (₹ per quintal) from the Government of India's own releases (PIB):
//  - Kharif 2026-27: "Cabinet approves MSP for Kharif Crops for Marketing Season 2026-27", 13 May 2026, PRID 2260617
//  - Rabi 2026-27 and 2027-28: "Cabinet approves MSP for Rabi Crops for Marketing Season 2027-28", 30 Sep 2026, PRID 2316941
// Each season counts only inside its marketing window; outside every window a crop shows no MSP.
// com: the Agmarknet product the MSP is for (paddy, not rice; whole gram, not dal; no MSP for basmati).
// An entry with two prices is a crop whose MSP depends on grade or variety: it is shown, not compared.
export const MSP_SOURCE = 'https://pib.gov.in/PressReleasePage.aspx?PRID=2316941';
const KHARIF = { from: '2026-10-01', to: '2027-09-30', label: '2026-27' };
const RABI = [{ from: '2026-04-01', to: '2027-03-31', label: '2026-27' }, { from: '2027-04-01', to: '2028-03-31', label: '2027-28' }];
const k = (com, ...p) => ({ com, seasons: [{ ...KHARIF, p }] });
const r = (com, a, b) => ({ com, seasons: [{ ...RABI[0], p: [a] }, { ...RABI[1], p: [b] }] });
export const MSP = {
  PADDY: k(/^Paddy\(Dhan\)\(Common\)$/, 2441, 2461),
  SORGHUM: k(/^Jowar/, 4023, 4073),
  PEARL_MILLET: k(/^Bajra/, 2900),
  FINGER_MILLET: k(/^Ragi/, 5205),
  MAIZE: k(/^Maize$/, 2410),
  PIGEONPEA: k(/^Arhar.*\(Whole\)$/, 8450),
  GREENGRAM: k(/^Green Gram.*\(Whole\)$/, 8780),
  BLACKGRAM: k(/^Black Gram.*\(Whole\)$/, 8200),
  GROUNDNUT: k(/^Groundnut$/, 7517),
  SUNFLOWER: k(/^Sunflower$/, 8343),
  SOYBEAN: k(/^Soyabean$/, 5708),
  SESAME: k(/^Sesamum/, 10346),
  NIGER: k(/^Niger/, 10052),
  COTTON: k(/^Cotton$/, 8267, 8667),
  WHEAT: r(/^Wheat$/, 2585, 2610),
  BARLEY: r(/^Barley/, 2150, 2286),
  CHICKPEA: r(/^Bengal Gram.*\(Whole\)$/, 5875, 5958),
  LENTIL: r(/^Lentil.*\(Whole\)$/, 7000, 7390),
  MUSTARD: r(/^Mustard$/, 6200, 6613),
  SAFFLOWER: r(/^Safflower$/, 6540, 7215)
};
// { now: {label, p}, next: {from, p} | null } for a crop on a day, or null
export function mspOn(code, com, date) {
  const m = MSP[code];
  if (!m || !m.com.test(com || '')) return null;
  const i = m.seasons.findIndex((s) => s.from <= date && date <= s.to);
  if (i < 0) return null;
  const nx = m.seasons[i + 1];
  return { now: m.seasons[i], next: nx ? { from: nx.from, p: nx.p } : null };
}
