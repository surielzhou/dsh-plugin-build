import assert from 'node:assert/strict';
import { isAutoDeniedSiteAuthError } from '../lib/site-auth.js';

for (const code of ['NO_PROVIDER', 'DELEGATED_CALLER', 'CALLER_NOT_LIVE']) {
  assert.equal(isAutoDeniedSiteAuthError({ code }), true, code);
}
for (const code of ['ASK_TIMED_OUT', 'ASK_ABORTED', 'PROVIDER_ERROR', undefined]) {
  assert.equal(isAutoDeniedSiteAuthError(code ? { code } : undefined), false, String(code));
}

console.log('SITE_AUTH_AUTO_DENIED_OK');
