#!/usr/bin/env node
// Re-checks every language pack against the Hindi source and repairs or drops bad entries.
//   node scripts/i18n/repair_packs.mjs
// - land unit: "/एकड़" must stay acre (a bigha, ropani, guntha or cent is a different size → wrong dose)
// - numbers must be the same as in the Hindi text; stray letters of unrelated scripts are not allowed
// A dropped entry falls back to Hindi until the next translation run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, validTranslation, writePack } from './translate_packs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { strings } = JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8'));
const src = new Map(strings.map((s) => [s.key, s.text]));
const byKey = new Map(strings.map((s) => [s.key, s]));
const ACRE = { as: [/বিঘাত|বিঘা|মাণ/g, 'একৰ'], ne: [/बिघा|रोपनी|कट्ठा/g, 'एकड'] };
// Wrong words found by review (December 2026): [pattern, replacement]
const WORDS = {
  ta: [[/உங்கள் வயதைத்/g, 'உங்கள் வயலைத்'], [/எடுங்கள,/g, 'எடுங்கள்,'], [/செடியைச் பரி/g, 'செடியைப் பரி']],
  bn: [[/মৃতক/g, 'মৃদক'], [/ক্ষুদ্র ও প্রগতিশীল/g, 'ক্ষুদ্র ও প্রান্তিক']],
  gu: [[/ઓનલાઇન તૈયાર/g, 'ઑફલાઇન તૈયાર'], [/ભોરો તૂર/g, 'ભૂરો ગેરુ']],
  or: [[/ମହୁମାଛି \/ ଜନ୍ତୁ|ମହୁମାଛି/g, 'ଜଉ ପୋକ'], [/4%ଡ଼/g, '4%']],
  kn: [[/ಮುಂಗಾರು ಬಾಧೆ/g, 'ತಡವಾದ ಅಂಗಮಾರಿ'], [/I001_/g, '']],
  te: [[/కానుగ తెగులు/g, 'కాటుక తెగులు']],
  ml: [[/കട്ടവണ്ടി/g, 'ഗർഡിൽ വണ്ട്']],
  as: [[/গেংৰেনা/g, 'মামৰ ৰোগ'], [/এিকৰ/g, 'একৰ'], [/<bos>/g, '']],
  pa: [[/ਹੰਢੂ/g, 'ਹਾੜ੍ਹੀ'], [/ਬਿਵਾਈ/g, 'ਬਿਜਾਈ'], [/ਮਹੁਲਾ/g, 'ਚੇਪਾ']],
  hne: [[/मंझाफन/g, 'बिहनिया']],
  bho: [[/सबवेरे/g, 'सबेरे'], [/डेर से/g, 'देर से']],
  ne: [[/डुडुवा/g, 'लाही']],
  bgc: [[/नूमे/g, 'नमूने']],
  doi: [[/खेती बक्तर/g, 'खेती मशीनरी']]
};
for (const lang of Object.keys(LANGS)) {
  const f = path.join(root, 'web_simulator/i18n', `${lang}.json`);
  if (!fs.existsSync(f)) continue;
  const pack = JSON.parse(fs.readFileSync(f, 'utf8'));
  let unit = 0, word = 0; const dropped = [];
  for (const [k, v0] of Object.entries(pack.strings)) {
    const s = src.get(k);
    if (!s) continue;
    let v = v0;
    if (ACRE[lang] && /एकड़/.test(s) && !/बीघा/.test(s)) { v = v.replace(...ACRE[lang]); if (v !== v0) unit++; }
    const before = v;
    for (const [a, b] of WORDS[lang] || []) v = v.replace(a, b);
    if (v !== before) word++;
    if (validTranslation(s, v, lang)) pack.strings[k] = v;
    else { delete pack.strings[k]; dropped.push(`${s.slice(0, 40)} => ${v.slice(0, 50)}`); }
  }
  writePack(lang, { model: pack.model || 'manual', strings: pack.strings }, byKey);
  console.log(lang.padEnd(4), `unit fixed ${unit}, words fixed ${word}, dropped ${dropped.length}`, process.argv.includes('-v') ? dropped : dropped.slice(0, 2));
}
