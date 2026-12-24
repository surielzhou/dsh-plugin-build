/** Site-key helpers shared by policy and `/chrome-sites`. */

/**
 * Return the canonical http(s) origin for a URL, or null for about:blank /
 * unsupported schemes. This is the only site key used for grants.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function siteOriginOf(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return null;
  if (raw === 'about:blank') return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Parse a user-supplied origin (must include scheme) for `/chrome-sites`.
 * @param {string} raw
 * @returns {string}
 */
export function parseCommandOrigin(raw) {
  const input = String(raw || '').trim();
  if (!input) throw new Error('missing origin');
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error(`invalid origin: ${input}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`origin must be http(s): ${input}`);
  }
  return url.origin;
}
