import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const json = path => JSON.parse(read(path))
const manifest = json('package.json')
const code = read('client.js').toString()

test('bundle identity, entry points and both detail pages', () => {
  assert.equal(manifest.name, '@local/dsh-abyss')
  assert.equal(manifest.version, '0.2.0')
  assert.equal(manifest.engines.dsh, '0.4.0-rc.2')
  assert.ok(read(manifest.dsh.bundle.patch).toString().includes("name: '" + manifest.name + "'"))
  for (const key of ['.', './client', './icon']) assert.ok(read(manifest.exports[key]).length)
  assert.match(code, /id: '@local\/dsh-abyss'/)
  for (const lang of ['zh', 'en']) {
    const {title, description, detail} = json('locale/' + lang + '.json').meta
    assert.ok(title && description)
    assert.match(read(detail).toString(), /!\[.+?\]\(preview\.svg\)/)
    assert.ok(read('docs/preview.svg').length)
  }
})

test('DSH asset export resolves to the approved 1536 × 1024 WebP with its exact revision', () => {
  const name = code.match(/plugins\/@local\/dsh-abyss\/assets\/(maid-\w+\.webp)/)[1]
  const bytes = read(manifest.exports['./assets/*'].replace('*', name))
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  assert.equal(bytes.readUInt16LE(26) & 0x3fff, 1536)
  assert.equal(bytes.readUInt16LE(28) & 0x3fff, 1024)
  assert.equal(name, 'maid-' + createHash('sha1').update(bytes).digest('hex').slice(0,12) + '.webp')
})

test('zero tool, network and profile writes; only host React and slot contributions', () => {
  assert.deepEqual([...code.matchAll(/require\('([^']+)'\)/g)].map(m => m[1]), ['react'])
  assert.doesNotMatch(code, /fetch\(|WebSocket|XMLHttpRequest|localStorage|sessionStorage|document\.(body|querySelector|createElement)|setTheme\(/)
  assert.equal(manifest.dependencies, undefined)
  assert.equal(manifest.scripts, undefined)
  assert.match(read('index.js').toString(), /export function apply\(\) \{\}\s*$/)
  assert.equal(code.match(/add\('(?:conversation|sidebar)\./g).length, 8)
})

// Exercise the actual helpers in isolation. No simulated DSH or React environment.
function selector(name) {
  const start = code.indexOf('function ' + name + '(')
  assert.ok(start >= 0)
  const end = code.indexOf('\n    }', start)
  return runInNewContext('(' + code.slice(start, end + 6) + ')')
}
const phaseFor = selector('phaseFor')
const latestReason = selector('latestReason')

test('pending interaction wins over running, sending and any old result', () => {
  for (const [kind, expected] of [['approval','approval'], ['question','question'], ['plan-review','review']]) {
    assert.equal(phaseFor(kind, true, 'sending', 'completed'), expected)
  }
  for (const phase of ['submitting','adjudicating','sending']) {
    assert.equal(phaseFor(null, false, phase, 'completed'), 'running')
  }
  assert.equal(phaseFor(null, true, 'plain', 'completed'), 'running')
})

test('only the last recorded completed turn is success, including after session switch', () => {
  const timeline = { turnOrder: [], turns: new Map() }
  const state = () => phaseFor(undefined, false, 'plain', latestReason({timeline}))
  assert.equal(state(), 'idle')
  for (const [reason, expected] of [['completed','done'], ['aborted','stopped'], ['interrupted','stopped'], ['error','error'], ['unknown','idle']]) {
    timeline.turnOrder.push(reason)
    assert.equal(state(), 'idle')
    timeline.turns.set(reason, { end: { data: { reason: { kind: reason } } } })
    assert.equal(state(), expected)
  }
})

test('a rejected send cannot reuse a previous success or hide an active interaction', () => {
  assert.equal(phaseFor(null, false, 'plain', 'completed', true), 'error')
  assert.equal(phaseFor('approval', false, 'plain', 'completed', true), 'approval')
  assert.equal(phaseFor(null, true, 'plain', 'completed', true), 'running')
})

test('the persistent new-session button owns its styles on non-conversation panels', () => {
  const action = code.slice(code.indexOf('function NewSession('), code.indexOf('const pair ='))
  assert.match(action, /el\('style', null, actionStyles\)/)
  assert.match(action, /children\)/)
  assert.match(code, /prefers-reduced-motion: reduce/)
})

test('shortcuts insert only at the end of the selection in an editable, current draft', () => {
  const insert = selector('insertPrompt')
  const selected = Object.freeze({ start: 1, end: 8, draftRev: 4 })
  const edits = []
  const actions = {
    captureInsertion: () => selected,
    insertText(text, span) { edits.push({ text, ...span }); return edits.length === 1 },
  }
  assert.equal(insert(null, 'check'), 'workspace')
  assert.equal(insert({ phase:'sending', actions }, 'check'), 'locked')
  assert.equal(edits.length, 0)
  assert.equal(insert({ actions, phase:'plain', hasDraft:true }, 'check'), 'inserted')
  assert.deepEqual(edits[0], {text:'\ncheck', start:8, end:8, draftRev:4})
  assert.equal(insert({ actions, phase:'plain', hasDraft:false }, 'check'), 'locked')
  assert.equal(edits[1].text, 'check')
  assert.doesNotMatch(code, /\.(submit|send|setDraft|sendMessage|replaceDraft)\(/)
})

test('five shortcuts have paired localized drafts and symmetric magnetic falloff', () => {
  const tasks = runInNewContext(code.match(/const tasks=(\[.*\])/)[1])
  const messages = runInNewContext('(' + code.split('const messages = ')[1].split('\n    return {')[0] + ')')
  assert.equal(new Set(tasks).size, 5)
  for (const locale of ['zh','en']) for (const task of tasks) {
    assert.ok(messages[locale][task])
    assert.ok(messages[locale][task + 'Prompt'])
  }
  const scale = selector('taskScale')
  assert.equal(scale(0), 1)
  assert.equal(scale(-1), scale(1))
  assert.ok(scale(1) < 1 && scale(1) > scale(2) && scale(3) < .001)
})

test('continuous typing extends a single writing pose and interrupts a splash', () => {
  const begin = selector('beginNotes')
  const tide = {time:4, pen:-30, splash:3}
  begin(tide)
  assert.equal(tide.splash, -30)
  tide.time = 5
  begin(tide)
  assert.equal(tide.notes, 4)
  assert.equal(tide.pen, 5)
  tide.time = 7
  begin(tide)
  assert.equal(tide.notes, 7)
})

test('motion layers are bounded, disposable and do not intercept native interactions', () => {
  assert.match(code, /\.abyss-sea,\.abyss-flight,\.abyss-hotspots\s*\{[^}]+pointer-events:none/)
  assert.match(code, /clearPose, 'abyss: release transition'/)
  assert.match(code, /observer\.disconnect\(\)/)
  assert.match(code, /media\.removeEventListener\('change',refresh\)/)
  assert.match(code, /Math.sqrt\(6000000\//)
  assert.match(code, /tide.rings.length >= 4/)
})

test('both whale controls share a visible localized reply without motion', () => {
  const button = code.slice(code.indexOf('function WhaleButton('), code.indexOf('function Scene('))
  assert.equal(code.match(/el\(WhaleButton,/g).length, 2)
  const handler = button.match(/function greet\(event\)\{[\s\S]*?\n      \}/)[0]
  for (const detail of [0, 1]) {
    let reply = false
    const greet = runInNewContext('(' + handler + ')', { reduced: () => true, setReply(value) { reply = value } })
    greet({detail})
    assert.equal(reply, true)
  }
  const state = {time:2, greet:-30}
  runInNewContext('(' + handler + ')', { reduced: () => false, state })({ detail:1 })
  assert.equal(state.greet, 2)
  let point
  const tide = {pose:{wx:5, wy:9}}
  runInNewContext('(' + handler + ')', {
    reduced: () => false, tide, state:undefined, splash(_,x,y){ point = [x,y] }
  })({ detail:0 })
  assert.deepEqual(point, [5,9])
  assert.match(button, /role:'status'.*reply\?t\('hello'\)/)
  assert.match(button, /return \(\)=>clearTimeout\(id\)/)
  assert.equal(code.match(/hello: '[^']+'/g).length, 2)
})
