// Reachability check from Vercel Mumbai (bom1) to data.gov.in.
// Uses data.gov.in's PUBLIC sample key: even a 429 reply proves the site is reachable.
export default async function handler(req, res) {
  const url = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b&format=json&limit=1';
  const started = Date.now();
  let out;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 20000);
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    out = { reachable: true, httpStatus: r.status, body: (await r.text()).slice(0, 160) };
  } catch (e) {
    out = { reachable: false, error: e.name === 'AbortError' ? 'timeout' : (e.cause && e.cause.code) || e.message };
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ region: process.env.VERCEL_REGION || 'unknown', ms: Date.now() - started, ...out });
}
