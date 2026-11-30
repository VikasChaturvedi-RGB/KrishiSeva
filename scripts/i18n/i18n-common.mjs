// Shared by the i18n build scripts. The runtime (web_simulator/i18n-runtime.js)
// implements the SAME normalise() and hashKey() — keep them identical.

// Collapse whitespace so DOM text nodes and source strings compare equal
export function normalise(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

// FNV-1a 32-bit → base36 (compact JSON keys; ~3k strings, collisions negligible)
export function hashKey(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
