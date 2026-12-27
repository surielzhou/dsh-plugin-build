import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classifyNavigationTarget } from '../lib/sites.js';

assert.deepEqual(classifyNavigationTarget('https://example.com/path?q=1'), { allowed: true, origin: 'https://example.com' });
assert.deepEqual(classifyNavigationTarget('http://127.0.0.1:59321/index.html'), { allowed: true, origin: 'http://127.0.0.1:59321' });
assert.deepEqual(classifyNavigationTarget('about:blank'), { allowed: true, origin: null });
assert.deepEqual(classifyNavigationTarget('chrome://settings'), { allowed: false, origin: null });
assert.deepEqual(classifyNavigationTarget('javascript:alert(1)'), { allowed: false, origin: null });
assert.deepEqual(classifyNavigationTarget('not a url'), { allowed: false, origin: null });

// The runtime policy is wired inside index.js; this contract check guards the
// ordering and that chrome_tabs create cannot bypass authorizeOrigin.
const source = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const highRiskAt = source.indexOf('const highRiskCapability = HIGH_RISK_CAPABILITIES[exec.name];');
const start = source.lastIndexOf("if (exec.name === 'chrome_tabs') {", highRiskAt);
const end = highRiskAt;
assert.ok(start >= 0 && end > start, 'chrome_tabs preExecute branch not found');
const branch = source.slice(start, end);
assert.match(branch, /args\.action === 'create'/);
assert.match(branch, /classifyNavigationTarget\(rawUrl\)/);
assert.match(branch, /policyContext\.set\(exec, \{ actionClass, origin: target\.origin \?\? undefined, origins: \[target\.origin\] \}\)/);
assert.ok(branch.indexOf('classifyNavigationTarget(rawUrl)') < branch.indexOf('authorizeOrigin(exec, target.origin, actionClass)'));
assert.ok(branch.indexOf('authorizeOrigin(exec, target.origin, actionClass)') < branch.indexOf('return next();'));
assert.match(branch, /chrome_tabs create only supports http\(s\) URLs or about:blank\./);
assert.match(branch, /'TAB_RESTRICTED'/);

// #29: the per-tab queue must cover the action, ref invalidation and
// post-action metadata refresh, not only runChromeAct alone.
const actStart = source.indexOf("name: 'chrome_act'");
const actEnd = source.indexOf('const chromeScreenshotTool', actStart);
assert.ok(actStart >= 0 && actEnd > actStart, 'chrome_act tool block not found');
const actSource = source.slice(actStart, actEnd);
const queueStart = actSource.indexOf('runTabActionSlot(withTabActionQueue, tabId, {');
assert.ok(queueStart >= 0, 'chrome_act must use the complete per-tab slot helper');
const queueEnd = actSource.indexOf('entry.url = tab.url;', queueStart);
const queuedBlock = actSource.slice(queueStart, queueEnd);
assert.ok(queuedBlock.includes('runChromeAct('), 'action must be inside the queue');
assert.ok(queuedBlock.includes("request('tabs.list'"), 'metadata refresh must be inside the queue');
assert.ok(queuedBlock.includes('entry.snapshotId = null;'), 'ref invalidation must be inside the queue');

// #28: a dynamic navigation with an unexpected post-action origin must not
// return the new page's title/URL and must not hand back active refs.
assert.match(actSource, /originAuthorizationRequired/);
assert.match(actSource, /url: afterOriginAllowed \? tab\.url : null/);
assert.match(actSource, /title: afterOriginAllowed \? tab\.title : null/);
assert.match(actSource, /if \(!afterOriginAllowed\)/);
assert.match(actSource, /isUrlAuthorized/);
assert.match(actSource, /originChanged/);
assert.match(actSource, /store\.touchGrant\(afterOrigin\)/);
assert.match(source, /connectionEpoch/);
assert.match(source, /isCurrentSlot/);

// #37: chrome_download download must check blocklist before approval and
// authorize the target origin after approval; list keeps the no-origin path.
const dlStart = source.indexOf("if (exec.name === 'chrome_download') {");
const dlEnd = source.indexOf("if (!highRiskCapability", dlStart);
assert.ok(dlStart >= 0 && dlEnd > dlStart, 'chrome_download preExecute branch not found');
const dlSource = source.slice(dlStart, dlEnd);
assert.match(dlSource, /store\.blockedSync\(origin\)/);
assert.match(dlSource, /policyContext\.set\(exec, \{ actionClass, origin, origins: \[origin\] \}\)/);
assert.ok(dlSource.indexOf('store.blockedSync(origin)') < dlSource.indexOf('requestHighRiskApproval(exec, \'download\''));
assert.ok(dlSource.indexOf('requestHighRiskApproval(exec, \'download\'') < dlSource.indexOf('authorizeOrigin(exec, origin, actionClass)'));
assert.match(dlSource, /action: 'list'|action === 'download'/);

console.log('TABS_CREATE_AUTH_OK');
