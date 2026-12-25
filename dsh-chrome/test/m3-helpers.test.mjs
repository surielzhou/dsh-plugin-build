import assert from 'node:assert/strict';
import { checkCdpMethod, ALLOWED_CDP_DOMAINS, DENIED_CDP_METHODS } from '../lib/cdp-policy.js';
import { boundJsonValue } from '../lib/bound.js';

assert.equal(checkCdpMethod('Runtime.evaluate').allowed, true);
assert.equal(checkCdpMethod('Network.getResponseBody').allowed, true);
assert.equal(checkCdpMethod('Page.navigate').allowed, true);
assert.equal(checkCdpMethod('Network.getAllCookies').allowed, false);
assert.equal(checkCdpMethod('Network.getCookies').allowed, false);
assert.equal(checkCdpMethod('Target.getTargets').allowed, false);
assert.equal(checkCdpMethod('Storage.getCookies').allowed, false);
assert.equal(checkCdpMethod('Browser.close').allowed, false);
assert.equal(checkCdpMethod('Security.enable').allowed, false);
assert.equal(checkCdpMethod('not a method').allowed, false);
assert.ok(ALLOWED_CDP_DOMAINS.includes('Runtime'));
assert.ok(DENIED_CDP_METHODS.includes('Network.getAllCookies'));

const small = boundJsonValue({ a: 1, b: ['x'] }, 100);
assert.deepEqual(small.value, { a: 1, b: ['x'] });
assert.equal(small.truncated, false);
const big = boundJsonValue({ text: 'x'.repeat(500) }, 50);
assert.equal(big.truncated, true);
assert.equal(big.value.length, 50);
assert.equal(big.originalLength > 500, true);
const undef = boundJsonValue(undefined, 100);
assert.equal(undef.value, 'undefined');

console.log('M3_HELPERS_OK');
