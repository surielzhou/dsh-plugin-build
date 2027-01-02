/** Accessibility snapshot compression for `chrome_snapshot`. */

import { hash } from 'node:crypto';
import { ChromeBridgeError } from './errors.js';

const INTERESTING_ROLES = new Set([
  'RootWebArea', 'WebArea', 'document', 'article', 'main', 'region', 'navigation',
  'heading', 'banner', 'complementary', 'contentinfo', 'form', 'search', 'list',
  'listitem', 'table', 'row', 'cell', 'columnheader', 'rowheader', 'dialog',
  'alertdialog', 'alert', 'status', 'toolbar', 'tablist', 'tab', 'tabpanel',
  'tree', 'treeitem', 'menu', 'menubar', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'button', 'link', 'textbox', 'searchbox', 'combobox',
  'listbox', 'option', 'checkbox', 'radio', 'switch', 'slider', 'spinbutton',
  'progressbar', 'image', 'img', 'figure', 'caption', 'paragraph', 'statictext',
  'StaticText', 'text', 'label', 'note',
]);

const INTERACTIVE = new Set([
  'button', 'checkbox', 'combobox', 'link', 'listbox', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'option', 'radio', 'searchbox', 'slider', 'spinbutton', 'switch',
  'tab', 'textbox', 'treeitem', 'Date', 'DateTime', 'Time', 'ColorWell', 'DisclosureTriangle',
]);
const CONTEXT = new Set(['main', 'form', 'dialog', 'alertdialog', 'label', 'LabelText', 'heading', 'alert', 'status']);
const SHELL = new Set(['navigation', 'banner', 'complementary', 'contentinfo']);
const POPUPS = new Set(['dialog', 'alertdialog', 'listbox', 'menu']);
const DOCUMENTS = new Set(['RootWebArea', 'WebArea', 'document']);
const GROUP_ROLES = new Set(['group', 'form', 'region', 'dialog', 'alertdialog', 'tabpanel', 'listbox', 'radiogroup', 'main', 'toolbar']);
const PRIORITY = { dialog: 0, popup: 1, content: 2, regular: 3, link: 4, shell: 5 };
const STATE_KEYS = ['checked', 'selected', 'expanded', 'disabled', 'pressed', 'required', 'invalid', 'focused'];
const EXPECTED = new Map([
  ['checkbox', 'checked'], ['radio', 'checked'], ['switch', 'checked'], ['menuitemcheckbox', 'checked'],
  ['menuitemradio', 'checked'], ['option', 'selected'], ['tab', 'selected'], ['combobox', 'expanded'],
]);
const MAX_ROWS = 4096;
const MAX_BYTES = 1 << 20;

function clean(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

// Avoid both splitting surrogate pairs and retaining a huge source string
// through a substring stored in a continuation.
function prefix(text, length) {
  if (text.length <= length) return text;
  if (/[\uD800-\uDBFF]/.test(text[length - 1])) length--;
  return Buffer.from(text.slice(0, length)).toString();
}

function truncate(text, max) {
  return text.length > max ? prefix(text, max) + '…' : text;
}

function markers(role, attributes) {
  const states = [];
  for (const key of STATE_KEYS) {
    const value = attributes.get(key);
    if (value === true || value === 'true') states.push(`[${key}]`);
    else if (value === false || value === 'false') {
      if (!['invalid', 'focused', 'required'].includes(key)) states.push(`[${key}=false]`);
    } else if (['mixed', 'grammar', 'spelling'].includes(value)) states.push(`[${key}=${value}]`);
    else if (EXPECTED.get(role) === key) states.push(`[${key}=?]`);
  }
  if (role === 'combobox') {
    if (['plaintext', 'richtext', true].includes(attributes.get('editable'))) states.push('[editable]');
    const popup = attributes.get('hasPopup');
    if (popup === 'listbox' || popup === 'menu') states.push('[popup=' + popup + ']');
  }
  return states.join(' ');
}

// Walk iteratively so deeply nested or cyclic documents cannot overflow the
// call stack. A partial read can include disconnected neighbors.
function orderedNodes(nodes, { within, partial, prioritize, groupId, large, anchor }) {
  const byId = new Map(nodes.map(n => [n.nodeId, n]));
  const target = within == null ? [] : nodes.filter(n => n.backendDOMNodeId === within);
  if (within != null && (target.length !== 1 || target[0].ignored)) {
    throw new ChromeBridgeError('STALE_REF', 'The snapshot scope no longer resolves. Take a new snapshot.');
  }
  const root = target[0] ?? nodes.find(n => n.role?.value === 'RootWebArea')
    ?? nodes.find(n => !n.parentId) ?? nodes[0];
  const seen = new Set();
  const ordered = [];
  function visit(start) {
    // A scoped query can return a flat array without its root or childIds.
    // Carry the requested group only in that partial projection.
    const stack = [{ node: start, depth: 0, rank: PRIORITY.regular, groupId: partial ? groupId : undefined }];
    while (stack.length) {
      const item = stack.pop();
      const { node, depth } = item;
      if (!node || seen.has(node.nodeId)) continue;
      seen.add(node.nodeId);
      const role = node.role?.value;
      if (!node.ignored) {
        if (role === 'dialog' || role === 'alertdialog' || node.properties?.some(p => p.name === 'modal' && p.value?.value === true)) {
          item.rank = PRIORITY.dialog;
        } else if (POPUPS.has(role)) item.rank = Math.min(item.rank, PRIORITY.popup);
        else if (role === 'form' || role === 'main') item.rank = Math.min(item.rank, PRIORITY.content);
        else if (SHELL.has(role) && item.rank > PRIORITY.popup) item.rank = PRIORITY.shell;
        else if (role === 'link' && item.rank === PRIORITY.regular) item.rank = PRIORITY.link;
        if (partial && !item.parent) item.parent = byId.get(node.parentId);
        item.feedback = ['StaticText','statictext'].includes(role) &&
          (item.inFeedback || ['status','alert'].includes(item.parent?.role?.value));
        if (role === 'row') item.tableRow = {};
        if (role === 'rowheader' && item.tableRow && node.name?.value &&
          !node.properties?.some(p => ['protected','editable','password'].includes(p.name))) {
          const header = truncate(clean(node.name.value), 48);
          item.tableRow.header = item.tableRow.header === undefined ? header : null;
        }
        ordered.push(item);
      }
      // An unnamed section may surface as a generic AX container. Only
      // promote a section with both a heading and actionable descendants.
      if (large && item.panel && !node.ignored) {
        if (role === 'heading') item.panel.heading = true;
        if (INTERACTIVE.has(role) && role !== 'link') item.panel.controls++;
      }
      const ids = node.childIds ?? [];
      const section = large && (role === 'section' || role === 'region' ||
        (role === 'generic' && ids.some(id => byId.get(id)?.role?.value === 'heading')));
      const panel = section ? { controls: 0 } : item.panel;
      const group = !node.ignored && GROUP_ROLES.has(role) && node.backendDOMNodeId != null;
      const ancestor = group ? node.backendDOMNodeId : item.groupId;
      const groupRole = group ? role : item.groupRole;
      // Display context need not be an addressable AX group. Keep the
      // original groupId for scoped queries and checkbox recommendations.
      const context = !node.ignored && (GROUP_ROLES.has(role) || SHELL.has(role) || POPUPS.has(role)) ? item : item.context;
      for (let i = ids.length - 1; i >= 0; i--) {
        stack.push({ node: byId.get(ids[i]), depth: depth + 1, parent: node, rank: item.rank, groupId: ancestor, groupRole, context, panel,
          inFeedback: item.inFeedback || (!node.ignored && ['status','alert'].includes(role)),
          tableRow: role === 'table' ? undefined : item.tableRow });
      }
    }
  }
  visit(root);
  if (within == null && (partial || !ordered.length)) for (const node of nodes) visit(node);
  // Keep row headers inside the observed scope. Never use arbitrary cell
  // values or row hints as locators or as proof of uniqueness.
  const labels = new Map();
  for (const item of ordered) {
    const role = item.node.role?.value;
    if (item.tableRow?.header && INTERACTIVE.has(role)) {
      const key = role + ':' + clean(item.node.name?.value);
      const other = labels.get(key);
      if (other) {
        item.rowHint = item.tableRow.header;
        other.rowHint = other.tableRow.header;
      } else labels.set(key, item);
    }
  }
  // Sort before the cache budget is applied. A dialog appended after a
  // long table must still be accessible on page one. Keep the DOM order
  // for equal ranks and for small ordinary documents.
  if (prioritize || large || ordered.some(item => item.rank <= PRIORITY.popup)) {
    const focused = ordered.find(({node}) => !DOCUMENTS.has(node.role?.value) &&
      node.properties?.some(p => p.name === 'focused' && p.value?.value === true));
    const group = focused?.context;
    let summary = false;
    for (const item of ordered) {
      const role = item.node.role?.value;
      const container = item === group;
      const nearby = group != null && item.context === group;
      const control = INTERACTIVE.has(role) && role !== 'link';
      const relevant = control || item.feedback || CONTEXT.has(role) || POPUPS.has(role) ||
        item.node.properties?.some(p => p.name === 'editable');
      if (container) item.activeGroup = true;
      if (container || item === focused || (nearby && relevant)) item.active = true;
      if (anchor != null && item.node.backendDOMNodeId === anchor) item.order = -2;
      else if (item.feedback || ['alert','status'].includes(role)) item.order = -1;
      else if (item.rank === PRIORITY.dialog) item.order = container || item === focused ? 0 : relevant ? 1 : 2;
      else if (large && item.node === root && DOCUMENTS.has(role)) item.order = 3;
      else if (container || item === focused) item.order = 3;
      else if (nearby && relevant) item.order = 4;
      else if (item.rank === PRIORITY.popup) item.order = relevant ? 5 : 6;
      else if (large && item.rank < PRIORITY.shell && !summary && item.parent?.role?.value === 'paragraph' &&
        ['StaticText','statictext'].includes(role) && item.node.name?.value) {
        item.order = 6;
        summary = true;
      } else if (large && item.rank < PRIORITY.shell && relevant) {
        item.order = item.panel?.heading && item.panel.controls > 0 && item.panel.controls <= 12 ? 6 : 7;
      } else item.order = 8 + item.rank;
    }
    ordered.sort((a,b) => a.order - b.order);
  }
  return ordered;
}

function project({ node, parent, depth, groupId, groupRole, rank, activeGroup, feedback, rowHint }, interactiveOnly, collapsed, batch) {
  const role = truncate(clean(node.role?.value), 40);
  const title = clean(node.name?.value);
  const description = DOCUMENTS.has(role) && clean(node.description?.value);
  const name = description && description !== title ? [title, description].filter(Boolean).join(' — ') : title;
  if (role === 'InlineTextBox' || ((role === 'StaticText' || role === 'statictext')
    && name && name === clean(parent?.name?.value))) return;
  const props = new Map((node.properties ?? []).map(p => [p.name, p.value?.value]));
  // RootWebArea is routinely focusable and focused in CDP. It is not a
  // neighboring form field, so a partial tree with just the root must fail
  // the local-observation check and allow a wider read.
  const interactive = INTERACTIVE.has(role) || (!DOCUMENTS.has(role) && !CONTEXT.has(role)
    && !SHELL.has(role) && (props.get('focusable') === true || props.get('editable') != null));
  if (interactiveOnly && !feedback && !interactive && !CONTEXT.has(role) && !POPUPS.has(role) && !collapsed && !activeGroup) return;
  const password = role.toLowerCase() === 'password' || node.inputType === 'password'
    || props.get('type') === 'password' || props.get('inputType') === 'password'
    || props.get('protected') === true || props.get('password') === true;
  const checked = role === 'checkbox' ? props.get('checked') : undefined;
  const known = [true, false, 'true', 'false'].includes(checked);
  const value = password ? '' : clean(props.get('valuetext')) || clean(node.value?.value);
  if (!interactive && !name && !INTERESTING_ROLES.has(role) && !CONTEXT.has(role) && (role || !value)) return;
  return {
    nodeId: node.nodeId, backendDOMNodeId: node.backendDOMNodeId, depth: Math.min(depth, 8),
    ...(groupId != null && groupId !== node.backendDOMNodeId && { groupId }),
    role: role || 'node', name: truncate(name, 200), value: truncate(value, 160),
    ...(rank <= PRIORITY.popup && { popup: true }),
    ...(activeGroup && { activeGroup: true }),
    ...(feedback && { feedback: true }),
    ...(rowHint && { rowHint }),
    ...(groupRole === 'form' && role === 'textbox' && !password && node.backendDOMNodeId != null
      && props.get('editable') === 'plaintext' && !props.get('multiline')
      && !['disabled','readonly'].some(key => [true,'true'].includes(props.get(key)))
      && { fillCandidate:true }),
    ...(batch && role === 'button' && node.backendDOMNodeId != null && [false,'false'].includes(props.get('expanded'))
      && ![true,'true'].includes(props.get('disabled')) && { disclosure: true }),
    ...(known && { checked: checked === true || checked === 'true' }),
    ...(batch && known && node.backendDOMNodeId != null
      && ['form', 'region'].includes(groupRole)
      && !['disabled', 'readonly'].some(key => [true, 'true'].includes(props.get(key)))
      && { batchCandidate: true }),
    states: collapsed ? '[children omitted; use within]' : markers(role, props),
    interactive, focused: interactive && props.get('focused') === true,
  };
}

function signature(row) {
  // A baseline needs to recognize changes, not retain the original input.
  return hash('sha256', JSON.stringify([row.role, row.name, row.value, row.states, row.rowHint]));
}

// Compare only rows actually delivered in the last result. Unknown nodes
// outside a partial view never prove removal. Always refresh the next controls,
// otherwise the next field would have no usable ref after the mutation.
function difference(rows, previous, anchor, fullNodes) {
  const before = new Map(previous.rows.map(row => [row.id, row]));
  if (before.size !== previous.rows.length) return null;
  const live = new Set();
  const keep = new Set();
  let matched = false;
  let center = -1;
  let focus = -1;
  for (const [i, row] of rows.entries()) {
    const id = row.backendDOMNodeId;
    const was = before.get(id);
    if (id != null && live.has(id)) return null;
    live.add(id);
    if (was) matched = true;
    const changed = was ? was.signature !== signature(row) : previous.complete && id != null;
    const target = anchor != null && anchor === id;
    if (changed || target || row.focused || row.activeGroup || row.popup || row.feedback || ['alert', 'status'].includes(row.role)) {
      keep.add(i);
      if (row.focused) focus = i;
      if (target || center < 0 || (row.focused && rows[center].backendDOMNodeId !== anchor)) center = i;
    }
  }
  if (!matched) return null;
  if (center < 0) center = Math.max(0, rows.findIndex(row => row.interactive));
  if (rows.length) keep.add(center);
  for (const origin of focus >= 0 && focus !== center ? [center, focus] : [center]) {
    for (const step of [-1, 1]) {
      let controls = 0;
      for (let i = origin + step; rows[i] && controls < 2; i += step) {
        if (INTERACTIVE.has(rows[i].role)) { keep.add(i); controls++; }
      }
    }
  }
  if (fullNodes) for (const node of fullNodes) before.delete(node.backendDOMNodeId);
  return {
    rows: rows.filter((_, i) => keep.has(i)),
    removed: fullNodes ? Array.from(before.values(), ({ role, name }) => ({ removed: true, role, name })) : [],
  };
}

/** Prepare a bounded projection independent of the source tree and live refs. */
export function prepareAx(input, { within = null, previous, diff = false, anchor, partial = false, groupId, batch = false,
  maxNodes = 400, maxChars = 12000,
  interactiveOnly = diff && !!previous?.scope.interactiveOnly } = {}) {
  const nodes = Array.isArray(input) ? input : [];
  const scope = { within, interactiveOnly };
  const large = nodes.length > Math.min(maxNodes, Math.max(12, maxChars / 80));
  const ordered = orderedNodes(nodes, { within, partial, groupId, prioritize: interactiveOnly || diff, large, anchor });
  const collapseShell = interactiveOnly && within == null
    && ordered.some(({ node }) => ['main', 'form', 'dialog', 'alertdialog'].includes(node.role?.value));
  const projected = [];
  let bytes = 0;
  let overflow = false;
  const append = row => {
    const size = Buffer.byteLength(JSON.stringify(row)) + 64;
    if (projected.length === MAX_ROWS || bytes + size > MAX_BYTES) {
      overflow = true;
      return false;
    }
    projected.push(row);
    bytes += size;
    return true;
  };
  for (const item of ordered) {
    const collapsed = collapseShell && item.rank === PRIORITY.shell && (!item.active || SHELL.has(item.node.role?.value));
    if (collapsed && !SHELL.has(item.node.role?.value)) continue;
    const row = project(item, interactiveOnly, collapsed, batch);
    if (row && !append(row)) break;
  }
  const compatible = diff && previous?.scope.within === within && previous.scope.interactiveOnly === interactiveOnly;
  const changes = compatible ? difference(projected, previous, anchor, !partial && !overflow ? nodes : null) : null;
  if (changes) {
    projected.length = 0;
    bytes = 0;
    for (const row of changes.rows.concat(changes.removed)) if (!append(row)) break;
  }
  const rows = projected;
  return {
    mode: 'ax', rows, scope, bytes, overflow, partial, diff: !!changes, fallback: diff && !changes,
    hasAnchor: anchor != null && rows.some(row => row.backendDOMNodeId === anchor),
    hasNeighbor: rows.some(row => INTERACTIVE.has(row.role) && row.backendDOMNodeId != null && row.backendDOMNodeId !== anchor),
  };
}

export function prepareText(raw) {
  const source = clean(raw || '');
  const text = prefix(source, MAX_BYTES / 4);
  return { mode: 'text', text, bytes: Buffer.byteLength(text), overflow: text.length < source.length };
}

function axLine(row, ref, compact) {
  const { role, name, value, states } = row;
  if (row.removed) return '- removed ' + role + (name ? ' "' + name + '"' : '');
  const parts = ['[' + ref + ']', role];
  if (name) parts.push('"' + (compact ? truncate(name, 100) : name) + '"');
  if (value) parts.push('= "' + (compact ? truncate(value, 80) : value) + '"');
  if (states) parts.push(states);
  if (row.rowHint) parts.push('[row ' + JSON.stringify(row.rowHint) + ']');
  return '  '.repeat(row.depth) + parts.join(' ');
}

/** maxChars limits page content. As before, truncation instructions are extra. */
export function renderPage(view, { maxNodes = 400, maxChars = 12000, startRef = 1, offset = 0, cursor, hints = true } = {}) {
  const refs = new Map();
  const delivered = [];
  const lines = [];
  const candidates = [], disclosures = [], inputs = [];
  const textMode = view.mode === 'text';
  const count = textMode ? view.text.length : view.rows.length;
  let end = offset;
  let truncatedBy = null;
  if (textMode) {
    const part = prefix(view.text.slice(offset), maxChars);
    lines.push(part);
    end += part.length;
    if (end < count) truncatedBy = 'chars';
  } else {
    let chars = 0;
    for (; end < count; end++) {
      if (end - offset >= maxNodes) { truncatedBy = 'nodes'; break; }
      const row = view.rows[end];
      const ref = 'e' + (startRef + refs.size);
      let line = axLine(row, ref, false);
      if (end === offset && line.length + 1 > maxChars) line = axLine(row, ref, true);
      if (chars + line.length + 1 > maxChars) { truncatedBy = 'chars'; break; }
      lines.push(line);
      chars += line.length + 1;
      if (row.removed) continue;
      if (row.batchCandidate) candidates.push({ ref, row });
      if (row.disclosure) disclosures.push(ref);
      if (row.fillCandidate) inputs.push({ref,row});
      const { role, name, nodeId, backendDOMNodeId, groupId } = row;
      refs.set(ref, { ref, role, name, nodeId, backendDOMNodeId, ...(groupId != null && { groupId }),
        ...(typeof row.checked === 'boolean' && { checked: row.checked }) });
      if (backendDOMNodeId != null) delivered.push({ id: backendDOMNodeId, role, name, signature: signature(row) });
    }
  }
  const nextOffset = end > offset && end < count ? end : null;
  const nextCursor = nextOffset != null && cursor ? cursor : null;
  if (!textMode && !count && view.scope.interactiveOnly) lines.push('[No matching controls. Take an unfiltered chrome_snapshot.]');
  if (offset > 0) lines.unshift('[Continuing the frozen snapshot. Prior refs have expired.]');
  if (view.diff) lines.unshift('[AX diff with nearby controls. Omitted nodes are unknown.]');
  else if (view.partial || view.fallback) lines.unshift('[AX view without a matching baseline. Omitted nodes are unknown.]');
  if (truncatedBy) {
    const nodes = truncatedBy === 'nodes';
    const reason = nodes ? 'node limit (' + maxNodes + ')' : 'character limit (' + maxChars + ')';
    let hint = nodes ? 'use mode:"text" or chrome_screenshot. Increasing maxChars cannot bypass maxNodes.'
      : 'retry with a larger maxChars or chrome_screenshot.';
    if (nextCursor) hint = 'continue with chrome_snapshot(' + JSON.stringify({ cursor: nextCursor }) + ').';
    lines.push('[' + (textMode ? 'text' : 'snapshot') + ' truncated: ' + reason + '; ' + hint + ']');
  } else if (view.overflow) {
    truncatedBy = textMode ? 'chars' : 'nodes';
    lines.push(textMode
      ? '[text truncated: cache limit. No further text is cached. For controls try chrome_snapshot({"mode":"ax","interactiveOnly":true}).]'
      : '[snapshot truncated: cache limit. Request a narrower AX scope with within or interactiveOnly.]');
  }
  const truncated = !!truncatedBy;
  const shown = [];
  function suggest(kind, hint) {
    if (lines.join('\n').length + 1 + hint.length <= maxChars) {
      lines.push(hint);
      shown.push(kind);
    }
  }
  if (hints && !offset && !truncated && disclosures.length === 1) {
    suggest('openedBy', `[If the next button is known, batch steps [{"action":"click","ref":"${disclosures[0]}"},{"action":"click","locator":{"role":"button","name":"<exact>","openedBy":1}}]. Renumber from 1. Never guess.]`);
  }
  if (hints && !offset && !truncated && candidates.length === 2) {
    const [a, b] = candidates;
    if (a.row.groupId != null && a.row.groupId === b.row.groupId && a.row.backendDOMNodeId !== b.row.backendDOMNodeId) {
      const hint = `[Same AX group: ${a.ref}, ${b.ref}. If both native checkbox goals are known, use batch targets and observe:diff.]`;
      suggest('targets', hint);
    }
  }
  // fill works in either benchmark arm. A shared AX form is a hint only,
  // prepareFields still proves actual DOM ownership before the first write.
  if (!offset && !truncated && inputs.length>=2 && inputs.length<=10 && inputs[0].row.groupId != null &&
      inputs.every(item=>item.row.groupId===inputs[0].row.groupId) &&
      new Set(inputs.map(item=>item.row.backendDOMNodeId)).size===inputs.length) {
    suggest('fill', `[Form fields ${inputs.map(item=>item.ref).join(', ')}. Use fill for known values in ordinary text inputs.]`);
  }
  return {
    text: lines.join('\n'), refs, truncated, truncatedBy, elementCount: refs.size, cursor: nextCursor, nextOffset, hints:shown,
    diff: !!view.diff,
    previous: textMode ? null : {
      scope: view.scope, rows: delivered, complete: !offset && !truncated && !view.partial && !view.diff,
    },
  };
}

export function compressAxTree(nodes, options) {
  return renderPage(prepareAx(nodes, options), options);
}

export function compressPageText(raw, options) {
  return renderPage(prepareText(raw), options);
}

export { INTERESTING_ROLES };
