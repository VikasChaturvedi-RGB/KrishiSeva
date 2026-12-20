// Tells IndexNow search engines (Bing, Yandex, Naver, Seznam) which public pages changed.
// The key is public by design: it is the name of a file on the site that proves the site is ours.
//   node scripts/seo/indexnow.mjs [--all] [--dry]      without --all: only today's and yesterday's price pages
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const web = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'web_app');
const key = 'cde79d814a411d292d4e5e2680117c34';
const since = new Date(Date.now() - 36 * 36e5).toISOString().slice(0, 10);
const read = (f, all) => [...fs.readFileSync(path.join(web, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)/g)].filter((m) => all || m[2] >= since).map((m) => m[1]);
const urlList = [...new Set([...read('sitemap-mandi.xml', false), ...(process.argv.includes('--all') ? read('sitemap.xml', true) : [])])];
if (process.argv.includes('--dry') || !urlList.length) console.log(`${urlList.length} pages`);
else {
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: 'mridak.com', key, keyLocation: `https://mridak.com/${key}.txt`, urlList }), signal: AbortSignal.timeout(30000) });
  console.log(`IndexNow: ${urlList.length} pages, HTTP ${r.status}`);
  if (!r.ok) process.exit(1);
}
