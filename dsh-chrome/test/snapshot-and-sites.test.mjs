import assert from 'node:assert/strict';
import { validateSnapshot } from '../lib/observation.js';
import { compressAxTree, compressPageText, prepareAx, prepareText, renderPage } from '../lib/snapshot.js';
import { siteOriginOf, parseCommandOrigin, postActionOriginDecision } from '../lib/sites.js';

const nodes = [
  { nodeId: '1', ignored: false, role: { value: 'RootWebArea' }, name: { value: 'Example' }, childIds: ['2', '3'] },
  { nodeId: '2', ignored: false, role: { value: 'heading' }, name: { value: 'Welcome' }, childIds: ['4'] },
  { nodeId: '3', ignored: false, role: { value: 'button' }, name: { value: 'Sign in' }, backendDOMNodeId: 42, childIds: [] },
  { nodeId: '4', ignored: false, role: { value: 'StaticText' }, name: { value: 'Hello there' }, childIds: [] },
];

// Only a typed checkbox property can corroborate a final readback.
for (const [value, expected] of [[true,true], ['true',true], [false,false], ['false',false], ['mixed',undefined], [null,undefined]]) {
  const page = compressAxTree([{ nodeId: 'x', backendDOMNodeId: 1, role: { value: 'checkbox' },
    name: {value: 'untrusted [checked]'}, properties: [{name:'checked', value:{value}}] }]);
  assert.equal(page.refs.get('e1').checked, expected);
}
// Chrome exposes both native and editable dropdowns as combobox. Preserve
// their AX distinctions without inferring a native tag or an ARIA linkage.
const choices = compressAxTree([
  {nodeId:'root',role:{value:'RootWebArea'},childIds:['a','b','c']},
  {nodeId:'a', role:{value:'combobox'}, properties:[
    {name:'editable',value:{value:'plaintext'}},{name:'hasPopup',value:{value:'listbox'}}]},
  {nodeId:'b', role:{value:'combobox'}, properties:[{name:'hasPopup',value:{value:'menu'}}]},
  {nodeId:'c', role:{value:'combobox'}, properties:[{name:'hasPopup',value:{value:'untrusted'}}]},
]);
assert.match(choices.text, /\[editable\] \[popup=listbox\]/);
assert.match(choices.text, /\[popup=menu\]/);
assert.doesNotMatch(choices.text, /untrusted/);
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

// #78. CDP can encode states as booleans, tristate strings or omit them.
function field(id, role, name, states = {}, links = []) {
  return {
    nodeId: String(id), backendDOMNodeId: id, role: { value: role }, name: { value: name },
    properties: Object.entries(states).map(([name, value]) => ({ name, value: { value } })),
    childIds: links.map(String),
  };
}
const controls = [
  field(1, 'main', 'Settings', {}, [2, 3, 4, 5, 6, 7, 8, 9, 10]),
  field(2, 'checkbox', 'A', { checked: false }),
  field(3, 'checkbox', 'B', { checked: 'true' }),
  field(4, 'checkbox', 'C', { checked: 'mixed' }),
  field(5, 'radio', 'D', { disabled: true }),
  field(6, 'combobox', 'Mode', { expanded: true, disabled: false }),
  field(7, 'option', 'One', { selected: false }),
  field(8, 'option', 'Two', { selected: true }),
  field(9, 'switch', 'Flag', { checked: 'false' }),
  { ...field(10, 'textbox', 'PIN', { protected: true, valuetext: 'private' }), value: { value: 'private' } },
];
const panel = compressAxTree(controls, { interactiveOnly: true });
assert.equal(panel.refs.get('e2').groupId, 1);
assert.equal(panel.refs.get('e1').groupId, undefined);
const groups = compressAxTree([
  field(1, 'main', 'Settings', {}, [2, 5]),
  field(2, 'region', 'Order', {}, [3]),
  field(3, 'group', 'Channels', {}, [4]),
  field(4, 'checkbox', 'A'), field(5, 'button', 'Next'),
]);
assert.equal(groups.refs.get('e4').groupId, 3);
assert.equal(groups.refs.get('e5').groupId, 1);
const flat = renderPage(prepareAx([controls[2], controls[1]], { groupId: 1, partial: true }));
assert.deepEqual([...flat.refs.values()].map(row => row.groupId), [1, 1]);
for (const line of [
  'checkbox "A" [checked=false]', 'checkbox "B" [checked]', 'checkbox "C" [checked=mixed]',
  'radio "D" [checked=?] [disabled]', 'combobox "Mode" [expanded] [disabled=false]',
  'option "One" [selected=false]', 'option "Two" [selected]', 'switch "Flag" [checked=false]',
]) assert.ok(panel.text.includes(line), line);
assert.doesNotMatch(JSON.stringify(panel), /private/);

// A conditional hint may only use a fresh, visible, enabled trigger, with batch access.
{
  const button = field(12, 'button', 'Open', {expanded:false});
  const hint = (nodes, batch=true, maxChars=12000) => renderPage(prepareAx(nodes, {batch,partial:true}), {maxChars}).text;
  assert.match(hint([button]), /"ref":"e1".*"openedBy":1/);
  assert.doesNotMatch(hint([button],false), /openedBy/);
  assert.doesNotMatch(hint([button],true,100), /openedBy/);
  assert.doesNotMatch(hint([field(12,'button','Open',{expanded:false,disabled:true})]), /openedBy/);
  assert.doesNotMatch(hint([button,field(13,'button','Other',{expanded:false})]), /openedBy/);
}

// #79. The shell itself is selectable, but its 450 links must not bury the form.
{
  const buttons = Array.from({length:40},(_,i)=>field(i+2,'button','Edit'));
  const page = [field(1,'main','Orders',{},[...buttons.map(b=>b.nodeId),42]),...buttons,
    field(42,'status','',{},[43]),field(43,'generic','',{},[44]),field(44,'StaticText','Saved 123')];
  const compact = compressAxTree(page,{maxNodes:10,maxChars:500});
  assert.match(compact.text,/Saved 123/);
  assert.ok(compact.truncated);
  const table = [field(1,'table','',{},[2,5]),...['North','South'].flatMap((name,i)=>{
    const n = 2+i*3;
    return [field(n,'row','',{},[n+1,n+2]),field(n+1,'rowheader',name),field(n+2,'button','Edit')];
  })];
  const rows = compressAxTree(table,{interactiveOnly:true});
  assert.match(rows.text,/Edit" \[row "North"\]/);
  assert.match(rows.text,/Edit" \[row "South"\]/);
  assert.doesNotMatch(compressAxTree(table,{within:2}).text,/South|\[row /);
  const form = [field(1,'form','Name',{},[2,3]),field(2,'textbox','First',{editable:'plaintext'}),
    field(3,'textbox','Last',{editable:'plaintext'})];
  assert.deepEqual(compressAxTree(form).hints,['fill']);
  form[2].properties.push({name:'readonly',value:{value:true}});
  assert.deepEqual(compressAxTree(form).hints,[]);
}

const links = Array.from({ length: 450 }, (_, i) => field(100 + i, 'link', 'Navigation ' + i));
const tree = [
  field(20, 'RootWebArea', 'Portal', {}, [21, 1]), field(21, 'navigation', 'Workspace', {}, links.map(n => n.nodeId)),
  ...links, ...controls,
];
const full = compressAxTree(tree);
const focused = compressAxTree(tree, { interactiveOnly: true });
assert.equal(full.truncated, true);
assert.match(focused.text, /checkbox "A"/);
assert.ok(focused.text.length < full.text.length / 2);
assert.doesNotMatch(focused.text, /Navigation 0/);
assert.ok([...focused.refs.values()].some(row => row.backendDOMNodeId === 21));
const within = prepareAx(tree, { within: 21, interactiveOnly: true });
assert.ok(within.rows.some(row => row.name === 'Navigation 0'));
assert.ok(!within.rows.some(row => row.name === 'Settings'));
assert.throws(() => prepareAx(tree, { within: 765 }), { code: 'STALE_REF' });
assert.throws(() => prepareAx([...tree, tree[1]], { within: 21 }), { code: 'STALE_REF' });

// A continuation uses the frozen projection. No unshown row gets an active ref.
for (const [maxNodes, maxChars, limit] of [[2, 1000, 'nodes'], [400, 78, 'chars']]) {
  const view = prepareAx(controls);
  const first = renderPage(view, { maxNodes, maxChars, cursor: 'token' });
  assert.equal(first.truncatedBy, limit);
  assert.match(first.text, /chrome_snapshot\(\{"cursor":"token"\}\)/);
  assert.equal(first.nextOffset, first.refs.size);
  assert.equal(first.previous.rows.length, first.refs.size);
  const rest = renderPage(view, { offset: first.nextOffset, startRef: 52 });
  assert.equal(rest.nextOffset, null);
  assert.equal(rest.cursor, null);
  assert.match(rest.text, /frozen snapshot/);
  assert.ok(rest.refs.has('e52'));
  const ids = [...first.refs.values(), ...rest.refs.values()].map(r => r.backendDOMNodeId);
  assert.deepEqual(ids, controls.map(n => n.backendDOMNodeId));
}
const textView = prepareText('abcd😀ef');
// #88: no continuation beyond the cached prefix. A suggested fresh
// request must use a mode that accepts the advertised scope.
const oversized = prepareText('a'.repeat(262145));
const tail = renderPage(oversized, { offset: 262140, maxChars: 500, cursor: 'last' });
assert.equal(tail.cursor, null);
assert.match(tail.text, /text truncated: cache limit.*no further text/i);
const retry = JSON.parse(tail.text.match(/chrome_snapshot\((\{.*?\})\)/)[1]);
assert.equal(retry.mode, 'ax');
assert.doesNotThrow(() => validateSnapshot(retry));

const firstPart = renderPage(textView, { maxChars: 5, cursor: 'text-token' });
assert.equal(firstPart.nextOffset, 4);
assert.match(firstPart.text, /^abcd\n.*text-token/);
const restPart = renderPage(textView, { offset: firstPart.nextOffset });
assert.match(restPart.text, /😀ef$/);
assert.equal(restPart.refs.size, 0);
assert.equal(restPart.nextOffset, null);

// #77. Match by backend ID even if names collide. Return changed state, new
// refs for unchanged neighbors and confirmed removals only for a complete tree.
const toggled = structuredClone(controls);
toggled[1].properties[0].value.value = true;
toggled[2].name.value = 'A';
toggled.pop();
const diffArgs = { previous: panel.previous, diff: true, anchor: 2 };
const delta = renderPage(prepareAx(toggled, diffArgs), { startRef: 80 });
assert.equal(delta.diff, true);
assert.match(delta.text, /\[e80\] checkbox "A" \[checked\]/);
assert.equal(delta.refs.get('e81').backendDOMNodeId, 3);
assert.match(delta.text, /removed textbox "PIN"/);
assert.ok(![...delta.refs.values()].some(row => row.backendDOMNodeId === 10));
assert.ok(delta.elementCount < panel.elementCount);
const partial = prepareAx([toggled[1], toggled[0], toggled[2]], { ...diffArgs, partial: true });
assert.ok(partial.hasAnchor && partial.hasNeighbor);
assert.doesNotMatch(renderPage(partial).text, /removed/);
// Chrome 159 can return only the target and focused RootWebArea. This must
// trigger a wider read because the root is not a neighboring control.
const lonely = prepareAx([
  toggled[1], field(23, 'RootWebArea', 'Wizard', { focused: true, focusable: true }, [2]),
], { ...diffArgs, previous: compressAxTree(controls).previous, partial: true });
assert.equal(lonely.hasAnchor, true);
assert.equal(lonely.hasNeighbor, false);
assert.equal(prepareAx(controls, { ...diffArgs, within: 2 }).diff, false);
assert.equal(prepareAx(controls, { ...diffArgs, interactiveOnly: false }).diff, false);
assert.equal(prepareAx(controls, { diff: true }).diff, false);
const duplicate = [...controls, { ...controls[1], nodeId: '11' }];
assert.equal(prepareAx(duplicate, { ...diffArgs, partial: true }).diff, false);
const tooLong = prepareText('X'.repeat(1200000));
assert.equal(tooLong.overflow, true);
assert.ok(tooLong.bytes <= 1024 * 1024);
const huge = Array.from({ length: 6000 }, (_, i) => field(i + 2, 'button', 'Open'));
const limitedView = prepareAx([field(1, 'main', 'List', {}, huge.map(n => n.nodeId)), ...huge]);
assert.ok(limitedView.overflow && limitedView.rows.length <= 4096 && limitedView.bytes <= 1024 * 1024);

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

// A late dialog survives even the frozen cache cap. Its controls remain
// visible in a diff against a previously truncated view.
{
  const old = Array.from({length:4200},(_,i) => field(100+i,'textbox','Old '+i));
  const root = ids => field(1,'RootWebArea','Wizard',{},[2,...ids]);
  const before = [root([]),field(2,'form','Archive',{},old.map(n=>n.nodeId)),...old];
  const previous = compressAxTree(before,{maxChars:500}).previous;
  assert.equal(previous.complete,false);
  for (const role of ['region','section','generic']) {
    const ordinary = [{...root([3,8]), description:{value:'Project docs'}},...before.slice(1),
      field(3,role,'',{},[4,5,6]),field(4,'heading','Validation finished'),field(5,'textbox','Query'),
      field(6,'button','Save result'),field(8,'paragraph','',{},[9]),field(9,'StaticText','Repository summary')];
    const page = compressAxTree(ordinary,{maxChars:500});
    assert.match(page.text,/^\[e1\] RootWebArea "Wizard — Project docs"/);
    assert.match(page.text,/Repository summary/);
    assert.match(page.text,/Validation finished[\s\S]*Query[\s\S]*Save result/);
    const controls = compressAxTree(ordinary,{interactiveOnly:true,maxChars:500});
    assert.doesNotMatch(controls.text,/Project docs|Repository summary/);
    assert.match(controls.text,/Save result/);
  }
  const opened = [root([3]),...before.slice(1),field(3,'dialog','Validation',{},[4,5]),
    field(4,'textbox','Query'),field(5,'button','Apply')];
  for (const options of [{},{interactiveOnly:true},{diff:true,previous}]) {
    const result = compressAxTree(opened,{maxChars:500,...options});
    assert.match(result.text,/dialog "Validation"[\s\S]*textbox "Query"[\s\S]*button "Apply"/);
    assert.equal(result.refs.get('e1').backendDOMNodeId,3);
  }
  const pane = compressAxTree(opened,{within:3});
  assert.equal(pane.truncated,false);
  assert.doesNotMatch(pane.text,/Old /);
  const step = [root([3]),...before.slice(1),field(3,'form','Step two',{},[4,5]),
    field(4,'textbox','Query',{focused:true}),field(5,'button','Apply')];
  assert.match(compressAxTree(step,{maxChars:500}).text,/Step two[\s\S]*Query[\s\S]*Apply/);
}

// Keep a focused search and its controls even when the rest of the shell
// is collapsed. A narrow snapshot must still respect the requested subtree.
{
  const nav = [tree[0],field(21,'navigation','Workspace',{},[22,23,...links.map(n=>n.nodeId)]),
    field(22,'searchbox','Filter',{focused:true}),field(23,'button','Run'),...links,...controls];
  const active = compressAxTree(nav,{interactiveOnly:true,maxChars:500});
  assert.match(active.text,/Workspace[\s\S]*Filter" \[focused\][\s\S]*button "Run"/);
  assert.doesNotMatch(active.text,/Navigation 0/);
  assert.doesNotMatch(compressAxTree(nav,{within:1,interactiveOnly:true}).text,/Filter|Run/);
}

// A persistent menu/listbox cannot outrank the active form. A newly opened
// modal still takes priority even before the page moves focus into it.
for (const role of ['menu','listbox']) {
  const options = links.map((_,i)=>field(100+i,role==='menu'?'menuitem':'option','Choice '+i));
  const tree = [field(1,'RootWebArea','Page',{},[2,3]),field(2,role,'Choices',{},options.map(n=>n.nodeId)),
    ...options,field(3,'form','Active',{},[4,5]),field(4,'textbox','Query',{focused:true}),field(5,'button','Go')];
  for (const interactiveOnly of [false,true]) {
    const page = compressAxTree(tree,{maxChars:500,interactiveOnly});
    assert.match(page.text,/Active[\s\S]*Query[\s\S]*Go[\s\S]*Choices/);
  }
  tree[0].childIds.push('7');
  tree.push(field(7,'dialog','Confirm',{modal:true},[8]),field(8,'button','Accept'));
  assert.match(compressAxTree(tree,{maxChars:500}).text,/Confirm[\s\S]*Accept[\s\S]*Active/);
}

// The action target and the new focus can be far apart. An incomplete
// baseline does not tell us which of the new neighbors have changed.
{
  const make = moved => [
    field(1,'RootWebArea','Page',{},[2,3]),field(2,'form','Old',{},[4,...links.map(n=>n.nodeId)]),
    field(4,'button','Advance',{focused:!moved}),...links,
    field(3,'form','Next step',{},[6,7,8,9,10]),field(6,'textbox','Name',{focused:moved}),
    ...['Search','Pick','More','Last'].map((name,i)=>field(i+7,'button',name)),
  ];
  const options = {interactiveOnly:true,maxChars:500};
  const {previous} = compressAxTree(make(false),options);
  assert.equal(previous.complete,false);
  const page = compressAxTree(make(true),{...options,diff:true,previous,anchor:4});
  assert.equal(page.diff,true);
  assert.match(page.text,/Next step[\s\S]*Name" \[focused\][\s\S]*Search[\s\S]*Pick/);
  assert.ok([...page.refs.values()].some(r=>r.backendDOMNodeId===4));
}

console.log('SNAPSHOT_AND_SITES_OK');
