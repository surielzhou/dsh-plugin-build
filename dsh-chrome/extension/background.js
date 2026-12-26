/**
 * dsh-chrome MV3 service worker.
 *
 * Connects to the DSH-launched native messaging host `com.deepseek.dsh_chrome`,
 * authenticates the bridge with Chrome's `allowed_origins`, and exposes a thin
 * Chrome layer (tabs, chrome.debugger/CDP) to the DSH Host plugin.
 *
 * This file deliberately contains no site-policy decisions: all approval and
 * origin enforcement lives in the DSH Host bundle.
 */

const HOST_NAME = 'com.deepseek.dsh_chrome';
const PROTOCOL = 1;
const RECONNECT_ALARM = 'dsh-chrome-reconnect';
const DEFAULT_CAPABILITIES = Object.freeze({
  history: false,
  upload: false,
  download: false,
  eval: false,
  cdp: false,
});

let port = null;
let connected = false;
let connecting = null;
let paused = false;
let lastError = null;
let quickRetryCount = 0;
let quickRetryTimer = null;
const QUICK_RETRY_DELAY_MS = 2000;
// Headless runs start a fresh bridge after the old port disconnects. Keep the
// fast reconnect alive long enough to cover that gap; the 30s alarm remains
// the backstop if the bridge is down for longer than this window.
const QUICK_RETRY_LIMIT = 15;
const attachedTabs = new Set();
/** Outgoing requests to the bridge (currently only bridge.hello). */
const pending = new Map();

function codedError(code, message, retryable = false) {
  const error = new Error(message || code);
  error.code = code;
  error.retryable = retryable;
  return error;
}

function downloadsSearch(query) {
  return new Promise((resolve, reject) => {
    chrome.downloads.search(query, (items) => {
      const error = chrome.runtime.lastError;
      if (error) reject(codedError('DOWNLOAD_FAILED', error.message || 'downloads search failed'));
      else resolve(Array.isArray(items) ? items : []);
    });
  });
}

function downloadInfo(item) {
  return {
    id: item.id,
    filename: item.filename || '',
    url: item.url || '',
    mime: item.mime || '',
    state: item.state || '',
    totalBytes: item.totalBytes || 0,
    receivedBytes: item.receivedBytes || 0,
    startTime: item.startTime || '',
    endTime: item.endTime || '',
    exists: item.exists === true,
  };
}

async function getStored() {
  return chrome.storage.local.get({
    browserId: null,
    capabilitySwitches: { ...DEFAULT_CAPABILITIES },
    paused: false,
  });
}

async function ensureBrowserId() {
  const { browserId } = await chrome.storage.local.get('browserId');
  if (typeof browserId === 'string' && browserId.length > 0) return browserId;
  const next = crypto.randomUUID();
  await chrome.storage.local.set({ browserId: next });
  return next;
}

async function setConnectionState(state, error = null) {
  lastError = error;
  await chrome.storage.local.set({ connectionState: state, lastError: error });
}

function scheduleReconnectAlarm() {
  try {
    void chrome.alarms.create(RECONNECT_ALARM, { periodInMinutes: 0.5 });
  } catch {
    // Alarms are best-effort; onStartup/onInstalled/onClick also call connect().
  }
}

function scheduleQuickRetry() {
  if (quickRetryTimer || quickRetryCount >= QUICK_RETRY_LIMIT) return;
  quickRetryCount += 1;
  quickRetryTimer = setTimeout(() => {
    quickRetryTimer = null;
    if (!connected && !connecting) void connect().catch(() => {});
  }, QUICK_RETRY_DELAY_MS);
}

function sendEvent(event, data) {
  if (!port || !connected) return;
  try {
    port.postMessage({ v: PROTOCOL, type: 'event', event, data });
  } catch {
    // A closed port is handled by onDisconnect.
  }
}

function toTabInfo(tab) {
  const groupId = typeof tab.groupId === 'number' && tab.groupId >= 0 ? tab.groupId : null;
  return {
    tabId: tab.id,
    windowId: tab.windowId,
    active: Boolean(tab.active),
    pinned: Boolean(tab.pinned),
    discarded: Boolean(tab.discarded),
    groupId,
    url: tab.url || tab.pendingUrl || '',
    title: tab.title || '',
  };
}

function isAllowedUrl(raw) {
  if (raw === 'about:blank') return true;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Same exposure rule as the Host contract: only http(s) and about:blank. */
function isExposedTab(tab) {
  if (!tab || typeof tab.id !== 'number' || tab.id < 0) return false;
  if (tab.incognito || tab.discarded) return false;
  const urls = [tab.url, tab.pendingUrl].filter((value) => typeof value === 'string' && value.length > 0);
  if (urls.length === 0) return false;
  return urls.every(isAllowedUrl);
}

async function listExposedTabs() {
  const tabs = await chrome.tabs.query({});
  return tabs
    .filter(isExposedTab)
    .map(toTabInfo)
    .sort((a, b) => a.windowId - b.windowId || a.tabId - b.tabId);
}

function debuggerAttach(tabId) {
  return new Promise((resolve, reject) => {
    chrome.debugger.attach({ tabId }, '1.3', () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

function debuggerDetach(tabId) {
  return new Promise((resolve, reject) => {
    chrome.debugger.detach({ tabId }, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

function debuggerSendCommand(target, method, params) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand(target, method, params || {}, (result) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(result);
    });
  });
}

function classifyAttachError(error) {
  const message = String(error?.message || error);
  if (/no tab with id/i.test(message)) return 'TAB_NOT_FOUND';
  if (/another debugger|already attached/i.test(message)) return 'DEBUGGER_BUSY';
  if (/cannot access|cannot attach|restricted|chrome:\/\//i.test(message)) return 'TAB_RESTRICTED';
  return 'DEBUGGER_ATTACH_FAILED';
}

async function attachTab(tabId) {
  if (attachedTabs.has(tabId)) return { attached: true, tabId };
  const tab = await chrome.tabs.get(tabId);
  if (!isExposedTab(tab)) throw codedError('TAB_RESTRICTED', 'This tab is not exposed by the bridge');
  try {
    await debuggerAttach(tabId);
  } catch (error) {
    throw codedError(classifyAttachError(error), String(error?.message || error));
  }
  attachedTabs.add(tabId);
  return { attached: true, tabId };
}

async function detachTab(tabId) {
  if (!attachedTabs.has(tabId)) return { detached: true, tabId };
  try {
    await debuggerDetach(tabId);
  } catch (error) {
    if (!/not attached/i.test(String(error?.message || error))) {
      throw codedError('DEBUGGER_DETACH_FAILED', String(error?.message || error));
    }
  } finally {
    attachedTabs.delete(tabId);
  }
  return { detached: true, tabId };
}

async function dispatch(method, params) {
  const p = params && typeof params === 'object' ? params : {};
  switch (method) {
    case 'state.get': {
      const stored = await getStored();
      return { connected, paused, capabilitySwitches: stored.capabilitySwitches || { ...DEFAULT_CAPABILITIES } };
    }
    case 'tabs.list':
      return { tabs: await listExposedTabs() };
    case 'history.query': {
      const text = typeof p.query === 'string' ? p.query : '';
      const startTime = Number.isFinite(p.fromMs) && p.fromMs >= 0 ? p.fromMs : 0;
      const endTime = Number.isFinite(p.toMs) && p.toMs >= 0 ? p.toMs : Date.now();
      const maxResults = Number.isInteger(p.maxResults) ? Math.max(1, Math.min(100, p.maxResults)) : 20;
      const entries = await new Promise((resolve, reject) => {
        chrome.history.search({ text, startTime, endTime, maxResults }, (results) => {
          const error = chrome.runtime.lastError;
          if (error) reject(codedError('HISTORY_FAILED', error.message || 'history search failed'));
          else resolve(Array.isArray(results) ? results : []);
        });
      });
      return {
        entries: entries.slice(0, maxResults).map((entry) => ({
          url: entry.url || '',
          title: entry.title || '',
          lastVisitTime: entry.lastVisitTime || 0,
          visitCount: entry.visitCount || 0,
        })),
      };
    }
    case 'downloads.save': {
      const url = typeof p.url === 'string' ? p.url : '';
      if (!/^https?:\/\//i.test(url)) throw codedError('INVALID_REQUEST', 'downloads.save requires an absolute http(s) URL');
      if (p.name !== undefined) {
        if (typeof p.name !== 'string' || p.name.length === 0 || p.name.length > 255
          || p.name.includes('/') || p.name.includes('\\') || p.name === '.' || p.name === '..') {
          throw codedError('INVALID_REQUEST', 'downloads.save name must be a plain file name');
        }
      }
      const timeoutMs = Number.isInteger(p.timeoutMs) ? Math.max(1000, Math.min(60000, p.timeoutMs)) : 30000;
      const options = { url, saveAs: false, conflictAction: 'uniquify' };
      if (p.name) options.filename = p.name;
      const id = await new Promise((resolve, reject) => {
        chrome.downloads.download(options, (downloadId) => {
          const error = chrome.runtime.lastError;
          if (error) reject(codedError('DOWNLOAD_FAILED', error.message || 'downloads.download failed'));
          else resolve(downloadId);
        });
      });
      const started = Date.now();
      while (Date.now() - started <= timeoutMs) {
        const [item] = await downloadsSearch({ id });
        if (item) {
          if (item.state === 'complete' && item.exists !== false) return { download: downloadInfo(item) };
          if (item.state === 'interrupted') {
            throw codedError('DOWNLOAD_FAILED', `Download interrupted: ${item.error || 'unknown error'}`);
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw codedError('TIMEOUT', `Download did not complete within ${timeoutMs}ms`);
    }
    case 'downloads.list':
    case 'downloads.wait': {
      const directory = typeof p.directory === 'string' ? p.directory : '';
      if (!directory) throw codedError('INVALID_REQUEST', `${method} requires directory`);
      const prefix = directory.endsWith('/') ? directory : `${directory}/`;
      const searchAll = () => new Promise((resolve, reject) => {
        chrome.downloads.search({}, (items) => {
          const error = chrome.runtime.lastError;
          if (error) reject(codedError('DOWNLOAD_FAILED', error.message || 'downloads search failed'));
          else resolve(Array.isArray(items) ? items : []);
        });
      });
      const toInfo = (item) => ({
        id: item.id,
        filename: item.filename || '',
        url: item.url || '',
        mime: item.mime || '',
        state: item.state || '',
        totalBytes: item.totalBytes || 0,
        receivedBytes: item.receivedBytes || 0,
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        exists: item.exists === true,
      });
      const managed = (items) => items
        .filter((item) => typeof item.filename === 'string' && item.filename.startsWith(prefix))
        .sort((a, b) => String(b.startTime || '').localeCompare(String(a.startTime || '')) || Number(b.id || 0) - Number(a.id || 0));
      if (method === 'downloads.list') {
        const items = await searchAll();
        return { downloads: managed(items).slice(0, 50).map(toInfo) };
      }
      const timeoutMs = Number.isInteger(p.timeoutMs) ? Math.max(1000, Math.min(60000, p.timeoutMs)) : 15000;
      const started = Date.now();
      while (Date.now() - started <= timeoutMs) {
        const items = await searchAll();
        const latest = managed(items)[0];
        if (latest) {
          if (latest.state === 'complete' && latest.exists !== false) return { download: toInfo(latest) };
          if (latest.state === 'interrupted') {
            throw codedError('DOWNLOAD_FAILED', `Download interrupted: ${latest.error || 'unknown error'}`);
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw codedError('TIMEOUT', `No managed download completed within ${timeoutMs}ms`);
    }
    case 'tabs.create': {
      const url = typeof p.url === 'string' && p.url.length > 0 ? p.url : 'about:blank';
      if (!isAllowedUrl(url)) throw codedError('TAB_RESTRICTED', `Refusing to open non-http(s) URL: ${url}`);
      const tab = await chrome.tabs.create({ url, active: p.active !== false });
      return { tab: toTabInfo(tab) };
    }
    case 'tabs.activate': {
      const tabId = Number(p.tabId);
      const tab = await chrome.tabs.get(tabId);
      await chrome.tabs.update(tabId, { active: true });
      try {
        await chrome.windows.update(tab.windowId, { focused: true });
      } catch {
        // Focusing a window is best-effort.
      }
      return { tab: toTabInfo(await chrome.tabs.get(tabId)) };
    }
    case 'tabs.close': {
      const tabId = Number(p.tabId);
      await chrome.tabs.remove(tabId);
      attachedTabs.delete(tabId);
      return { closed: true, tabId };
    }
    case 'tabs.group': {
      const tabId = Number(p.tabId);
      const groupId = await chrome.tabs.group({ tabIds: [tabId] });
      if (typeof p.title === 'string' && p.title.length > 0) {
        try {
          await chrome.tabGroups.update(groupId, { title: p.title.slice(0, 40) });
        } catch {
          // The title is cosmetic; grouping already succeeded.
        }
      }
      return { groupId };
    }
    case 'debugger.attach':
      return attachTab(Number(p.tabId));
    case 'debugger.detach':
      return detachTab(Number(p.tabId));
    case 'cdp': {
      const tabId = Number(p.tabId);
      if (!Number.isInteger(tabId)) throw codedError('INVALID_REQUEST', 'cdp requires a numeric tabId');
      const methodName = typeof p.method === 'string' ? p.method : '';
      if (!methodName) throw codedError('INVALID_REQUEST', 'cdp requires method');
      if (!attachedTabs.has(tabId)) await attachTab(tabId);
      const target = { tabId };
      if (typeof p.sessionId === 'string' && p.sessionId.length > 0) target.sessionId = p.sessionId;
      try {
        return { result: await debuggerSendCommand(target, methodName, p.params || {}) };
      } catch (error) {
        throw codedError('CDP_COMMAND_FAILED', String(error?.message || error));
      }
    }
    default:
      throw codedError('UNKNOWN_METHOD', `Unsupported bridge method: ${method}`);
  }
}

function sendResponse(p, id, result) {
  try {
    p.postMessage({ v: PROTOCOL, id, type: 'response', result });
  } catch {
    // Port closed while handling; onDisconnect will clean up.
  }
}

function sendError(p, id, error) {
  try {
    p.postMessage({
      v: PROTOCOL,
      id,
      type: 'response',
      error: {
        code: error?.code || 'INTERNAL',
        message: String(error?.message || error),
        hint: error?.hint,
        retryable: Boolean(error?.retryable),
      },
    });
  } catch {
    // Port closed while handling.
  }
}

async function handleRequest(p, message) {
  try {
    if (paused) throw codedError('PAUSED', 'Browser use was paused from the Chrome debugger warning');
    const result = await dispatch(message.method, message.params || {});
    sendResponse(p, message.id, result);
  } catch (error) {
    sendError(p, message.id, error);
  }
}

function onPortMessage(p, message) {
  if (p !== port || !message || typeof message !== 'object') return;
  if (message.type === 'response') {
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) {
      entry.reject(codedError(message.error.code || 'INTERNAL', message.error.message || 'Bridge error', Boolean(message.error.retryable)));
    } else {
      entry.resolve(message.result);
    }
    return;
  }
  if (message.type === 'request') {
    void handleRequest(p, message);
    return;
  }
  if (message.type === 'event' && message.event === 'capabilities') {
    // The Host is the source of truth for grants; capability switches come from this extension.
    return;
  }
}

function rejectPending(error) {
  for (const [, entry] of pending) entry.reject(error);
  pending.clear();
}

function detachAllAttachedTabs() {
  for (const attached of [...attachedTabs]) {
    chrome.debugger.detach({ tabId: attached }, () => { void chrome.runtime.lastError; });
  }
  attachedTabs.clear();
}

function onPortDisconnect(p) {
  if (p !== port) return;
  const runtimeError = chrome.runtime.lastError;
  const message = runtimeError?.message || 'native bridge disconnected';
  port = null;
  connected = false;
  rejectPending(codedError('CONNECTION_LOST', message, true));
  void setConnectionState('disconnected', message);
  // The Host may be shutting down (one-shot exit / disable / reload). Do not
  // leave Chrome's debugger banner attached to the user's tabs.
  detachAllAttachedTabs();
  scheduleReconnectAlarm();
  scheduleQuickRetry();
}

async function connect() {
  if (connected && port) return true;
  if (connecting) return connecting;
  connecting = (async () => {
    const browserId = await ensureBrowserId();
    const stored = await getStored();
    paused = Boolean(stored.paused);
    await setConnectionState('connecting', null);
    let p;
    try {
      p = chrome.runtime.connectNative(HOST_NAME);
    } catch (error) {
      await setConnectionState('disconnected', String(error?.message || error));
      scheduleReconnectAlarm();
      scheduleQuickRetry();
      throw error;
    }
    port = p;
    p.onMessage.addListener((message) => onPortMessage(p, message));
    p.onDisconnect.addListener(() => onPortDisconnect(p));

    const id = crypto.randomUUID();
    const handshake = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(codedError('TIMEOUT', 'Bridge handshake timed out after 5s', true));
      }, 5000);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
    });

    try {
      p.postMessage({
        v: PROTOCOL,
        id,
        type: 'request',
        method: 'bridge.hello',
        params: {
          protocol: PROTOCOL,
          extensionVersion: chrome.runtime.getManifest().version,
          browserId,
          browser: { family: 'chrome', version: navigator.userAgent || '' },
          capabilities: ['flatSessions', 'tabGroups'],
          state: {
            paused,
            capabilitySwitches: stored.capabilitySwitches || { ...DEFAULT_CAPABILITIES },
          },
        },
      });
      const welcome = await handshake;
      if (!welcome || welcome.protocol !== PROTOCOL || welcome.accepted !== true) {
        throw codedError('UNSUPPORTED_PROTOCOL', 'Bridge protocol handshake was not accepted');
      }
      connected = true;
      quickRetryCount = 0;
      if (quickRetryTimer) {
        clearTimeout(quickRetryTimer);
        quickRetryTimer = null;
      }
      await setConnectionState('connected', null);
      return true;
    } catch (error) {
      try { p.disconnect(); } catch {}
      if (port === p) port = null;
      connected = false;
      await setConnectionState('disconnected', String(error?.message || error));
      scheduleReconnectAlarm();
      scheduleQuickRetry();
      throw error;
    }
  })();
  connecting.finally(() => { connecting = null; }).catch(() => {});
  return connecting;
}

// ----- Chrome events -> bridge events / local state -----

if (chrome.debugger?.onDetach?.addListener) {
  chrome.debugger.onDetach.addListener((source, reason) => {
    const tabId = source?.tabId;
    if (typeof tabId === 'number') attachedTabs.delete(tabId);
    if (reason === 'canceled_by_user') {
      paused = true;
      void chrome.storage.local.set({ paused: true });
      sendEvent('state', { paused: true });
      // A user Cancel must stop all debugger sessions immediately.
      detachAllAttachedTabs();
    }
    sendEvent('debuggerDetached', { tabId: typeof tabId === 'number' ? tabId : null, reason: String(reason || '') });
  });
}

if (chrome.tabs?.onRemoved?.addListener) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    attachedTabs.delete(tabId);
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.paused) paused = Boolean(changes.paused.newValue);
  if (changes.capabilitySwitches && connected) {
    sendEvent('capabilities', { capabilitySwitches: changes.capabilitySwitches.newValue });
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === RECONNECT_ALARM && !connected) {
    void connect().catch(() => {});
  }
});

chrome.runtime.onInstalled.addListener(() => {
  scheduleReconnectAlarm();
  void connect().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  scheduleReconnectAlarm();
  void connect().catch(() => {});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'dsh-chrome-reconnect') return false;
  void connect()
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }));
  return true;
});

scheduleReconnectAlarm();
void connect().catch(() => {});
