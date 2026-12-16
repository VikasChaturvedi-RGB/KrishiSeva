// Per-tree / per-plant N:P:K texts were written in English and the pages then
// added "kg प्रति एकड़" after them. This turns them into Hindi (safe to re-run).
// Usage: node scripts/data/npk_hindi.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const NPK_HI = [
  [/^per palm\/year:\s*/, 'प्रति ताड़ पेड़, हर साल: '],
  [/^per tree\/year \((\d+)\+ yr\):\s*/, 'प्रति पेड़, हर साल ($1 साल से पुराने पेड़): '],
  [/^per tree\/year:\s*/, 'प्रति पेड़, हर साल: '],
  [/^per plant\/year \((\d+)\+ yr\):\s*/, 'प्रति पौधा, हर साल ($1 साल से पुराने पौधे): '],
  [/^per plant\/year:\s*/, 'प्रति पौधा, हर साल: '],
  [/^per plant:\s*/, 'प्रति पौधा: '],
  [/^per vine\/year \((\d+)\+ yr\):\s*/, 'प्रति बेल, हर साल ($1 साल से पुरानी बेलें): '],
  [/^per vine\/year:\s*/, 'प्रति बेल, हर साल: '],
  [/^per pole\/year:\s*/, 'प्रति खंभा, हर साल: '],
  [/^per acre\/year \(mature\):\s*/, 'प्रति एकड़, हर साल (पूरी बढ़ी फसल, kg): '],
  [/^per acre\/year \(bearing\):\s*/, 'प्रति एकड़, हर साल (फल देने वाले बाग, kg): '],
  [/^per acre\/year:\s*/, 'प्रति एकड़, हर साल (kg): '],
  [/\s*\(split by stage\)/, ' (अवस्था के अनुसार बाँटकर)'],
  [/\s*\(yr 2\+\)/, ' (दूसरे साल से)'],
  [/\(per plant: ([^)]*)\)/, '(प्रति पौधा: $1)'],
  [/\(mature vines\)/, '(पुरानी बेलें)'],
  [/\(bearing\)/, '(फल देने वाले बाग)'],
  [/\(fertigation\)/, '(ड्रिप से)'],
  [/\(per year\)/, '(हर साल)'],
  [/^Rubber Board mixture \(e\.g\. ([^)]*)\)/, 'रबर बोर्ड का मिश्रण (जैसे $1)'],
  [/^fertigation: (.*) g\/m²\/month$/, 'ड्रिप से: $1 g प्रति वर्ग मीटर, हर महीने'],
  [/^foliar ([\d:]+) @ 2 g\/L twice a week$/, 'पत्तियों पर छिड़काव: $1 का 2 g प्रति लीटर घोल, सप्ताह में दो बार'],
  [/^foliar ([\d:]+) @ 2 g\/L weekly$/, 'पत्तियों पर छिड़काव: $1 का 2 g प्रति लीटर घोल, हर सप्ताह'],
  [/^small doses through drip \(ammonium form\)$/, 'ड्रिप से थोड़ी-थोड़ी मात्रा (अमोनियम वाली खाद)']
];
export function npkHindi(v) {
  let s = String(v);
  for (const [re, to] of NPK_HI) s = s.replace(re, to);
  return s;
}

if (process.argv[1] && process.argv[1].endsWith('npk_hindi.mjs')) {
  // 1. the almanac
  const f = path.join(root, 'backend/src/data/crop-variety-almanac.json');
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  let n = 0; const left = [];
  for (const [code, c] of Object.entries(d.crops)) {
    const a = c.agronomy; if (!a || !a.npkKgPerAcre) continue;
    const v = npkHindi(a.npkKgPerAcre); if (v !== a.npkKgPerAcre) { a.npkKgPerAcre = v; n++; }
    if (/[A-Za-z]{4,}/.test(v.replace(/NPKMg/, ''))) left.push(code + ': ' + v);
  }
  fs.writeFileSync(f, JSON.stringify(d, null, 2) + '\n');
  // 2. the research sources, so a re-merge does not bring the English back
  let m = 0;
  for (let i = 1; i <= 7; i++) {
    const p = path.join(root, `scripts/data/new-crops-${i}.mjs`);
    const src = fs.readFileSync(p, 'utf8');
    const out = src.replace(/npk: '([^']*)'/g, (all, v) => { const h = npkHindi(v); if (h !== v) m++; return `npk: '${h}'`; });
    if (out !== src) fs.writeFileSync(p, out);
  }
  console.log(`✓ ${n} almanac N:P:K texts and ${m} source texts in Hindi`);
  if (left.length) console.log('Still English:\n' + left.join('\n'));
}
