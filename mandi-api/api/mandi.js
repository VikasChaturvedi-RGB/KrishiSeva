// ============================================================================
// GET /api/mandi?state=Uttar%20Pradesh
// Today's Agmarknet mandi prices for one state, fetched from data.gov.in by a
// Vercel function in Mumbai (bom1) — data.gov.in refuses US-hosted servers such
// as GitHub Actions, but answers from India.
//
// Response shape matches the app's daily files (web_simulator/mandi-daily.js):
//   { meta: { state, asOf, fetchedAt, source, unit }, crops: { WHEAT: { medianModalInrPerQtl,
//     marketsReporting, latestArrivalDate, markets: [{ market, district, variety, arrivalDate,
//     minInrPerQtl, maxInrPerQtl, modalInrPerQtl }] } } }
//
// Cached at Vercel's CDN for 6 h (served stale up to 24 h while refreshing), so
// data.gov.in sees only a few calls per state per day. Key: env DATA_GOV_IN_API_KEY.
// The first 18 crops match scripts/lib/agmarknet.mjs. The rest are live-only here: this API reads every
// row for a state in one go, while the scripts query per commodity (adding all 100 there multiplies calls).
// ============================================================================
const RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';
const MAX_MARKETS_PER_CROP = 25;

const AGMARK_COMMODITY = {
  SOYBEAN: ['Soyabean'], WHEAT: ['Wheat'], PADDY: ['Paddy(Dhan)(Common)', 'Paddy(Dhan)(Basmati)'], COTTON: ['Cotton'],
  CHICKPEA: ['Bengal Gram(Gram)(Whole)'], MUSTARD: ['Mustard'], MAIZE: ['Maize'], PIGEONPEA: ['Arhar (Tur/Red Gram)(Whole)'],
  GROUNDNUT: ['Groundnut'], SUGARCANE: ['Sugarcane'], POTATO: ['Potato'], ONION: ['Onion'],
  PEARL_MILLET: ['Bajra(Pearl Millet/Cumbu)'], FINGER_MILLET: ['Ragi (Finger Millet)'], GREENGRAM: ['Green Gram (Moong)(Whole)'],
  TOMATO: ['Tomato'], CHILLI: ['Dry Chillies', 'Green Chilli'], BANANA: ['Banana'],
  // Added with the 100-crop catalog (Agmarknet commodity names; a name that never appears simply returns no rows)
  SORGHUM: ['Jowar(Sorghum)'],
  BARLEY: ['Barley (Jau)'],
  BLACKGRAM: ['Black Gram (Urd Beans)(Whole)'],
  LENTIL: ['Lentil (Masur)(Whole)'],
  FIELD_PEA: ['Peas Wet', 'Peas(Dry)'],
  HORSEGRAM: ['Kulthi(Horse Gram)'],
  MOTHBEAN: ['Moath Dal'],
  COWPEA: ['Cowpea(Veg)', 'Cowpea (Lobia/Karamani)'],
  SESAME: ['Sesamum(Sesame,Gingelly,Til)'],
  SUNFLOWER: ['Sunflower'],
  CASTOR: ['Castor Seed'],
  LINSEED: ['Linseed'],
  NIGER: ['Niger Seed (Ramtil)'],
  SAFFLOWER: ['Safflower'],
  JUTE: ['Jute'],
  GUAR: ['Guar', 'Guar Seed(Cluster Beans Seed)'],
  BRINJAL: ['Brinjal'],
  CABBAGE: ['Cabbage'],
  CAULIFLOWER: ['Cauliflower'],
  OKRA: ['Bhindi(Ladies Finger)'],
  SWEET_POTATO: ['Sweet Potato'],
  TAPIOCA: ['Tapioca'],
  RADISH: ['Raddish'],
  CARROT: ['Carrot'],
  BOTTLE_GOURD: ['Bottle gourd'],
  BITTER_GOURD: ['Bitter gourd'],
  CUCUMBER: ['Cucumbar(Kheera)'],
  PUMPKIN: ['Pumpkin'],
  WATERMELON: ['Water Melon'],
  MUSKMELON: ['Karbuja(Musk Melon)'],
  CAPSICUM: ['Capsicum'],
  FRENCH_BEAN: ['Beans'],
  SPINACH: ['Spinach'],
  TARO: ['Colacasia'],
  ELEPHANT_FOOT_YAM: ['Elephant Yam (Suran)'],
  DRUMSTICK: ['Drumstick'],
  TURMERIC: ['Turmeric'],
  GINGER: ['Ginger(Green)', 'Ginger(Dry)'],
  GARLIC: ['Garlic'],
  CORIANDER: ['Corriander seed', 'Coriander(Leaves)'],
  CUMIN: ['Cummin Seed(Jeera)'],
  FENNEL: ['Soanf'],
  FENUGREEK: ['Methi Seeds', 'Methi(Leaves)'],
  AJWAIN: ['Ajwan'],
  BLACK_PEPPER: ['Black pepper'],
  CARDAMOM: ['Cardamoms'],
  COCONUT: ['Coconut', 'Copra'],
  ARECANUT: ['Arecanut(Betelnut/Supari)'],
  CASHEW: ['Cashewnuts'],
  MANGO: ['Mango'],
  MANDARIN: ['Orange'],
  SWEET_ORANGE: ['Mousambi(Sweet Lime)'],
  ACID_LIME: ['Lime', 'Lemon'],
  GUAVA: ['Guava'],
  PAPAYA: ['Papaya'],
  GRAPES: ['Grapes'],
  POMEGRANATE: ['Pomegranate'],
  APPLE: ['Apple'],
  PINEAPPLE: ['Pineapple'],
  SAPOTA: ['Chikoos(Sapota)'],
  LITCHI: ['Litchi'],
  JACKFRUIT: ['Jack Fruit'],
  AONLA: ['Amla(Nelli Kai)'],
  BER: ['Ber(Zizyphus/Borehannu)'],
  CUSTARD_APPLE: ['Custard Apple (Sharifa)'],
  MARIGOLD: ['Marigold(Calcutta)', 'Marigold(loose)'],
  ISABGOL: ['Isabgul (Psyllium)'],
  ROSE: ['Rose(Local)', 'Rose(Loose))'], MOGRA: ['Jasmine'], CHRYSANTHEMUM: ['Chrysanthemum(Loose)', 'Chrysanthemum'], TUBEROSE: ['Tube Rose(Loose)', 'Tube Rose(Single)'],
  CROSSANDRA: ['Kanakambara'], GLADIOLUS: ['Gladiolus Cut Flower'], LOTUS: ['Lotus'], CARNATION: ['Carnation'], GERBERA: ['Gerbera'], LILIUM: ['Lilly'],
  DRAGON_FRUIT: ['Dragon fruit'], KIWI: ['Kiwi Fruit'], FIG: ['Fig(Anjura/Anjeer)'], DATE_PALM: ['Dates'], STAR_FRUIT: ['Starfruit'], PASSION_FRUIT: ['Passion Fruit']
};
const CROP_BY_COMMODITY = Object.fromEntries(
  Object.entries(AGMARK_COMMODITY).flatMap(([code, names]) => names.map((n) => [n.toLowerCase(), code]))
);

// Exact state spellings used by Agmarknet
const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chattisgarh', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'NCT of Delhi', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const STATE_ALIASES = { delhi: 'NCT of Delhi', chhattisgarh: 'Chattisgarh', orissa: 'Odisha', uttaranchal: 'Uttarakhand' };

function agmarkState(input) {
  const s = String(input || '').trim().toLowerCase();
  if (!s) return null;
  if (STATE_ALIASES[s]) return STATE_ALIASES[s];
  return STATES.find((x) => x.toLowerCase() === s) || null;
}

const titleCase = (s) => String(s || '').trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
function isoDate(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
// Some markets report rupees per kg or per bunch in the per-quintal column (tomato "₹5/quintal").
// Never guess the right figure: drop what cannot be a quintal price, and one-product outliers.
const MIN_PER_QTL = 100; // ₹1 per kg
export function usable(list) {
  const byProduct = {};
  for (const r of list) if (r.modalInrPerQtl >= MIN_PER_QTL) (byProduct[r.commodity] = byProduct[r.commodity] || []).push(r);
  // One crop code can hold two products (dry and green chilli, coriander seed and leaf). Their prices
  // must not be ranked together: keep the product most markets report.
  const main = Object.values(byProduct).sort((a, b) => b.length - a.length)[0] || [];
  const mid = median(main.map((r) => r.modalInrPerQtl));
  return main.length < 3 ? main : main.filter((r) => r.modalInrPerQtl >= mid / 8 && r.modalInrPerQtl <= mid * 8);
}

function median(xs) {
  const a = xs.slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}

async function fetchPage(apiKey, state, offset) {
  const url = `https://api.data.gov.in/resource/${RESOURCE}?api-key=${encodeURIComponent(apiKey)}&format=json` +
    `&limit=1000&offset=${offset}&filters[state.keyword]=${encodeURIComponent(state)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) {
      const body = (await r.text().catch(() => '')).replace(/api-key=[^&\s"]+/g, 'api-key=***').slice(0, 120);
      throw new Error(`data.gov.in HTTP ${r.status} ${body}`);
    }
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({ error: 'GET_ONLY' });
  const state = agmarkState(req.query.state);
  if (!state) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    return res.status(400).json({ error: 'unknown state', states: STATES });
  }
  // Exactly one URL per state, so the CDN cache answers repeat calls. Extra or misspelt
  // parameters (often cache-busting bots) get a cached redirect to that URL instead of
  // a fresh, slow call to data.gov.in.
  const extra = Object.keys(req.query).filter((k) => k !== 'state');
  if (extra.length || req.query.state !== state) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    res.setHeader('Location', `/api/mandi?state=${encodeURIComponent(state)}`);
    return res.status(308).end();
  }
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'DATA_GOV_IN_API_KEY is not configured' });

  try {
    const records = [];
    for (let page = 0; page < 8; page++) {
      const d = await fetchPage(apiKey, state, page * 1000);
      const recs = Array.isArray(d.records) ? d.records : [];
      records.push(...recs);
      if (recs.length < 1000) break;
    }

    const byCrop = {};
    for (const r of records) {
      const crop = CROP_BY_COMMODITY[String(r.commodity || '').trim().toLowerCase()];
      const modal = Number(r.modal_price);
      if (!crop || !Number.isFinite(modal) || modal <= 0) continue;
      const min = Number(r.min_price), max = Number(r.max_price);
      (byCrop[crop] = byCrop[crop] || []).push({
        commodity: String(r.commodity || '').trim(), market: titleCase(r.market), district: titleCase(r.district), variety: String(r.variety || '').trim(),
        arrivalDate: isoDate(r.arrival_date),
        minInrPerQtl: Number.isFinite(min) && min > 0 ? min : modal,
        maxInrPerQtl: Number.isFinite(max) && max > 0 ? max : modal,
        modalInrPerQtl: modal
      });
    }

    const crops = {};
    let asOf = '';
    for (const [crop, all] of Object.entries(byCrop)) {
      const list = usable(all);
      if (!list.length) continue;
      list.sort((a, b) => (b.arrivalDate || '').localeCompare(a.arrivalDate || '') || b.modalInrPerQtl - a.modalInrPerQtl);
      const seen = new Set();
      const markets = [];
      for (const r of list) {
        const k = `${r.market}|${r.commodity}|${r.variety}`;
        if (seen.has(k)) continue;
        seen.add(k);
        markets.push(r);
        if (markets.length >= MAX_MARKETS_PER_CROP) break;
      }
      const latest = list.reduce((d, r) => (r.arrivalDate > d ? r.arrivalDate : d), '');
      if (latest > asOf) asOf = latest;
      crops[crop] = {
        medianModalInrPerQtl: median(list.map((r) => r.modalInrPerQtl)),
        marketsReporting: new Set(list.map((r) => r.market)).size,
        latestArrivalDate: latest,
        markets
      };
    }

    // 6 h fresh at the CDN, then serve the old copy (up to 24 h) while refreshing in the background
    // (no records at all = the source is not ready yet: look again in 15 minutes)
    res.setHeader('Cache-Control', records.length ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=900');
    return res.status(200).json({
      meta: {
        state, asOf, fetchedAt: new Date().toISOString(), records: records.length,
        source: 'Agmarknet via data.gov.in — Current daily price of various commodities from various markets (Mandi)',
        unit: 'INR per quintal'
      },
      crops
    });
  } catch (e) {
    // Don't cache failures for long; the app falls back to its last copy
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    console.error('mandi', String(e.message || e).slice(0, 200));
    return res.status(502).json({ error: 'SOURCE_UNAVAILABLE' });
  }
}
