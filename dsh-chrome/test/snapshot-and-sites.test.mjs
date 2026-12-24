import assert from 'node:assert/strict';
import { compressAxTree, compressPageText } from '../lib/snapshot.js';
import { siteOriginOf, parseCommandOrigin } from '../lib/sites.js';

const nodes = [
  { nodeId: '1', ignored: false, role: { value: 'RootWebArea' }, name: { value: 'Example' }, childIds: ['2', '3'] },
  { nodeId: '2', ignored: false, role: { value: 'heading' }, name: { value: 'Welcome' }, childIds: ['4'] },
  { nodeId: '3', ignored: false, role: { value: 'button' }, name: { value: 'Sign in' }, backendDOMNodeId: 42, childIds: [] },
  { nodeId: '4', ignored: false, role: { value: 'StaticText' }, name: { value: 'Hello there' }, childIds: [] },
];

const snap = compressAxTree(nodes, { maxNodes: 4, maxChars: 1000 });
assert.match(snap.text, /\[e1\] RootWebArea "Example"/);
assert.match(snap.text, /\[e2\] heading "Welcome"/);
assert.match(snap.text, /\[e3\] StaticText "Hello there"/);
assert.match(snap.text, /\[e4\] button "Sign in"/);
assert.equal(snap.refs.get('e4').backendDOMNodeId, 42);
assert.equal(snap.elementCount, 4);
const limited = compressAxTree(nodes, { maxNodes: 3, maxChars: 1000 });
assert.match(limited.text, /truncated/);
assert.equal(limited.elementCount, 3);
const continued = compressAxTree(nodes, { startRef: 10 });
assert.match(continued.text, /\[e10\] RootWebArea "Example"/);
assert.equal(continued.refs.has('e1'), false);

const text = compressPageText('a'.repeat(50), { maxChars: 20 });
assert.equal(text.truncated, true);
assert.match(text.text, /text truncated/);

assert.equal(siteOriginOf('https://Example.com:443/a?b=1'), 'https://example.com');
assert.equal(siteOriginOf('http://localhost:3000/x'), 'http://localhost:3000');
assert.equal(siteOriginOf('http://localhost:3001/x'), 'http://localhost:3001');
assert.notEqual(siteOriginOf('http://localhost:3000/x'), siteOriginOf('http://localhost:3001/x'));
assert.equal(siteOriginOf('about:blank'), null);
assert.equal(siteOriginOf('chrome://extensions'), null);
assert.equal(parseCommandOrigin('https://example.com/path'), 'https://example.com');
assert.throws(() => parseCommandOrigin('chrome://extensions'));

console.log('SNAPSHOT_AND_SITES_OK');
