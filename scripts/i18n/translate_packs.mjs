#!/usr/bin/env node
// ============================================================================
// i18n step 2 — translate the app's Hindi strings into each language pack.
//   GEMINI_API_KEY=... node scripts/i18n/translate_packs.mjs [--langs=kn,ta] [--max-calls=200]
// Reads scripts/i18n/source-strings.json, writes web_simulator/i18n/<lang>.json
// (+ .js wrapper for the Android file:// WebView). Only MISSING strings are sent,
// the pack is saved after every batch (safe to stop and resume), and every
// answer is validated: placeholders kept, right script, not empty.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(root, 'scripts/i18n/source-strings.json');
const OUT = path.join(root, 'web_simulator/i18n');
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];
// Google's free plan limits requests per day, not text per request: send big batches
// (~250 short app texts) so one night covers far more. --batch-chars overrides.
const BATCH_CHARS = Number((process.argv.find((a) => a.startsWith('--batch-chars=')) || '').split('=')[1]) || 24000;

// code → [language name for the prompt, script regex the answer must use]
export const LANGS = {
  en: ['English (Latin script, simple everyday words; the output must contain NO Hindi/Devanagari)', /[A-Za-z]/],
  mr: ['Marathi', /[ऀ-ॿ]/],
  pa: ['Punjabi (Gurmukhi script)', /[਀-੿]/],
  gu: ['Gujarati', /[઀-૿]/],
  bn: ['Bengali', /[ঀ-৿]/],
  te: ['Telugu', /[ఀ-౿]/],
  ta: ['Tamil', /[஀-௿]/],
  kn: ['Kannada', /[ಀ-೿]/],
  ml: ['Malayalam', /[ഀ-ൿ]/],
  or: ['Odia', /[଀-୿]/],
  as: ['Assamese (Bengali-Assamese script)', /[ঀ-৿]/],
  bho: ['Bhojpuri (Devanagari script)', /[ऀ-ॿ]/],
  mai: ['Maithili (Devanagari script)', /[ऀ-ॿ]/],
  hne: ['Chhattisgarhi (Devanagari script)', /[ऀ-ॿ]/],
  raj: ['Rajasthani / Marwari (Devanagari script)', /[ऀ-ॿ]/],
  bgc: ['Haryanvi (Devanagari script)', /[ऀ-ॿ]/],
  kok: ['Konkani (Devanagari script)', /[ऀ-ॿ]/],
  ne: ['Nepali', /[ऀ-ॿ]/],
  doi: ['Dogri (Devanagari script)', /[ऀ-ॿ]/]
};

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v === undefined ? true : v]; }));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function placeholders(s) { return (s.match(/\{\d+\}/g) || []).sort().join(','); }

// Unicode blocks of Indian scripts (built from code points so the source stays ASCII)
const block = (lo, hi) => new RegExp('[' + String.fromCharCode(lo) + '-' + String.fromCharCode(hi) + ']');
const SCRIPT_BLOCKS = {
  deva: block(0x0900, 0x097F), beng: block(0x0980, 0x09FF), guru: block(0x0A00, 0x0A7F), gujr: block(0x0A80, 0x0AFF),
  orya: block(0x0B00, 0x0B7F), taml: block(0x0B80, 0x0BFF), telu: block(0x0C00, 0x0C7F), knda: block(0x0C80, 0x0CFF),
  mlym: block(0x0D00, 0x0D7F), arab: block(0x0600, 0x06FF), olck: block(0x1C50, 0x1C7F)
};
const LANG_SCRIPT = { en: 'latn', mr: 'deva', pa: 'guru', gu: 'gujr', bn: 'beng', te: 'telu', ta: 'taml', kn: 'knda', ml: 'mlym', or: 'orya',
  as: 'beng', bho: 'deva', mai: 'deva', hne: 'deva', raj: 'deva', bgc: 'deva', kok: 'deva', ne: 'deva', doi: 'deva' };

// Romanized Hindi ("App install karein") is not English
const HINGLISH = /\b(karein|karen|kare|karo|hai|hain|nahi|nahin|bhi|mein|aur|va|ke liye|ki|ka|ko|se|kami|jankari|jaankari|dein|lein|kya|apna|apne|aapka|aapke|hoga|hota|wala|wali|jal|khet|fasal|mitti|beej|kheti|sinchai|keet|rog|upay|samay|din|mahine)\b/gi;
export function looksHinglish(s) { return (String(s).match(HINGLISH) || []).length >= 2; }

// Models sometimes slip in Greek, Cyrillic, Hebrew, Thai, CJK or Korean letters, or Latin letters in the middle of an Indian word
const FOREIGN = /[\u0370-\u03FF\u0400-\u052F\u0590-\u05FF\u0E00-\u0E7F\u1100-\u11FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u00BF\uFFFD]/;
const STRAY = /[԰-֏؀-ۿހ-޿඀-෿຀-࿿က-႟Ⴀ-ჿሀ-፿ក-៿　-〿＀-￯]|<bos>|<eos>|Translate to|\bI\d{3}_/;
// Land units other than acre, per language. A dose "per acre" must never become "per bigha".
// ମାଣ (Odia unit) only at the start of a word: ପ୍ରମାଣିତ (certified) and ପରିମାଣ (amount) contain it.
const OTHER_LAND_UNIT = /बीघा|बिघा|बिगहा|रोपनी|कट्ठा|कनाल|गुंठ|डिसमिल|বিঘা|কাঠা|ਕਨਾਲ|ਵਿੱਘਾ|ਬਿੱਘਾ|વીઘા|ગુંઠા|గుంట|సెంటు|சென்ட்|ಗುಂಟೆ|സെന്റ്|(?<![\u0B00-\u0B7F])ମାଣ|ଗୁଣ୍ଠ|\b(?:bigha|guntha|cent|kanal)s?\b/i;
const DIGIT_SETS = ['०१२३४५६७८९', '০১২৩৪৫৬৭৮৯', '੦੧੨੩੪੫੬੭੮੯', '૦૧૨૩૪૫૬૭૮૯', '୦୧୨୩୪୫୬୭୮୯', '௦௧௨௩௪௫௬௭௮௯', '౦౧౨౩౪౫౬౭౮౯', '೦೧೨೩೪೫೬೭೮೯', '൦൧൨൩൪൫൬൭൮൯'];
const asciiDigits = (s) => DIGIT_SETS.reduce((t, set) => t.replace(new RegExp(`[${set}]`, 'g'), (d) => set.indexOf(d)), String(s));
// Every number of 2+ digits, and every number next to a unit, must survive translation
export function numbersOf(s) { return (asciiDigits(s).replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || []).filter((n) => n.length > 1).sort().join(' '); }
function allNumbers(s) { return asciiDigits(s).replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || []; }
function rangesOf(s) { return (asciiDigits(s).match(/\d+(?:\.\d+)?\s*[–—-]\s*\d+(?:\.\d+)?/g) || []).map((r) => r.replace(/\s*[–—-]\s*/, '–')); }
const LATIN_INSIDE = /[\u0900-\u0D7F][a-z]+[\u0900-\u0D7F]/;

export function validTranslation(src, tgt, lang) {
  if (typeof tgt !== 'string' || !tgt.trim()) return false;
  if (FOREIGN.test(tgt) && !FOREIGN.test(src)) return false;
  if (STRAY.test(tgt) && !STRAY.test(src)) return false;
  if (/एकड़/.test(src) && !OTHER_LAND_UNIT.test(src) && OTHER_LAND_UNIT.test(tgt)) return false;
  if (numbersOf(src) !== numbersOf(tgt)) return false;
  // Single digits too: "7–10 दिन" became "5–10" and stray digits got into words ("दबा 3 ले").
  // A number may be written as a word ("2 बार" → "twice"), but no new number may appear…
  const srcAll = allNumbers(src);
  for (const n of allNumbers(tgt)) if (n !== '1' && !srcAll.includes(n)) return false;
  // …and every range ("4–6", "7-10") must stay exactly as it is
  for (const r of rangesOf(src)) if (!rangesOf(tgt).includes(r)) return false;
  if (lang !== 'en' && LATIN_INSIDE.test(tgt) && !LATIN_INSIDE.test(src)) return false;
  if (lang === 'en' && looksHinglish(tgt)) return false;
  if (placeholders(src) !== placeholders(tgt)) return false;
  const want = LANG_SCRIPT[lang];
  const letters = tgt.replace(/\{\d+\}|[0-9₹%.,:;!?()\-–—/+&*'"|•\s\[\]]/g, '');
  if (!letters) return true; // numbers/symbols only
  // Must use the target script…
  if (want === 'latn' ? !/[A-Za-z]/.test(tgt) : !SCRIPT_BLOCKS[want].test(tgt)) return false;
  // …and no letters from any OTHER Indian script (e.g. Bengali inside Kannada)
  for (const [name, re] of Object.entries(SCRIPT_BLOCKS)) {
    if (name === want || name === 'deva') continue;
    if (re.test(tgt)) return false;
  }
  // Non-Devanagari targets must contain no Devanagari letters
  if (want !== 'deva') {
    // the danda । ॥ is shared punctuation (Punjabi, Bengali, Odia, Assamese…), not Hindi
    const deva = (tgt.replace(/[\u0964\u0965]/g, '').match(new RegExp(SCRIPT_BLOCKS.deva.source, 'g')) || []).length;
    if (deva > 0) return false;
  }
  return true;
}

function prompt(lang, batch) {
  const [name] = LANGS[lang];
  return [
    `Translate each Hindi string below into ${name} for an Indian farmers' advisory app. Farmers are smallholders: use plain, everyday words they speak, not formal/literary language.`,
    'Rules:',
    '- Keep placeholders like {0}, {1} exactly, in a natural position.',
    '- Keep numbers, ₹ amounts, %, units (kg, g, ml, L, km, ppm, qtl), dates and emoji unchanged.',
    '- Keep chemical/product names, variety codes (e.g. DBW 303, HD-2967), scheme names (PM-KISAN, KCC, PMFBY) and English words in brackets as they are; you may transliterate common crop names.',
    '- Phone numbers stay exactly the same. Do not add explanations.',
    ...(lang === 'en' ? ['- Write real English sentences. NEVER transliterate Hindi into Latin letters: "App install karein" is WRONG, "Install the app" is right.'] : []),
    'Return ONLY a JSON object mapping each id to its translation.',
    '',
    JSON.stringify(Object.fromEntries(batch.map((s) => [s.key, s.text])))
  ].join('\n');
}

// Complete "id": "text" pairs from a JSON object that may be cut off part-way
export function salvageJson(out) {
  const res = {};
  const re = /"((?:[^"\\]|\\.)+)"\s*:\s*"((?:[^"\\]|\\.)*)"\s*(?=[,}])/g;
  let m;
  while ((m = re.exec(String(out || '')))) {
    try { res[JSON.parse('"' + m[1] + '"')] = JSON.parse('"' + m[2] + '"'); } catch { /* skip a broken pair */ }
  }
  return res;
}

let activeModel = MODEL;
const outOfQuota = new Set();
async function callGemini(apiKey, text) {
  const models = [activeModel, ...FALLBACK_MODELS.filter((m) => m !== activeModel)].filter((m) => !outOfQuota.has(m));
  let last = '';
  for (const model of models) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 60000 }
        })
      }).catch((e) => ({ ok: false, status: 0, text: async () => e.message, json: async () => ({}) }));
      if (res.ok) {
        const d = await res.json();
        const out = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).map((p) => p.text || '').join('');
        activeModel = model;
        try { return JSON.parse(out); } catch {}
        // A long answer cut off at the output limit: keep every entry that arrived complete
        // (the rest stays untranslated and goes in the next batch / run) instead of wasting the request
        const part = salvageJson(out);
        if (Object.keys(part).length) return part;
        last = 'bad JSON'; await sleep(3000); continue;
      }
      last = `HTTP ${res.status}`;
      if (res.status === 404 || res.status === 400) break;          // try next model
      if (res.status === 429) {
        const body = await res.text().catch(() => '');
        // Daily free quota used up: retrying only burns the 6-hour job limit and nothing gets saved
        if (/per.?day|PerDay|daily/i.test(body)) { outOfQuota.add(model); last = 'daily quota used up'; break; } // try the next model
        await sleep(30000 * (attempt + 1));                          // per-minute limit
      }
      else await sleep(8000 * (attempt + 1));                        // 503 overload / network
    }
  }
  const e = new Error(`Gemini failed: ${last}`);
  // Every model's free daily quota is used up: stop instead of retrying until the 6-hour job limit
  if (!models.length || models.every((m) => outOfQuota.has(m))) { e.message = 'daily quota used up on every model'; e.quota = true; }
  throw e;
}

export function writePack(lang, pack, sourceByKey) {
  const templates = Object.keys(pack.strings)
    .filter((k) => sourceByKey.get(k) && sourceByKey.get(k).placeholders)
    .map((k) => [sourceByKey.get(k).text, pack.strings[k]]);
  const body = { lang, model: pack.model, updatedAt: new Date().toISOString(), count: Object.keys(pack.strings).length, strings: pack.strings, templates };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${lang}.json`), JSON.stringify(body));
  fs.writeFileSync(path.join(OUT, `${lang}.js`),
    `// Generated by scripts/i18n/translate_packs.mjs — do not edit.\nwindow.KRISHI_I18N_PACKS = window.KRISHI_I18N_PACKS || {};\nwindow.KRISHI_I18N_PACKS[${JSON.stringify(lang)}] = ${JSON.stringify(body)};\n`);
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { console.error('❌ GEMINI_API_KEY not set'); process.exit(1); }
  const { strings } = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const sourceByKey = new Map(strings.map((s) => [s.key, s]));
  const langs = typeof args.langs === 'string' ? args.langs.split(',') : Object.keys(LANGS);
  let callsLeft = Number(args['max-calls'] || 100000);
  // Stop well before GitHub's 6-hour job limit so the commit step always runs
  const deadline = Date.now() + Number(args['max-minutes'] || 100000) * 60000;
  let stopped = '', failStreak = 0;

  for (const lang of langs) {
    if (!LANGS[lang]) { console.warn(`skip unknown ${lang}`); continue; }
    const file = path.join(OUT, `${lang}.json`);
    const existing = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { strings: {} };
    const pack = { model: activeModel, strings: {} };
    // keep only translations whose source still exists
    for (const [k, v] of Object.entries(existing.strings || {})) if (sourceByKey.has(k)) pack.strings[k] = v;
    const todo = strings.filter((s) => !pack.strings[s.key]);
    console.log(`${lang}: ${Object.keys(pack.strings).length} done, ${todo.length} to translate`);
    let batch = [], size = 0, failed = 0;
    const flush = async () => {
      if (!batch.length || callsLeft <= 0 || stopped) return;
      if (Date.now() > deadline) { stopped = 'time budget reached'; return; }
      callsLeft--;
      try {
        const res = await callGemini(apiKey, prompt(lang, batch));
        for (const s of batch) {
          if (validTranslation(s.text, res[s.key], lang)) pack.strings[s.key] = String(res[s.key]).trim();
          else failed++;
        }
        if (process.env.I18N_DEBUG) console.log('\nDEBUG', JSON.stringify(res).slice(0, 600));
        pack.model = activeModel;
        writePack(lang, pack, sourceByKey);
        process.stdout.write(`  ${lang} ${Object.keys(pack.strings).length}/${strings.length}\r`);
        failStreak = 0;
      } catch (e) {
        console.warn(`\n  ${lang}: batch failed (${e.message}) — will retry on next run`);
        failed += batch.length;
        if (e.quota) stopped = 'Gemini free daily quota used up';
        else if (++failStreak >= 5) stopped = '5 batches in a row failed';
      }
      batch = []; size = 0;
      await sleep(4500); // stay under free-tier requests-per-minute
    };
    for (const s of todo) {
      if (size + s.text.length > BATCH_CHARS && batch.length) await flush();
      batch.push(s); size += s.text.length;
    }
    await flush();
    writePack(lang, pack, sourceByKey);
    console.log(`\n✓ ${lang}: ${Object.keys(pack.strings).length}/${strings.length} translated${failed ? `, ${failed} need another run` : ''}`);
    if (callsLeft <= 0) { console.log('max-calls reached — run again to continue'); break; }
    if (stopped) { console.log(`Stopped: ${stopped}. Saved what was done; the next run continues.`); break; }
  }
}

if (process.argv[1] && process.argv[1].endsWith('translate_packs.mjs')) main().catch((e) => { console.error(e); process.exit(1); });
