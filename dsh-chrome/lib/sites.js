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
 * Classify a navigation target before it is sent to Chrome. Only http(s)
 * URLs and about:blank are allowed; http(s) targets must be authorized.
 * @param {unknown} raw
 * @returns {{ allowed: boolean, origin: string | null }}
 */
export function classifyNavigationTarget(raw) {
  if (raw === 'about:blank') return { allowed: true, origin: null };
  const origin = siteOriginOf(raw);
  return origin ? { allowed: true, origin } : { allowed: false, origin: null };
}

/**
 * Post-action origin decision for a dynamically triggered navigation. A
 * destination is allowed only when it was pre-authorized for this call, has a
 * persisted grant/all-sites permission, and is not blocked.
 */
export function postActionOriginDecision(rawUrl, { allowedOrigins = [], siteGrants = {}, allowAllSites = false, blockedOrigins = [] } = {}) {
  const origin = siteOriginOf(rawUrl);
  if (origin === null) return { allowed: true, origin: null, blocked: false };
  const blocked = Array.isArray(blockedOrigins) && blockedOrigins.includes(origin);
  const allowed = !blocked && (
    allowedOrigins.includes(origin) || allowAllSites === true || Object.prototype.hasOwnProperty.call(siteGrants ?? {}, origin)
  );
  return { allowed, origin, blocked };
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
