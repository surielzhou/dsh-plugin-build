import { createHash, randomUUID } from 'node:crypto';
import { ChromeBridgeError } from './errors.js';

// One unspent view per claim. A replacement claim always has a new entry.
const views = new WeakMap();
const group = 'dsh-chrome-visual';
const fingerprint = data => createHash('sha256').update(data).digest('hex');
function stale() {
  throw new ChromeBridgeError('STALE_STATE', 'The screenshot is stale. Inspect a new interactive viewport screenshot.');
}
function checkAbort(signal) {
  if (signal?.aborted) throw new ChromeBridgeError('CANCELLED', 'Visual input was cancelled.');
}

export function validateVisual(args) {
  const { action, viewId, x, y, toX, toY } = args;
  const keys = action === 'drag' ? ['x', 'y', 'toX', 'toY'] : ['x', 'y'];
  if (!['point', 'drag'].includes(action) || typeof viewId !== 'string' || !/^[0-9a-f-]{36}$/.test(viewId)
      || keys.some(k => !Number.isSafeInteger(args[k]) || args[k] < 0)
      || Object.keys(args).some(k => !keys.includes(k) && !['action', 'tabId', 'viewId', 'observe'].includes(k))
      || action === 'drag' && x === toX && y === toY) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Use a fresh viewId and integer CSS viewport coordinates. Drag requires a distinct endpoint.');
  }
}

// Run in an isolated main-frame world. Page scripts cannot supply our hit
// test or access the saved nodes. No page content is sent back to the Host.
function pinSurfaces() {
  if (window !== window.top || visualViewport.scale !== 1) return false;
  const geometry = () => [innerWidth, innerHeight, devicePixelRatio, scrollX, scrollY, visualViewport.scale].join(',');
  const initial = geometry();
  // A PNG cannot distinguish two identical canvases. Keep the original
  // visible layers in this document so a swap or a reveal cannot retarget.
  const nodes = new WeakMap(), layers = [];
  for (const node of document.querySelectorAll('*')) {
    const rect = node.getBoundingClientRect();
    if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= innerWidth || rect.top >= innerHeight ||
        !rect.width || !rect.height || !node.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})
        || getComputedStyle(node).pointerEvents === 'none') continue;
    nodes.set(node, rect);
    layers.push(rect);
  }
  let surface;
  return (path, drag, directHit) => {
    if (geometry() !== initial) return 'stale';
    if (!path) return { cssWidth: innerWidth, cssHeight: innerHeight };
    for (const { x, y } of path) {
      const stack = document.elementsFromPoint(x, y);
      const hit = stack[0];
      // A closed shadow tree may report a harmless parent DIV here.
      if (directHit && (hit !== directHit || hit.getRootNode() !== document)) return false;
      if (!hit || hit.isContentEditable || hit.closest(
        'a,area,label,input,select,textarea,button,summary,dialog,[popover],[aria-modal=true],iframe,object,embed,video,audio,foreignObject,[draggable=true],' +
        '[inert],[hidden],[aria-hidden=true],[aria-disabled=true],[aria-haspopup],[aria-controls],' +
        '[role]:not([role=img],[role=graphics-document],[role=presentation],[role=none],[role=generic],[role=main],[role=region])'
      )) return false;
      const target = hit.closest('svg') ?? hit;
      const before = nodes.get(target);
      if (!before || !target.matches(drag ? 'canvas,svg' : 'canvas,svg,div,span')
          || !target.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})
          || stack.some(other => !other.contains(hit))) return false;
      const current = target.getBoundingClientRect();
      if (['x','y','width','height'].some(key => before[key] !== current[key])) return false;
      const present = new Set(stack.map(node => nodes.get(node)));
      if (present.has(undefined) || layers.some(box => x >= box.left && x < box.right &&
          y >= box.top && y < box.bottom && !present.has(box))) return false;
      surface ??= target;
      if (surface !== target) return false;
    }
    return true;
  };
}

function transport({ entry, binding, signal, settings }) {
  const tabId = entry.tabId;
  return async (method, params = {}, onSent) => {
    checkAbort(signal);
    const response = await binding.send('cdp', { tabId, method, params }, {
      signal, timeoutMs: settings.toolTimeoutMs, onSent,
    });
    checkAbort(signal);
    return response?.result;
  };
}

async function checkSurface(call, {objectId, frame, executionContextId}, path, drag) {
  const args = [{ value: path ?? null }, { value: !!drag }];
  if (path && !drag) {
    const hit = await call('DOM.getNodeForLocation', {...path[0], includeUserAgentShadowDOM:true});
    if (!hit?.backendNodeId || hit.frameId !== frame.id) {
      throw new ChromeBridgeError('OBSCURED', 'Only a main-frame surface may be targeted.');
    }
    const resolved = await call('DOM.resolveNode', {
      backendNodeId: hit.backendNodeId, executionContextId, objectGroup:group,
    });
    if (!resolved?.object?.objectId) stale();
    args.push({objectId: resolved.object.objectId});
  }
  const answer = await call('Runtime.callFunctionOn', {
    objectId, functionDeclaration: 'function(...args) { return this(...args); }',
    arguments: args, returnByValue: true,
  });
  const value = answer?.result?.value;
  if (answer?.exceptionDetails || value === 'stale') stale();
  if (path && value !== true) {
    throw new ChromeBridgeError('OBSCURED', 'Use a current ref for controls. Coordinates require one unobscured non-interactive surface.');
  }
  return value;
}

export async function prepareView(options) {
  const { entry, binding, frame } = options;
  views.delete(entry);
  if (!frame?.loaderId || !frame.id) stale();
  const call = transport(options);
  // Bounded even if the previous image was never acted on. Interactive
  // captures and visual input are serialized by the same tab slot.
  await call('Runtime.releaseObjectGroup', { objectGroup: group });
  const world = await call('Page.createIsolatedWorld', { frameId: frame.id, worldName: group });
  const executionContextId = world?.executionContextId;
  if (!Number.isInteger(executionContextId)) stale();
  const remote = await call('Runtime.evaluate', {
    contextId: executionContextId, objectGroup: group, expression: '(' + pinSurfaces + ')()',
  });
  const objectId = remote?.result?.objectId;
  if (!objectId || remote.exceptionDetails) stale();
  const surface = {objectId, frame, executionContextId};
  return async (data, verify) => {
    const size = await checkSurface(call, surface);
    if (!(size?.cssWidth > 0 && size?.cssHeight > 0)) stale();
    const { tab } = await verify();
    if (tab.url !== frame.url + (frame.urlFragment ?? '')) stale();
    binding.checkVersion();
    const view = { ...size, viewId: randomUUID() };
    views.set(entry, { ...view, ...surface, version: entry.snapshotVersion, hash: fingerprint(data), expires: Date.now() + 30000 });
    return view;
  };
}

export async function runVisual(options) {
  const { entry, args, verify, binding, signal, settings } = options;
  validateVisual(args);
  const { action, x, y, toX, toY } = args;
  const view = views.get(entry);
  if (view?.viewId !== args.viewId || view.version !== entry.snapshotVersion || Date.now() >= view.expires) stale();
  views.delete(entry);
  const drag = action === 'drag';
  const path = drag ? Array.from({length:9}, (_, i) => ({
    x: Math.round(x + (toX - x) * i / 8), y: Math.round(y + (toY - y) * i / 8),
  })) : [{x,y}];
  if (path.some(p => p.x >= view.cssWidth || p.y >= view.cssHeight)) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Coordinates must be inside the captured CSS viewport.');
  }
  const call = transport(options);
  const tabId = entry.tabId;
  const method = 'Input.dispatchMouseEvent';
  const guard = async () => {
    const { tab, frame } = await verify(view.frame);
    if (tab.url !== view.frame.url + (view.frame.urlFragment ?? '') || frame.id !== view.frame.id || Date.now() >= view.expires) stale();
    binding.checkVersion();
  };
  await binding.send('debugger.attach', { tabId }, { signal, timeoutMs: settings.attachTimeoutMs });
  await guard();
  for (const hover of [false, true]) {
    if (hover) {
      await call(method, { type: 'mouseMoved', x, y });
      await guard();
    }
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    if (!shot?.data || fingerprint(shot.data) !== view.hash) stale();
    await checkSurface(call, view, path, drag);
    await guard();
  }
  let pressed = false, complete = false;
  try {
    await call(method, { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x, y }, () => {
      pressed = true;
      binding.onWriteSent();
    });
    if (drag) {
      for (const point of path.slice(1)) {
        await checkSurface(call, view, [point], true);
        await guard();
        await call(method, { type: 'mouseMoved', button: 'left', buttons: 1, ...point });
      }
    }
    await guard();
    await checkSurface(call, view, [path.at(-1)], drag);
    checkAbort(signal);
    complete = true;
  } finally {
    // Never finish a failed drag at a newly exposed control.
    if (pressed) {
      const release = binding.releaseInput('cdp', { tabId, method, params: {
        type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1,
        ...(complete ? path.at(-1) : {x:-1, y:-1}),
      } }, { timeoutMs: 500 });
      // Preserve a cancellation, denied dispatch or lost transport error.
      await (complete ? release : release.catch(() => {}));
    }
  }
  checkAbort(signal);
  return { ok: true, action, button: 'left' };
}
