import { fileURLToPath } from 'node:url';
import { BridgeServer } from '../lib/bridge.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// Keep the socket path short on macOS and isolate simultaneous checkouts.
const home = fs.mkdtempSync('/tmp/dsh-br-');
process.on('exit', () => fs.rmSync(home, { recursive: true, force: true }));

function encode(message) {
  const payload = Buffer.from(JSON.stringify(message), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(payload.length, 0);
  return Buffer.concat([header, payload]);
}

let connectionClosedCount = 0;
const bridge = new BridgeServer({ homeDir: home });
bridge.onConnectionClosed = () => { connectionClosedCount += 1; };
await bridge.start();
console.log('bridge started at', bridge.socketPath);

const host = spawn('python3', [
  fileURLToPath(new URL('../native-host/dsh-chrome-host.py', import.meta.url)),
  'chrome-extension://dbifanpjngcfifjelbcmjhcebaajoklp/',
], { env: { ...process.env, DSH_HOME: home }, stdio: ['pipe', 'pipe', 'pipe'] });
host.stderr.on('data', (d) => process.stderr.write('[host-err] ' + d));

let buffer = Buffer.alloc(0);
const wsWaiters = new Map();
let autoRespondToStateGet = true;
function onFrame(message) {
  if (message.type === 'response' && message.id === 'hello-1') {
    wsWaiters.get('hello-1')?.(message);
    return;
  }
  if (message.type === 'request') {
    assert.equal(message.method, 'state.get');
    if (!autoRespondToStateGet) return;
    host.stdin.write(encode({
      v: 1, id: message.id, type: 'response',
      result: { connected: true, paused: false, capabilitySwitches: { history: false } },
    }));
  }
}
host.stdout.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length >= 4) {
    const length = buffer.readUInt32LE(0);
    if (buffer.length < 4 + length) break;
    const payload = buffer.subarray(4, 4 + length).toString('utf8');
    buffer = buffer.subarray(4 + length);
    onFrame(JSON.parse(payload));
  }
});

const helloResponse = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('hello timed out')), 5000);
  wsWaiters.set('hello-1', (message) => { clearTimeout(timer); resolve(message); });
  host.stdin.write(encode({
    v: 1, id: 'hello-1', type: 'request', method: 'bridge.hello',
    params: {
      protocol: 1, extensionVersion: '0.1.0', browserId: 'test-browser',
      browser: { family: 'chrome', version: 'test' }, capabilities: [],
      state: { paused: false, capabilitySwitches: { history: true } },
    },
  }));
});
assert.equal(helloResponse.result.accepted, true);
assert.equal(helloResponse.result.protocol, 1);
assert.equal(bridge.hasConnection(), true);
assert.deepEqual(bridge.getCapabilities(), { history: true, upload: false, download: false, eval: false, cdp: false });
console.log('HELLO_OK');

const state = await bridge.request('state.get', {}, { timeoutMs: 5000 });
assert.equal(state.connected, true);
console.log('STATE_GET_OK');

// No write notification on a pre-cancelled request. After the send the
// notification must run before an abort can reject the pending request.
for (const before of [true, false]) {
  const controller = new AbortController();
  if (before) controller.abort();
  let sent = 0;
  await assert.rejects(bridge.request('state.get', {}, {
    timeoutMs: 5000, signal: controller.signal,
    onSent() { sent++; controller.abort(); },
  }), { code: 'CANCELLED' });
  assert.equal(sent, before ? 0 : 1);
}

const pointer = JSON.parse(fs.readFileSync(path.join(home, 'chrome-bridge', 'run', 'current.json'), 'utf8'));
assert.equal(pointer.socket, bridge.socketPath);
assert.equal((fs.statSync(pointer.socket).mode & 0o777).toString(8), '600');
console.log('POINTER_OK', (fs.statSync(pointer.socket).mode & 0o777).toString(8));

host.stdin.write(encode({
  v: 1, type: 'event', event: 'capabilities', data: { capabilitySwitches: { eval: true } },
}));
await new Promise((resolve) => setTimeout(resolve, 50));
assert.equal(bridge.getCapabilities().eval, true);
assert.equal(bridge.getCapabilities().history, false);
console.log('CAPABILITIES_OK');

// Chrome native messaging limits a host→browser message to 1 MiB. The Host
// must reject an oversized request before writing it to the native host;
// otherwise Chrome drops the port and clears all session tab/ref bindings.
const oversize = await bridge.request('state.get', { blob: 'x'.repeat(1024 * 1024) }, { timeoutMs: 1000 }).then(
  () => { throw new Error('oversized request unexpectedly resolved'); },
  (error) => error,
);
assert.equal(oversize.code, 'FRAME_TOO_LARGE');
const afterOversize = await bridge.request('state.get', {}, { timeoutMs: 5000 });
assert.equal(afterOversize.connected, true, 'oversized request must not break an existing bridge connection');
console.log('FRAME_TOO_LARGE_OK');

// A request still pending when the browser connection dies must reject with
// CONNECTION_LOST, and the Host callback must observe the lost ready connection.
autoRespondToStateGet = false;
const pendingRejection = bridge.request('state.get', {}, { timeoutMs: 5000 }).then(
  () => { throw new Error('pending request unexpectedly resolved'); },
  (error) => error,
);
await new Promise((resolve) => setTimeout(resolve, 150));
host.kill('SIGTERM');
const rejection = await pendingRejection;
assert.equal(rejection.code, 'CONNECTION_LOST');
await new Promise((resolve) => setTimeout(resolve, 150));
assert.equal(bridge.hasConnection(), false);
assert.equal(connectionClosedCount, 1);
console.log('PENDING_CONNECTION_LOST_OK');

// Reconnecting must not replay the request that was pending when the old
// connection died. Start a fresh host connection and make sure it sees the
// hello request only — no automatic retry of the earlier state.get request.
const host2 = spawn('python3', [
  fileURLToPath(new URL('../native-host/dsh-chrome-host.py', import.meta.url)),
  'chrome-extension://dbifanpjngcfifjelbcmjhcebaajoklp/',
], { env: { ...process.env, DSH_HOME: home }, stdio: ['pipe', 'pipe', 'pipe'] });
host2.stderr.on('data', (d) => process.stderr.write('[host2-err] ' + d));
let buffer2 = Buffer.alloc(0);
let host2Requests = [];
let host2Methods = [];
let clickCount = 0;
let resolveHello2;
const hello2Done = new Promise((resolve) => { resolveHello2 = resolve; });
host2.stdout.on('data', (chunk) => {
  buffer2 = Buffer.concat([buffer2, chunk]);
  while (buffer2.length >= 4) {
    const length = buffer2.readUInt32LE(0);
    if (buffer2.length < 4 + length) break;
    const payload = buffer2.subarray(4, 4 + length).toString('utf8');
    buffer2 = buffer2.subarray(4 + length);
    const message = JSON.parse(payload);
    if (message.type === 'request') {
      host2Requests.push(message.id);
      host2Methods.push(message.method);
      if (message.method === 'act.click') clickCount += 1;
    }
    if (message.id === 'hello-2') resolveHello2(message);
  }
});
host2.stdin.write(encode({
  v: 1, id: 'hello-2', type: 'request', method: 'bridge.hello',
  params: {
    protocol: 1, extensionVersion: '0.1.0', browserId: 'test-browser',
    browser: { family: 'chrome', version: 'test' }, capabilities: [],
    state: { paused: false, capabilitySwitches: {} },
  },
}));
const hello2 = await Promise.race([
  hello2Done,
  new Promise((_, reject) => setTimeout(() => reject(new Error('reconnect hello timed out')), 5000)),
]);
assert.equal(hello2.result.accepted, true);
await new Promise((resolve) => setTimeout(resolve, 150));
assert.deepEqual(host2Requests, []);
console.log('NO_PENDING_REPLAY_OK');

// #30: a stateful write can commit before its response is lost. The fake
// extension increments its click counter when it receives act.click and then
// drops the connection without replying. The call must reject; a new
// connection must not replay the write (clickCount stays 1).
const writeLost = bridge.request('act.click', { ref: 'e1' }, { timeoutMs: 5000 }).then(
  () => { throw new Error('lost write response unexpectedly resolved'); },
  (error) => error,
);
await new Promise((resolve) => setTimeout(resolve, 150));
assert.ok(host2Methods.includes('act.click'), 'fake extension must have received the write');
assert.equal(clickCount, 1, 'write side effect must have happened before the lost response');
host2.kill('SIGTERM');
const writeRejected = await writeLost;
assert.equal(writeRejected.code, 'CONNECTION_LOST');
await new Promise((resolve) => setTimeout(resolve, 150));
assert.equal(bridge.hasConnection(), false);
console.log('WRITE_RESPONSE_LOST_OK');

const host3 = spawn('python3', [
  fileURLToPath(new URL('../native-host/dsh-chrome-host.py', import.meta.url)),
  'chrome-extension://dbifanpjngcfifjelbcmjhcebaajoklp/',
], { env: { ...process.env, DSH_HOME: home }, stdio: ['pipe', 'pipe', 'pipe'] });
host3.stderr.on('data', (d) => process.stderr.write('[host3-err] ' + d));
let buffer3 = Buffer.alloc(0);
let host3Methods = [];
let resolveHello3;
const hello3Done = new Promise((resolve) => { resolveHello3 = resolve; });
host3.stdout.on('data', (chunk) => {
  buffer3 = Buffer.concat([buffer3, chunk]);
  while (buffer3.length >= 4) {
    const length = buffer3.readUInt32LE(0);
    if (buffer3.length < 4 + length) break;
    const payload = buffer3.subarray(4, 4 + length).toString('utf8');
    buffer3 = buffer3.subarray(4 + length);
    const message = JSON.parse(payload);
    if (message.type === 'request') host3Methods.push(message.method);
    if (message.id === 'hello-3') resolveHello3(message);
  }
});
host3.stdin.write(encode({
  v: 1, id: 'hello-3', type: 'request', method: 'bridge.hello',
  params: {
    protocol: 1, extensionVersion: '0.1.0', browserId: 'test-browser',
    browser: { family: 'chrome', version: 'test' }, capabilities: [],
    state: { paused: false, capabilitySwitches: {} },
  },
}));
const hello3 = await Promise.race([
  hello3Done,
  new Promise((_, reject) => setTimeout(() => reject(new Error('reconnect hello 3 timed out')), 5000)),
]);
assert.equal(hello3.result.accepted, true);
await new Promise((resolve) => setTimeout(resolve, 150));
assert.deepEqual(host3Methods, [], 'reconnected bridge must not replay the committed write');
assert.equal(clickCount, 1, 'write must remain exactly-once (no automatic replay)');
console.log('WRITE_NO_REPLAY_OK');
host3.kill('SIGTERM');
await new Promise((resolve) => setTimeout(resolve, 150));

await bridge.stop();
assert.equal(fs.existsSync(pointer.socket), false);
assert.equal(fs.existsSync(path.join(home, 'chrome-bridge', 'run', 'current.json')), false);
console.log('STOP_CLEANUP_OK');

// With no extension connected, a bounded cold-start wait must not turn a real
// NOT_CONNECTED into a hang; it returns the same error after the wait window.
const waitHome = path.join(home, 'wait');
const waitBridge = new BridgeServer({ homeDir: waitHome });
await waitBridge.start();
const waitStart = Date.now();
const waitError = await waitBridge.request('state.get', {}, { waitForConnectionMs: 120, timeoutMs: 1000 }).then(
  () => { throw new Error('request without extension unexpectedly resolved'); },
  (error) => error,
);
assert.equal(waitError.code, 'NOT_CONNECTED');
assert.ok(Date.now() - waitStart >= 100, 'request returned before the connection wait window');
await waitBridge.stop();
console.log('CONNECTION_WAIT_OK');

console.log('ALL_BRIDGE_TESTS_PASSED');
