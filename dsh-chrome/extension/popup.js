/* DSH Chrome Bridge popup: status, reconnect/resume, and capability switches. */

const DEFAULTS = Object.freeze({
  connectionState: 'disconnected',
  lastError: null,
  paused: false,
  capabilitySwitches: { history: false, upload: false, download: false, eval: false, cdp: false },
});

const statusEl = document.getElementById('status');
const detailEl = document.getElementById('detail');
const reconnectEl = document.getElementById('reconnect');
const resumeEl = document.getElementById('resume');
const boxes = [...document.querySelectorAll('input[data-cap]')];

let state = { ...DEFAULTS, capabilitySwitches: { ...DEFAULTS.capabilitySwitches } };

function render() {
  const s = state.connectionState;
  let label = '未连接';
  if (s === 'connected') label = '已连接（Connected）';
  else if (s === 'connecting') label = '连接中…';
  else if (s === 'disconnected') label = '未连接（Disconnected）';

  statusEl.textContent = label;
  statusEl.className = `status-${s === 'connected' ? 'connected' : s === 'connecting' ? 'connecting' : 'disconnected'}`;

  let detail = '';
  if (state.paused) detail = '浏览器控制已暂停（你在 Chrome 调试警告条点了 Cancel）。点“恢复”后可继续。';
  else if (s === 'disconnected' && state.lastError) detail = state.lastError;
  else if (s === 'disconnected') detail = '请确认 DSH 正在运行，并已启用 dsh-chrome 插件。';
  else if (s === 'connecting') detail = '正在连接本机 DSH bridge…';
  detailEl.textContent = detail;

  resumeEl.hidden = !state.paused;
  const caps = state.capabilitySwitches || DEFAULTS.capabilitySwitches;
  for (const box of boxes) box.checked = Boolean(caps[box.dataset.cap]);
}

async function refresh() {
  state = await chrome.storage.local.get(DEFAULTS);
  render();
}

async function saveCapability(name, checked) {
  const stored = await chrome.storage.local.get(DEFAULTS);
  const capabilitySwitches = { ...DEFAULTS.capabilitySwitches, ...(stored.capabilitySwitches || {}) };
  capabilitySwitches[name] = checked;
  await chrome.storage.local.set({ capabilitySwitches });
  await refresh();
}

for (const box of boxes) {
  box.addEventListener('change', () => { void saveCapability(box.dataset.cap, box.checked); });
}

reconnectEl.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'dsh-chrome-reconnect' }, () => { void refresh(); });
});

resumeEl.addEventListener('click', async () => {
  await chrome.storage.local.set({ paused: false });
  await refresh();
});

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'local') void refresh();
});

void refresh();
