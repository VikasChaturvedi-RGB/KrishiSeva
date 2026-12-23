// Checks a feedback message (no network, no Firebase) — used by api/feedback.js and the offline tests
export const TYPES = ['feedback', 'question', 'feature', 'problem', 'privacy', 'helpful']; // privacy = DPDP grievance or data request // helpful = 👍/👎 under an advice

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

export function validate(body) {
  const b = body && typeof body === 'object' ? body : {};
  const type = TYPES.includes(b.type) ? b.type : null;
  const message = clip(b.message, 2000);
  if (!type) return { error: 'BAD_TYPE' };
  if (message.length < 5) return { error: 'TOO_SHORT' };
  const rating = Number(b.rating);
  return {
    doc: {
      type, message,
      rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
      contact: clip(b.contact, 120) || null,
      lang: clip(b.lang, 8) || 'hi',
      screen: clip(b.screen, 40) || null,
      state: clip(b.state, 60) || null,
      district: clip(b.district, 60) || null,
      crop: clip(b.crop, 30) || null,
      appVersion: clip(b.appVersion, 40) || null
    }
  };
}
