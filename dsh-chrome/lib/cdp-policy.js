/** Policy for `chrome_cdp`: an allowlist of safe domains plus explicit denies. */

// chrome.debugger's 26-domain catalog minus cookie/storage/target/debug-sensitive
// domains. Unknown domains fail closed.
export const ALLOWED_CDP_DOMAINS = Object.freeze([
  'Accessibility', 'Audits', 'Console', 'CSS', 'DOM', 'DOMDebugger', 'DOMSnapshot',
  'Emulation', 'Fetch', 'IO', 'Input', 'Inspector', 'Log', 'Network', 'Overlay',
  'Page', 'Performance', 'Runtime', 'Tracing', 'WebAudio',
]);

const ALLOWED = new Set(ALLOWED_CDP_DOMAINS);

// Even with the "complete CDP" capability on and per-call approval, these
// exfiltrate cookies or reach beyond the owned tab and stay hard-denied.
export const DENIED_CDP_METHODS = Object.freeze([
  'Network.getAllCookies', 'Network.getCookies', 'Network.setCookie', 'Network.setCookies',
  'Network.deleteCookies', 'Network.clearBrowserCookies', 'Network.clearBrowserCache',
  'Network.loadNetworkResource',
]);

const DENIED = new Set(DENIED_CDP_METHODS);

/**
 * @param {unknown} method
 * @returns {{ allowed: boolean, domain?: string, reason?: string }}
 */
export function checkCdpMethod(method) {
  if (typeof method !== 'string' || !/^[A-Za-z][A-Za-z0-9]*\.[A-Za-z0-9]+$/.test(method)) {
    return { allowed: false, reason: 'method must look like Domain.command' };
  }
  const domain = method.slice(0, method.indexOf('.'));
  if (!ALLOWED.has(domain)) {
    return { allowed: false, reason: `CDP domain ${domain} is not in the bridge allowlist` };
  }
  if (DENIED.has(method)) {
    return { allowed: false, reason: `CDP method ${method} is always blocked by the bridge policy` };
  }
  return { allowed: true, domain };
}
