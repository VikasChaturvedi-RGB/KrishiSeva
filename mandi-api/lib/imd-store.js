// ============================================================================
// The last IMD district map, in Firestore liveAlerts/imdMap. Warnings only, nothing about
// farmers. Without the key, or when Firestore fails, the server works from its own memory.
// ============================================================================
async function doc() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return null;
  const { ready } = await import('./live-send.js');
  if (!ready()) return null;
  const { getFirestore } = await import('firebase-admin/firestore');
  return getFirestore().collection('liveAlerts').doc('imdMap');
}
const within = (p, ms) => { let t; return Promise.race([p, new Promise((ok, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };

// → [[state, { at, rows }]…]
export async function loadMap() {
  try {
    const ref = await doc();
    const d = ref && (await within(ref.get(), 4000)).data();
    return d && d.states ? JSON.parse(d.states) : [];
  } catch (e) { console.error('imd map load', e.code || '', e.message); return []; }
}
export async function saveMap(entries) {
  try {
    const ref = await doc(), states = JSON.stringify(entries);
    if (ref && states.length < 900000) await within(ref.set({ states, at: Date.now() }), 4000); // a document holds 1 MB
  } catch (e) { console.error('imd map save', e.code || '', e.message); }
}
