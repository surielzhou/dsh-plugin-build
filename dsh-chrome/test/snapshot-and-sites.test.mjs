import assert from 'node:assert/strict';
import { compressAxTree, compressPageText } from '../lib/snapshot.js';
import { siteOriginOf, parseCommandOrigin, postActionOriginDecision } from '../lib/sites.js';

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
assert.equal(text.truncatedBy, 'chars');
assert.match(text.text, /text truncated/);

// #26: node-limit truncation is distinguishable from char-limit truncation,
// and the hint only suggests parameters the snapshot tool actually accepts.
const many = [{ nodeId: 'root', ignored: false, role: { value: 'RootWebArea' }, name: { value: 'Many' }, childIds: Array.from({ length: 300 }, (_, i) => `b${i}`) }];
for (let i = 0; i < 300; i += 1) many.push({ nodeId: `b${i}`, ignored: false, role: { value: 'button' }, name: { value: `item ${i}` }, childIds: [] });
const atNodeLimit = compressAxTree(many, { maxNodes: 250, maxChars: 30000 });
assert.equal(atNodeLimit.truncated, true);
assert.equal(atNodeLimit.truncatedBy, 'nodes');
assert.equal(atNodeLimit.elementCount, 250);
assert.match(atNodeLimit.text, /node limit \(250\)/);
assert.match(atNodeLimit.text, /Increasing maxChars cannot bypass maxNodes/);
assert.doesNotMatch(atNodeLimit.text, /smaller scope/);
const atCharLimit = compressAxTree(nodes, { maxNodes: 1000, maxChars: 80 });
assert.equal(atCharLimit.truncatedBy, 'chars');
assert.match(atCharLimit.text, /character limit \(80\)/);
assert.match(atCharLimit.text, /larger maxChars/);
assert.doesNotMatch(atCharLimit.text, /smaller scope/);

assert.equal(siteOriginOf('https://Example.com:443/a?b=1'), 'https://example.com');
assert.equal(siteOriginOf('http://localhost:3000/x'), 'http://localhost:3000');
assert.equal(siteOriginOf('http://localhost:3001/x'), 'http://localhost:3001');
assert.notEqual(siteOriginOf('http://localhost:3000/x'), siteOriginOf('http://localhost:3001/x'));
assert.equal(siteOriginOf('about:blank'), null);
assert.equal(siteOriginOf('chrome://extensions'), null);
assert.equal(parseCommandOrigin('https://example.com/path'), 'https://example.com');
assert.throws(() => parseCommandOrigin('chrome://extensions'));

// #28: a JS-triggered navigation to an origin not authorized for this call
// and not covered by a grant is not allowed; blocked destinations stay blocked.
const origins = ['https://a.test', 'https://b.test', 'https://blocked.test'];
assert.equal(postActionOriginDecision('https://b.test/page', { allowedOrigins: ['https://a.test'] }).allowed, false);
assert.equal(postActionOriginDecision('https://b.test/page', { allowedOrigins: ['https://a.test', 'https://b.test'] }).allowed, true);
assert.equal(postActionOriginDecision('https://b.test/page', { allowedOrigins: [], siteGrants: { 'https://b.test': {} } }).allowed, true);
assert.equal(postActionOriginDecision('https://b.test/page', { allowedOrigins: [], allowAllSites: true }).allowed, true);
assert.deepEqual(postActionOriginDecision('https://blocked.test/x', { allowedOrigins: ['https://blocked.test'], blockedOrigins: ['https://blocked.test'] }), { allowed: false, origin: 'https://blocked.test', blocked: true });
assert.equal(postActionOriginDecision('about:blank', { allowedOrigins: [] }).allowed, true);

console.log('SNAPSHOT_AND_SITES_OK');
