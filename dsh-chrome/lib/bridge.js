/** Host-side Unix-domain-socket bridge to the dsh-chrome native messaging host. */

import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { ChromeBridgeError } from './errors.js';

const MAX_FRAME = 32 * 1024 * 1024;
// Chromium's native messaging contract: a message written by the native host
// to Chrome's stdout is limited to 1 MiB. Reject before writing to the host so
// an oversized request cannot tear down the port and every session's tabs.
const MAX_NATIVE_OUTBOUND_FRAME = 1024 * 1024;
const CAPABILITY_KEYS = ['history', 'upload', 'download', 'eval', 'cdp'];

function normalizeCapabilities(input) {
  const result = {};
  for (const key of CAPABILITY_KEYS) result[key] = Boolean(input && input[key] === true);
  return result;
}

function encodeFrame(message) {
  const payload = Buffer.from(JSON.stringify(message), 'utf8');
  const header = Buffer.allocUnsafe(4);
  header.writeUInt32LE(payload.length, 0);
  return Buffer.concat([header, payload]);
}

function unlinkQuiet(file) {
  try {
    fs.unlinkSync(file);
  } catch {
    // Missing is fine.
  }
}

export class BridgeServer {
  /**
   * @param {{ homeDir?: string, version?: string, logger?: Pick<Console,'warn'|'info'> }=} options
   */
  constructor(options = {}) {
    this.homeDir = options.homeDir ?? process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
    this.version = options.version ?? '0.1.0';
    this.logger = options.logger ?? console;
    /** Optional Host callback: a ready browser connection was lost. */
    this.onConnectionClosed = options.onConnectionClosed ?? null;
    this.server = null;
    this.conns = new Set();
    this.started = false;
    this.instanceId = null;
    this.socketPath = null;
    this.currentFile = path.join(this.homeDir, 'chrome-bridge', 'run', 'current.json');
  }

  hasConnection() {
    for (const conn of this.conns) if (conn.ready && !conn.closed) return true;
    return false;
  }

  /** The extension's live capability switches, or null while disconnected. */
  getCapabilities() {
    const conn = this._readyConnection();
    return conn ? normalizeCapabilities(conn.capabilities) : null;
  }

  _readyConnection() {
    for (const conn of this.conns) if (conn.ready && !conn.closed) return conn;
    return undefined;
  }

  _assertPreviousInstanceDead() {
    let prev = null;
    try {
      prev = JSON.parse(fs.readFileSync(this.currentFile, 'utf8'));
    } catch {
      return;
    }
    if (prev && typeof prev.pid === 'number' && prev.pid !== process.pid) {
      let alive = false;
      try {
        process.kill(prev.pid, 0);
        alive = true;
      } catch (error) {
        alive = error?.code === 'EPERM';
      }
      if (alive) {
        throw new ChromeBridgeError(
          'BRIDGE_ALREADY_RUNNING',
          `Another dsh-chrome bridge is already running (pid ${prev.pid}). Stop it before starting this one.`,
        );
      }
    }
  }

  async start() {
    if (this.started) return;
    const runDir = path.join(this.homeDir, 'chrome-bridge', 'run');
    fs.mkdirSync(runDir, { recursive: true, mode: 0o700 });
    try {
      fs.chmodSync(runDir, 0o700);
    } catch {
      // Best effort on filesystems that do not support chmod.
    }
    this._assertPreviousInstanceDead();

    // Only one bridge is supported per DSH_HOME. Clean leftover sockets from a
    // dead instance before creating our own.
    for (const name of fs.readdirSync(runDir)) {
      if (name.endsWith('.sock')) unlinkQuiet(path.join(runDir, name));
    }

    this.instanceId = randomUUID();
    this.socketPath = path.join(runDir, `${this.instanceId}.sock`);
    const server = net.createServer((socket) => this._onConnection(socket));
    this.server = server;
    await new Promise((resolve, reject) => {
      const onError = (error) => {
        server.removeListener('listening', onListening);
        reject(error);
      };
      const onListening = () => {
        server.removeListener('error', onError);
        resolve();
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(this.socketPath);
    });
    server.on('error', (error) => this.logger.warn('[dsh-chrome] bridge socket error', error));
    try {
      fs.chmodSync(this.socketPath, 0o600);
    } catch {
      // Best effort.
    }

    const pointer = {
      version: 1,
      socket: this.socketPath,
      pid: process.pid,
      startedAt: new Date().toISOString(),
    };
    const tmp = `${this.currentFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(pointer), { mode: 0o600 });
    fs.renameSync(tmp, this.currentFile);
    try {
      fs.chmodSync(this.currentFile, 0o600);
    } catch {
      // Best effort.
    }
    this.started = true;
  }

  async stop() {
    if (!this.server) {
      this.started = false;
      return;
    }
    const server = this.server;
    this.server = null;
    for (const conn of this.conns) {
      conn.closed = true;
      try {
        conn.socket.destroy();
      } catch {
        // Already closed.
      }
      this._rejectPending(conn, new ChromeBridgeError('CONNECTION_LOST', 'DSH Chrome bridge stopped', { retryable: true }));
    }
    this.conns.clear();
    await new Promise((resolve) => {
      try {
        server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    if (this.socketPath) unlinkQuiet(this.socketPath);
    try {
      const pointer = JSON.parse(fs.readFileSync(this.currentFile, 'utf8'));
      if (pointer.socket === this.socketPath) unlinkQuiet(this.currentFile);
    } catch {
      // Pointer already gone or belongs to someone else.
    }
    this.started = false;
  }

  _rejectPending(conn, error) {
    for (const [, entry] of conn.pending) {
      try {
        entry.reject(error);
      } catch {
        // reject should not throw.
      }
    }
    conn.pending.clear();
  }

  _send(conn, message) {
    if (conn.closed) return;
    try {
      conn.socket.write(encodeFrame(message));
      return true;
    } catch (error) {
      this.logger.warn('[dsh-chrome] failed to write bridge frame', error);
    }
  }

  _sendError(conn, id, code, message, hint) {
    this._send(conn, {
      v: 1,
      id,
      type: 'response',
      error: { code, message, hint, retryable: false },
    });
  }

  _onConnection(socket) {
    /** @type {{socket: import('node:net').Socket, buffer: Buffer, ready: boolean, browserId: string | null, pending: Map<string, any>, closed: boolean}} */
    const conn = {
      socket,
      buffer: Buffer.alloc(0),
      ready: false,
      browserId: null,
      pending: new Map(),
      closed: false,
    };
    this.conns.add(conn);

    socket.on('data', (chunk) => {
      if (conn.closed) return;
      conn.buffer = conn.buffer.length === 0 ? chunk : Buffer.concat([conn.buffer, chunk]);
      while (conn.buffer.length >= 4) {
        const length = conn.buffer.readUInt32LE(0);
        if (length > MAX_FRAME) {
          this.logger.warn('[dsh-chrome] bridge frame too large; closing connection');
          socket.destroy();
          return;
        }
        if (conn.buffer.length < 4 + length) break;
        const payload = conn.buffer.subarray(4, 4 + length).toString('utf8');
        conn.buffer = conn.buffer.subarray(4 + length);
        let message;
        try {
          message = JSON.parse(payload);
        } catch {
          this._sendError(conn, null, 'INVALID_REQUEST', 'Bridge frame is not valid JSON');
          continue;
        }
        this._handleMessage(conn, message);
      }
    });

    socket.on('error', () => {
      // 'close' will follow and reject pending requests.
    });

    socket.on('close', () => {
      conn.closed = true;
      this.conns.delete(conn);
      const wasReady = conn.ready;
      this._rejectPending(
        conn,
        new ChromeBridgeError('CONNECTION_LOST', 'Chrome bridge connection closed', { retryable: true }),
      );
      if (wasReady && typeof this.onConnectionClosed === 'function') {
        try {
          this.onConnectionClosed();
        } catch (error) {
          this.logger.warn('[dsh-chrome] connection-closed handler failed', error);
        }
      }
    });
  }

  _handleMessage(conn, message) {
    if (!message || typeof message !== 'object') return;
    if (message.type === 'response') {
      const entry = conn.pending.get(message.id);
      if (!entry) return;
      conn.pending.delete(message.id);
      if (message.error) {
        const error = message.error;
        entry.reject(
          new ChromeBridgeError(
            typeof error.code === 'string' ? error.code : 'INTERNAL',
            typeof error.message === 'string' ? error.message : 'Chrome bridge error',
            { hint: error.hint, retryable: Boolean(error.retryable) },
          ),
        );
      } else {
        entry.resolve(message.result);
      }
      return;
    }

    if (message.type === 'request') {
      if (message.method === 'bridge.hello') {
        const params = message.params || {};
        if (params.protocol !== 1) {
          this._sendError(conn, message.id, 'UNSUPPORTED_PROTOCOL', `Unsupported bridge protocol: ${params.protocol}`);
          return;
        }
        const browserId = typeof params.browserId === 'string' && params.browserId.length > 0 ? params.browserId : null;
        if (!browserId) {
          this._sendError(conn, message.id, 'INVALID_REQUEST', 'bridge.hello requires params.browserId');
          return;
        }
        // A reconnected extension replaces its previous live connection.
        for (const other of [...this.conns]) {
          if (other !== conn && other.ready && other.browserId === browserId && !other.closed) {
            other.socket.destroy();
          }
        }
        conn.ready = true;
        conn.browserId = browserId;
        conn.meta = {
          extensionVersion: params.extensionVersion,
          browser: params.browser,
          capabilities: params.capabilities,
          state: params.state,
        };
        conn.capabilities = normalizeCapabilities(params.state?.capabilitySwitches);
        this._send(conn, {
          v: 1,
          id: message.id,
          type: 'response',
          result: { protocol: 1, accepted: true, hostVersion: this.version },
        });
        return;
      }
      if (!conn.ready) {
        this._sendError(conn, message.id, 'NOT_CONNECTED', 'bridge.hello must complete before other requests');
        return;
      }
      this._sendError(conn, message.id, 'UNKNOWN_METHOD', `Unsupported bridge request: ${String(message.method)}`);
      return;
    }

    if (message.type === 'event') {
      if (!conn.ready) return;
      if (!conn.state) conn.state = {};
      if (message.event === 'state' && message.data && typeof message.data === 'object') {
        conn.state = { ...conn.state, ...message.data };
      }
      if (message.event === 'capabilities' && message.data && typeof message.data === 'object') {
        conn.capabilities = normalizeCapabilities(message.data.capabilitySwitches ?? message.data);
      }
    }
  }

  /**
   * Send a request to the connected extension and await its response.
   * @returns {Promise<any>}
   */
  async request(method, params = {}, { timeoutMs = 30000, signal, waitForConnectionMs = 0, onSent } = {}) {
    let conn = this._readyConnection();
    if (!conn && waitForConnectionMs > 0) {
      conn = await this.waitForConnection(waitForConnectionMs, { signal });
    }
    if (!conn) {
      throw new ChromeBridgeError(
        'NOT_CONNECTED',
        'The DSH Chrome bridge is not connected. Start Chrome with the DSH Chrome extension loaded and wait for Connected.',
        { retryable: true },
      );
    }
    return new Promise((resolve, reject) => {
      const id = randomUUID();
      const message = { v: 1, id, type: 'request', method, params };
      const frame = encodeFrame(message);
      if (frame.length > MAX_NATIVE_OUTBOUND_FRAME) {
        reject(new ChromeBridgeError(
          'FRAME_TOO_LARGE',
          `Chrome bridge request "${method}" serializes to ${frame.length} bytes; Chrome native messaging limits host-to-browser messages to ${MAX_NATIVE_OUTBOUND_FRAME} bytes. Reduce the payload (transfer chunking is not implemented).`,
          { hint: 'Reduce request params (for example lower snapshot maxChars); >1 MiB transfer chunking is not implemented yet.' },
        ));
        return;
      }
      let timer;
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onAbort);
        conn.pending.delete(id);
        fn(value);
      };
      const onAbort = () => finish(reject, new ChromeBridgeError('CANCELLED', 'Chrome bridge request was cancelled'));
      const entry = {
        resolve: (value) => finish(resolve, value),
        reject: (error) => finish(reject, error),
      };
      if (signal) {
        if (signal.aborted) {
          reject(new ChromeBridgeError('CANCELLED', 'Chrome bridge request was cancelled'));
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }
      timer = setTimeout(() => {
        entry.reject(
          new ChromeBridgeError('TIMEOUT', `Chrome bridge request "${method}" timed out after ${timeoutMs}ms`, {
            retryable: true,
          }),
        );
      }, timeoutMs);
      conn.pending.set(id, entry);
      // Local transport acknowledgement only. The peer may not have
      // finished the request when the caller cancels a pressed input.
      if (this._send(conn, message)) onSent?.();
    });
  }

  /**
   * One-shot headless runs create a fresh UDS socket on every invocation. Wait
   * a bounded time for the extension's reconnect (quick retries or its 30s
   * alarm) before returning NOT_CONNECTED to the first tool call.
   * @returns {Promise<object|undefined>}
   */
  async waitForConnection(timeoutMs, { signal } = {}) {
    const deadline = Date.now() + Math.max(0, timeoutMs);
    for (;;) {
      if (signal?.aborted) {
        throw new ChromeBridgeError('CANCELLED', 'Chrome bridge request was cancelled');
      }
      const conn = this._readyConnection();
      if (conn) return conn;
      const left = deadline - Date.now();
      if (left <= 0) return undefined;
      await new Promise((resolve) => {
        let timer;
        const onAbort = () => {
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
          resolve();
        };
        timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, Math.min(50, left));
        timer.unref?.();
        signal?.addEventListener('abort', onAbort, { once: true });
      });
    }
  }
}
