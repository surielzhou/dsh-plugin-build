import assert from 'node:assert/strict';
import fs from 'node:fs';

// Static L1 contract: chrome.debugger attaches through the extension's
// attachedTabs set and must be detached at every ownership loss point.
const index = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const extension = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');

const release = index.match(/function releaseTab\([\s\S]*?\n  \}/);
assert.ok(release, 'releaseTab function not found');
assert.match(release[0], /request\('debugger\.detach', \{ tabId \}, \{ waitForConnectionMs: 0 \}\)\.catch\(\(\) => \{\}\)/, 'releaseTab must best-effort detach without a cold-start wait');

const disposed = index.match(/function onAgentDisposed\([\s\S]*?\n  \}/);
assert.ok(disposed, 'onAgentDisposed function not found');
assert.match(disposed[0], /releaseTab\(agent, tabId\)/, 'agent disposal must go through releaseTab');

const disconnect = extension.match(/function onPortDisconnect\([\s\S]*?\n\}/);
assert.ok(disconnect, 'onPortDisconnect not found');
assert.match(disconnect[0], /detachAllAttachedTabs\(\)/, 'port disconnect must detach all attached tabs');

const detachAll = extension.match(/function detachAllAttachedTabs\([\s\S]*?\n\}/);
assert.ok(detachAll, 'detachAllAttachedTabs not found');
assert.match(detachAll[0], /chrome\.debugger\.detach\(/);
assert.match(detachAll[0], /attachedTabs\.clear\(\)/);

console.log('DEBUGGER_LIFECYCLE_CONTRACT_OK');
