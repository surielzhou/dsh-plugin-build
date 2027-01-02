import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  snapshotPresentationMeta,
  actPresentationMeta,
  tabsPresentationMeta,
  downloadPresentationMeta,
  screenshotPresentationMeta,
} from '../lib/presentation.js';

const moved = actPresentationMeta({}, {action:'replaceText',navigated:true,resultKnown:false,oldText:'private',newText:'private'});
assert.ok(moved.navigated && moved.resultKnown === false && !moved.verified);
assert.doesNotMatch(JSON.stringify(moved),/private/);
const safeMeta = actPresentationMeta({}, { action:'paste', verified:true, autoObserved:true, text:'private' });
assert.ok(safeMeta.verified && safeMeta.autoObserved && !('text' in safeMeta));
const interactiveShot = screenshotPresentationMeta({}, {viewId:'private',cssWidth:640,cssHeight:320});
assert.ok(interactiveShot.interactive && interactiveShot.cssWidth === 640 && !('viewId' in interactiveShot));
const snapshot = snapshotPresentationMeta({}, {
  tabId: 9, url: 'https://example.com/result?q=新中式', title: 'Results', mode: 'text',
  truncated: true, elementCount: 12, snapshotId: 's1', text: 'large visible text is not copied',
});
assert.deepEqual(snapshot, {
  tabId: 9, url: 'https://example.com/result?q=新中式', title: 'Results', mode: 'text',
  truncated: true, truncatedBy: null, elementCount: 12, snapshotId: 's1',
});
assert.equal('text' in snapshot, false);

const act = actPresentationMeta({ action: 'navigate' }, {
  tabId: 9, action: 'navigate', url: 'https://example.com/next', title: 'Next', refsInvalidated: true,
});
assert.equal(act.url, 'https://example.com/next');
assert.equal(act.title, 'Next');
assert.equal(act.refsInvalidated, true);

const tabs = tabsPresentationMeta({ action: 'list' }, {
  tabs: [{ tabId: 9, windowId: 1, active: true, pinned: false, discarded: false, groupId: null, url: 'https://example.com/', title: 'Example', owned: true }],
});
assert.equal(tabs.tabs.length, 1);
assert.equal(tabs.tabs[0].url, 'https://example.com/');
assert.equal(tabs.tabs[0].owned, true);
assert.equal(tabs.count, 1);

const dl = downloadPresentationMeta({ action: 'download' }, {
  action: 'download', downloadDirectory: '/tmp/dl', id: 4, filename: '/tmp/dl/a.txt', bytes: 5,
});
assert.equal(dl.filename, '/tmp/dl/a.txt');
assert.equal(dl.bytes, 5);
const dlList = downloadPresentationMeta({ action: 'list' }, {
  action: 'list', downloadDirectory: '/tmp/dl', downloads: [{ filename: '/tmp/dl/a.txt', bytes: 5, modifiedAt: 1 }], count: 1,
});
assert.equal(dlList.downloads[0].filename, '/tmp/dl/a.txt');
const dlMoved = downloadPresentationMeta({ action: 'download' }, {
  action: 'download', filename: '/tmp/dl/final.txt', bytes: 5, moved: true, browserRecordMayBeStale: true,
});
assert.equal(dlMoved.moved, true);
assert.equal(dlMoved.browserRecordMayBeStale, true);

const shot = screenshotPresentationMeta({}, { tabId: 9, url: 'https://example.com/', title: 'Example', width: 800, height: 600, fullPage: false });
assert.equal(shot.url, 'https://example.com/');

const source = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
for (const name of ['snapshotPresentationMeta', 'actPresentationMeta', 'tabsPresentationMeta', 'downloadPresentationMeta', 'screenshotPresentationMeta']) {
  assert.match(source, new RegExp(`presentationMeta: ${name}`), `${name} not wired to a tool output`);
}

console.log('PRESENTATION_META_OK');
