/** Accessibility snapshot compression for `chrome_snapshot`. */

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

function clean(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * Depth-first walk of the CDP AX tree. Returns the text block plus the ref
 * table (the Host keeps refs against the snapshot generation for later acts).
 */
export function compressAxTree(nodes, { maxNodes = 400, maxChars = 12000, startRef = 1 } = {}) {
  const list = Array.isArray(nodes) ? nodes : [];
  const byId = new Map(list.map((node) => [node.nodeId, node]));
  const lines = [];
  const refs = new Map();
  let charCount = 0;
  let truncated = false;
  let truncatedBy = null;
  let elementCount = 0;
  let nextRef = startRef;

  const root = list.find((node) => node.role?.value === 'RootWebArea')
    ?? list.find((node) => !node.parentId)
    ?? list[0];

  const visited = new Set();
  const walk = (node, depth, parent) => {
    if (!node || visited.has(node.nodeId)) return;
    visited.add(node.nodeId);
    if (truncated) return;
    const role = clean(node.role?.value || '');
    const name = clean(node.name?.value || '');
    if (!node.ignored) {
      const value = clean(node.value?.value || '');
      // CDP returns StaticText/InlineTextBox children that repeat the name of
      // their parent (heading/button/link). Keep the parent line only.
      const duplicateChild = parent && parent.name && parent.name === name
        && (role === 'StaticText' || role === 'InlineTextBox');
      const inlineText = role === 'InlineTextBox';
      const use = role.length > 0 || name.length > 0 || value.length > 0;
      if (use && !duplicateChild && !inlineText && (INTERESTING_ROLES.has(role) || role === '' || name.length > 0)) {
        if (elementCount >= maxNodes) {
          truncated = true;
          truncatedBy = 'nodes';
          return;
        }
        const ref = `e${nextRef++}`;
        const parts = [`[${ref}]`, role || 'node', name ? `"${truncate(name, 200)}"` : ''];
        if (value) parts.push(`= "${truncate(value, 160)}"`);
        const line = `${'  '.repeat(Math.min(depth, 8))}${parts.filter(Boolean).join(' ')}`;
        if (charCount + line.length + 1 > maxChars) {
          truncated = true;
          truncatedBy = 'chars';
          return;
        }
        lines.push(line);
        charCount += line.length + 1;
        elementCount += 1;
        refs.set(ref, {
          ref,
          role,
          name: truncate(name, 200),
          nodeId: node.nodeId,
          backendDOMNodeId: node.backendDOMNodeId,
        });
      }
    }

    const children = Array.isArray(node.childIds)
      ? node.childIds.map((id) => byId.get(id)).filter(Boolean)
      : [];
    for (const child of children) walk(child, depth + 1, { name, role });
  };

  if (root) walk(root, 0);
  if (lines.length === 0) {
    // Fallback for trees that use different role spelling: list the first
    // non-ignored named nodes so the model still gets usable page text.
    for (const node of list) {
      if (node.ignored) continue;
      const role = clean(node.role?.value || '');
      const name = clean(node.name?.value || '');
      if (!name) continue;
      if (elementCount >= maxNodes) { truncated = true; truncatedBy = 'nodes'; break; }
      const ref = `e${nextRef++}`;
      const line = `[${ref}] ${role || 'node'} ${truncate(name, 200)}`;
      if (charCount + line.length + 1 > maxChars) { truncated = true; truncatedBy = 'chars'; break; }
      lines.push(line);
      charCount += line.length + 1;
      elementCount += 1;
      refs.set(ref, { ref, role, name: truncate(name, 200), nodeId: node.nodeId, backendDOMNodeId: node.backendDOMNodeId });
    }
  }

  if (truncated) {
    if (truncatedBy === 'nodes') {
      lines.push(`[snapshot truncated: node limit (${maxNodes}); use mode:"text" or chrome_screenshot. Increasing maxChars cannot bypass maxNodes.]`);
    } else {
      lines.push(`[snapshot truncated: character limit (${maxChars}); retry with a larger maxChars, mode:"text", or chrome_screenshot.]`);
    }
  }
  return { text: lines.join('\n'), refs, truncated, truncatedBy, elementCount };
}

/**
 * Turn a Runtime.evaluate text result into a bounded text snapshot.
 */
export function compressPageText(raw, { maxChars = 12000 } = {}) {
  const text = clean(raw || '');
  const truncated = text.length > maxChars;
  return {
    text: truncated
      ? `${text.slice(0, maxChars)}\n[text truncated: character limit (${maxChars}); retry with a larger maxChars or chrome_screenshot.]`
      : text,
    truncated, truncatedBy: truncated ? 'chars' : null, refs: new Map(), elementCount: 0,
  };
}

export { INTERESTING_ROLES };
