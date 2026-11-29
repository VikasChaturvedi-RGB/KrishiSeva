#!/usr/bin/env node
// ============================================================================
// MONTHLY VARIETY RESEARCH  (run by .github/workflows/monthly-crop-data-refresh.yml)
//
//   GEMINI_API_KEY=... node scripts/research_variety_updates.mjs [--crops=WHEAT,PADDY] [--out=path.json]
//
// For every crop in the almanac, asks Gemini Flash (GEMINI_MODEL, default gemini-flash-latest) *with Google Search
// grounding* for public-sector varieties notified/released in India in the last
// ~24 months that the almanac does not list yet. Output is an overrides file in
// the format scripts/refresh_crop_variety_almanac.mjs already applies
// (varietyUpserts), plus a Markdown summary for the review pull request.
//
// Guardrails — a candidate is DROPPED unless:
//   • it cites a source on an official domain (gov.in, nic.in, ICAR, an
//     agricultural university .ac.in/.edu.in), AND that domain was actually
//     retrieved by Google Search during this answer (grounding metadata);
//   • it is public-sector (no private seed-company brands — the app sells nothing);
//   • it is not already in the almanac (matched on the variety code, e.g. "DBW 303");
//   • states/traits/fields pass the same schema the app uses.
// Varieties are never removed by AI; retirements stay a human decision.
// Every run ends in a pull request for an agronomist to review before farmers see it.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALMANAC = path.join(root, 'backend/src/data/crop-variety-almanac.json');
// gemini-2.5-flash is closed to new API keys (Nov 2026). Default to the rolling
// "latest Flash" alias; fall back to a pinned model if Google retires one again.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash'];
const MAX_NEW_PER_CROP = 3;

const OFFICIAL_DOMAIN = /(^|\.)(gov\.in|nic\.in|icar\.org\.in|icar\.gov\.in|ac\.in|edu\.in|icrisat\.org|irri\.org|cimmyt\.org)$/i;
const PRIVATE_BRAND = /\b(pioneer|syngenta|bayer|monsanto|mahyco|nuziveedu|kaveri|rasi|advanta|dhanuka|upl|corteva|seminis|namdhari|ankur|ajeet|vnr|indo[- ]?american)\b/i;

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));

function istToday() {
  const now = new Date();
  return new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 5.5 * 3600000).toISOString().slice(0, 10);
}

// "DBW 303 (Karan Vaishnavi)" → "DBW303"; "Pusa Basmati 1509" → "PUSABASMATI1509"
export function varietyKey(name) {
  const base = String(name || '').split('(')[0];
  return base.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
}

function extractJson(text) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text || '');
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
}

function buildPrompt(cropCode, crop, knownStates, allowedTraits, today) {
  const existing = crop.varieties.map((v) => v.name).join('; ');
  return [
    `Today is ${today}. You are helping an Indian farmer-advisory app keep its crop variety list current.`,
    `Crop: ${crop.cropNameEn} (${crop.botanicalName || ''}).`,
    `Varieties ALREADY listed (do not repeat these): ${existing}.`,
    '',
    'Search official Indian sources (Gazette of India variety notifications by the Central Sub-Committee on Crop Standards,',
    'Notification and Release of Varieties; ICAR / AICRP variety release news; State Agricultural Universities; SeedNet) and find',
    `up to ${MAX_NEW_PER_CROP} PUBLIC-SECTOR varieties of this crop that were notified or released in the last 24 months and are`,
    'recommended for farmers in specific Indian states. Exclude private company hybrids and brands. Exclude anything not',
    'verifiable on an official .gov.in / .nic.in / ICAR / agricultural-university (.ac.in / .edu.in) page.',
    '',
    'Reply with ONLY a JSON object in a ```json fenced block, shaped exactly like:',
    '{"varieties":[{"name":"<code (popular name)>","releasedBy":"<ICAR institute or SAU>","releaseYear":2025,',
    '"durationDays":"<e.g. 120–125>","yieldQtlPerAcre":"<e.g. 22–26>","traits":["<from allowed list>"],',
    '"states":["<from allowed list>"],"noteHi":"<one short Hindi sentence for farmers: where/when to grow>",',
    '"sourceUrl":"<official page that states the release/notification>"}]}',
    `Allowed states: ${knownStates.join(', ')}.`,
    `Allowed traits: ${allowedTraits.join(', ')}.`,
    'If you cannot verify any new variety on an official page, reply {"varieties":[]}. Never guess.'
  ].join('\n');
}

let activeModel = MODEL;

async function askGemini(apiKey, prompt) {
  const models = [activeModel, ...FALLBACK_MODELS.filter((m) => m !== activeModel)];
  let lastErr = null;
  for (const model of models) {
    try {
      const out = await askGeminiModel(apiKey, prompt, model);
      activeModel = model; // stick with the first model that works
      return out;
    } catch (e) {
      lastErr = e;
      // Retired (404/400) or overloaded (503) models move to the next one; quota (429) is per key, so stop.
      if (!/HTTP (404|400|503)/.test(e.message)) throw e;
      console.warn(`   model ${model} unavailable (${e.message.slice(0, 80)}) — trying next`);
    }
  }
  throw lastErr;
}

async function askGeminiModel(apiKey, prompt, model) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0.1 }
  };
  let last = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    // Key in a header, not the URL, so it never appears in logs
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify(body) });
    if (res.status === 429 || res.status >= 500) {
      const err = await res.json().catch(() => ({}));
      last = `HTTP ${res.status}: ${String((err.error && err.error.message) || '').slice(0, 120)}`;
      await new Promise((r) => setTimeout(r, 20000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const cand = data.candidates && data.candidates[0];
    const text = ((cand && cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
    const chunks = (cand && cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
    // Grounding chunk titles are the source domains (uris are Google redirect links)
    const groundedDomains = chunks.map((c) => String((c.web && (c.web.domain || c.web.title)) || '').toLowerCase()).filter(Boolean);
    return { text, groundedDomains };
  }
  if (/HTTP 429/.test(last)) {
    throw new Error(`Gemini ${last} — Google Search grounding quota exhausted for this key (check https://ai.dev/rate-limit; grounding may need a billed project)`);
  }
  throw new Error(`Gemini ${last || 'no response'} after 3 attempts`);
}

// Pure validator — exported for tests.
export function vetCandidates(cropCode, crop, parsed, groundedDomains, knownStates, allowedTraits, today) {
  const accepted = [];
  const rejected = [];
  const have = new Set(crop.varieties.map((v) => varietyKey(v.name)));
  const list = parsed && Array.isArray(parsed.varieties) ? parsed.varieties : [];
  for (const v of list.slice(0, MAX_NEW_PER_CROP * 2)) {
    const why = [];
    const name = String(v.name || '').trim();
    const host = hostOf(v.sourceUrl);
    if (!name || name.length > 80) why.push('bad name');
    if (have.has(varietyKey(name))) why.push('already listed');
    if (!host || !OFFICIAL_DOMAIN.test(host)) why.push(`source not official (${host || 'none'})`);
    else if (!groundedDomains.some((d) => d === host || d.endsWith('.' + host) || host.endsWith('.' + d) || host.endsWith(d))) {
      why.push(`source ${host} not in Google Search grounding`);
    }
    if (PRIVATE_BRAND.test(`${name} ${v.releasedBy || ''}`)) why.push('private brand');
    const states = (Array.isArray(v.states) ? v.states : []).filter((s) => knownStates.includes(s));
    if (!states.length) why.push('no known states');
    const traits = (Array.isArray(v.traits) ? v.traits : []).filter((t) => allowedTraits.includes(t)).slice(0, 6);
    const year = Number(v.releaseYear);
    if (year && (year < Number(today.slice(0, 4)) - 3 || year > Number(today.slice(0, 4)))) why.push(`release year ${year} out of range`);
    for (const k of ['releasedBy', 'durationDays', 'yieldQtlPerAcre', 'noteHi']) if (!v[k] || String(v[k]).length > 200) why.push(`missing ${k}`);
    if (v.noteHi && !/[ऀ-ॿ]/.test(v.noteHi)) why.push('noteHi not Hindi');
    if (why.length) { rejected.push({ crop: cropCode, name, reasons: why }); continue; }
    have.add(varietyKey(name));
    accepted.push({
      crop: cropCode,
      variety: {
        name,
        releasedBy: String(v.releasedBy).trim(),
        durationDays: String(v.durationDays).trim(),
        yieldQtlPerAcre: String(v.yieldQtlPerAcre).trim(),
        traits: traits.length ? traits : ['HIGH_YIELD'],
        states,
        noteHi: String(v.noteHi).trim(),
        sourceUrl: String(v.sourceUrl).trim(),
        releaseYear: year || undefined,
        addedOn: today,
        verification: 'AI_GROUNDED_PENDING_AGRONOMIST_REVIEW'
      }
    });
    if (accepted.length >= MAX_NEW_PER_CROP) break;
  }
  return { accepted, rejected };
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY is not set (free key: https://aistudio.google.com/apikey).');
    process.exit(1);
  }
  const today = typeof args.date === 'string' ? args.date : istToday();
  const almanac = JSON.parse(fs.readFileSync(ALMANAC, 'utf8'));
  const knownStates = [...new Set([
    ...Object.keys(almanac.stateSuitability),
    ...Object.values(almanac.crops).flatMap((c) => c.varieties.flatMap((v) => v.states || []))
  ])].sort();
  const allowedTraits = [...new Set(Object.values(almanac.crops).flatMap((c) => c.varieties.flatMap((v) => v.traits || [])))].sort();
  const only = typeof args.crops === 'string' ? args.crops.split(',') : null;

  const overrides = { varietyUpserts: [], notesHi: '', research: { model: MODEL, ranOn: today, accepted: 0, rejected: [] } };
  for (const [code, crop] of Object.entries(almanac.crops)) {
    if (only && !only.includes(code)) continue;
    try {
      const { text, groundedDomains } = await askGemini(apiKey, buildPrompt(code, crop, knownStates, allowedTraits, today));
      const { accepted, rejected } = vetCandidates(code, crop, extractJson(text), groundedDomains, knownStates, allowedTraits, today);
      overrides.varietyUpserts.push(...accepted);
      overrides.research.rejected.push(...rejected);
      console.log(`${code}: +${accepted.length} accepted, ${rejected.length} rejected (grounded on ${groundedDomains.length} sources)`);
    } catch (e) {
      console.warn(`⚠️  ${code}: ${e.message}`);
      overrides.research.rejected.push({ crop: code, name: '', reasons: [`research failed: ${e.message}`] });
    }
    await new Promise((r) => setTimeout(r, 4000)); // stay well inside the free-tier rate limit
  }
  overrides.research.accepted = overrides.varietyUpserts.length;
  overrides.research.model = activeModel;
  overrides.notesHi = overrides.varietyUpserts.length
    ? `${overrides.varietyUpserts.length} नई सरकारी किस्में जोड़ी गईं (कृषि विशेषज्ञ समीक्षा के बाद)।`
    : '';

  const out = path.resolve(typeof args.out === 'string' ? args.out : path.join(root, `variety-research-${today.slice(0, 7)}.json`));
  fs.writeFileSync(out, JSON.stringify(overrides, null, 2) + '\n');

  const md = [
    `## Monthly variety research — ${today.slice(0, 7)}`,
    '',
    `Model: \`${activeModel}\` with Google Search grounding. **${overrides.varietyUpserts.length}** candidate(s) passed the official-source checks.`,
    '',
    overrides.varietyUpserts.length ? '| Crop | Variety | Released by | States | Source |\n|---|---|---|---|---|' : '_No new verifiable public-sector varieties found this month._',
    ...overrides.varietyUpserts.map((u) => `| ${u.crop} | ${u.variety.name} | ${u.variety.releasedBy} | ${u.variety.states.join(', ')} | [${hostOf(u.variety.sourceUrl)}](${u.variety.sourceUrl}) |`),
    '',
    '### Reviewer checklist',
    '- [ ] Open each source link and confirm the notification / release',
    '- [ ] Duration, yield and states match the source',
    '- [ ] Hindi note is correct and useful for farmers',
    '- [ ] Remove any row you cannot confirm before merging',
    '',
    `<details><summary>${overrides.research.rejected.length} candidate(s) rejected by the guardrails</summary>\n\n` +
      overrides.research.rejected.map((r) => `- ${r.crop} ${r.name}: ${r.reasons.join('; ')}`).join('\n') + '\n</details>'
  ].join('\n');
  fs.writeFileSync(out.replace(/\.json$/, '.md'), md + '\n');
  console.log(`✓ ${overrides.varietyUpserts.length} candidate varieties → ${path.relative(root, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
