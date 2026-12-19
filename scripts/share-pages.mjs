// One copy of the app page per language (mridak.com/kn …). WhatsApp, Facebook and others read
// the link preview from the page's head without running the app, and only once, when the link
// is shared: so every language needs its own address. Only the head differs; the app is the same.
// Words: scripts/share-cards.json. Written to the web outputs only (not git, not Android).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  return html;
}
