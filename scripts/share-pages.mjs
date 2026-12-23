// One copy of the app page per language (mridak.com/kn …). WhatsApp, Facebook and others read
// the link preview from the page's head without running the app, and only once, when the link
// is shared: so every language needs its own address. Only the head and the guide links at the foot differ.
// Words: scripts/share-cards.json. Written to the web outputs only (not git, not Android).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GUIDES } from './seo/crop-lang.mjs';
import { MACHINE_WORDS } from './seo/machine-pages.mjs';
import { englishName } from './seo/english-guide.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
let data; // read once, for all languages
/** Links to this language's own price page, crop guides and machine pages, for people and for search engines */
export function guideLinks(lang) {
  const g = GUIDES[lang];
  if (!g) return '';
  data = data || { slugs: read('scripts/seo/crop-slugs.json'), crops: read('backend/src/data/crop-variety-almanac.json').crops, key: new Map(read('scripts/i18n/source-strings.json').strings.map((s) => [s.text, s.key])) };
  const pack = read(`web_simulator/i18n/${lang}.json`).strings;
  const name = (c) => (lang === 'en' ? englishName(c, c) : pack[data.key.get(data.crops[c].cropNameHi)] || '').replace(/\s*[(/].*$/, '').trim();
  const main = [[g.mandi, g.w.price.replace(/^₹\s*/, '')], ['/crops/' + lang, g.w.all], ['/machines/' + lang, MACHINE_WORDS[lang].all]];
  const crops = g.main.map((c) => [`/crops/${lang}/${data.slugs[c]}`, name(c)]);
  const a = (list) => list.filter((x) => x[1]).map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join('');
  // Same layout as the Hindi page: main sections as buttons, crops as chips (privacy links sit below, in .app-legal-meta)
  return `<p class="app-legal-links" data-no-i18n><span class="fl-main">${a(main)}</span><span class="fl-crops">${a(crops)}</span></p>`;
}

export const CARDS = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'share-cards.json'), 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function sharePage(html, lang) {
  const [locale, title, text] = CARDS[lang];
  const url = `https://mridak.com/${lang}`;
  const swap = (re, to) => {
    if ((html.match(new RegExp(re, 'g')) || []).length !== 1) throw new Error(`share page: expected one ${re} in index.html`);
    html = html.replace(re, () => to);
  };
  const meta = (kind, name, value) => swap(new RegExp(`<meta ${kind}="${name}" content="[^"]*">`), `<meta ${kind}="${name}" content="${esc(value)}">`);
  swap(/<html lang="hi">/, `<html lang="${lang}">`);
  swap(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  meta('name', 'description', text);
  meta('property', 'og:title', title);
  meta('property', 'og:description', text);
  meta('property', 'og:url', url);
  meta('property', 'og:locale', locale);
  meta('name', 'twitter:title', title);
  swap(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  // A language with no guides of its own keeps the Hindi links
  const links = guideLinks(lang);
  if (links) swap(/<p class="app-legal-links"[^>]*>.*?<\/p>/, links);
  return html;
}
