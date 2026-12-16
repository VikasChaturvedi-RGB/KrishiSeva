// ============================================================================
// GET /api/geo — the visitor's approximate Indian state, from Vercel's own
// IP-location headers (x-vercel-ip-country / x-vercel-ip-country-region).
// Used only to pick a starting app language before the farmer gives a location.
// Nothing is stored or logged; the IP address itself is never returned.
// Mobile-network IPs are sometimes placed in the operator's hub state, so the
// app treats this as a guess: GPS / PIN code / the farmer's own choice win.
// ============================================================================

// ISO 3166-2:IN subdivision codes → state names used by the app (STATE_LANG in guest-mode.js)
const REGION_STATE = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar',
  CH: 'Chandigarh', CT: 'Chhattisgarh', CG: 'Chhattisgarh', DH: 'Dadra and Nagar Haveli and Daman and Diu',
  DN: 'Dadra and Nagar Haveli and Daman and Diu', DD: 'Dadra and Nagar Haveli and Daman and Diu', DL: 'Delhi',
  GA: 'Goa', GJ: 'Gujarat', HP: 'Himachal Pradesh', HR: 'Haryana', JH: 'Jharkhand', JK: 'Jammu and Kashmir',
  KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep', MH: 'Maharashtra', ML: 'Meghalaya',
  MN: 'Manipur', MP: 'Madhya Pradesh', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha', OD: 'Odisha', PB: 'Punjab',
  PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim', TG: 'Telangana', TS: 'Telangana', TN: 'Tamil Nadu',
  TR: 'Tripura', UP: 'Uttar Pradesh', UT: 'Uttarakhand', UK: 'Uttarakhand', WB: 'West Bengal'
};

export function stateFromHeaders(h) {
  const country = String(h['x-vercel-ip-country'] || '').toUpperCase();
  const region = String(h['x-vercel-ip-country-region'] || '').toUpperCase();
  return { country: country || null, state: country === 'IN' ? (REGION_STATE[region] || null) : null };
}

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  // Different for every visitor: never cache at the edge or in shared caches
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); return res.status(204).end(); }
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET_ONLY' });
  return res.status(200).json(stateFromHeaders(req.headers || {}));
}
