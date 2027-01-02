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
  assert.equal(manifest.name, '@local/dsh-ojingjing')
  assert.equal(manifest.version, '0.4.0')
  assert.equal(manifest.engines.dsh, '0.4.0-rc.2')
  const patch = read(manifest.dsh.bundle.patch).toString()
  assert.match(patch, /- id: dsh-ojingjing\s/)
  assert.ok(patch.includes("name: '" + manifest.name + "'"))
  for (const key of ['.', './client', './icon']) assert.ok(read(manifest.exports[key]).length)
  assert.match(code, /id: '@local\/dsh-ojingjing'/)
  assert.ok(code.includes("overrideTokens('" + manifest.name + "'"))
  for (const lang of ['zh', 'en']) {
    const {title, description, detail} = json('locale/' + lang + '.json').meta
    assert.equal(title, 'dsh-ojingjing')
    assert.ok(description)
    assert.match(read(detail).toString(), /!\[.+?\]\(preview\.svg\)/)
    assert.ok(read('docs/preview.svg').length)
  }
})

test('the unmodified double portrait ships in the source tree', () => {
  assert.ok(manifest.files.includes('assets/whale-maid.png'))
  const png = read('assets/whale-maid.png')
  assert.equal(png.readUInt32BE(16), 1536)
  assert.equal(png.readUInt32BE(20), 1024)
  assert.equal(createHash('sha256').update(png).digest('hex'),
    '650d24257a49171124b78f8938a4856bc55f786d8732e7d42693879089674ff2')
})

test('DSH asset export resolves to the approved 1536 × 1024 WebP with its exact revision', () => {
  assert.ok(manifest.files.includes('lib/assets'))
  const name = code.match(/plugins\/@local\/dsh-ojingjing\/assets\/(maid-\w+\.webp)/)[1]
  const bytes = read(manifest.exports['./assets/*'].replace('*', name))
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  assert.equal(bytes.readUInt16LE(26) & 0x3fff, 1536)
  assert.equal(bytes.readUInt16LE(28) & 0x3fff, 1024)
  assert.equal(name, 'maid-' + createHash('sha1').update(bytes).digest('hex').slice(0,12) + '.webp')
})

test('no tools, external requests or host preference writes, one skin setting', () => {
  assert.deepEqual([...code.matchAll(/require\('([^']+)'\)/g)].map(m => m[1]), ['react'])
  assert.doesNotMatch(code, /fetch\(|WebSocket|XMLHttpRequest|localStorage|sessionStorage|document\.(body|querySelector|createElement)|setTheme\(/)
  assert.equal(manifest.dependencies, undefined)
  assert.equal(manifest.scripts, undefined)
  const host=read('index.js').toString()
  assert.match(host, /export function apply\(\) \{\}\s*$/)
  assert.match(host,/appearance: z.union\(\['deep', 'dawn', 'system'\]\).default\('deep'\).volatile\(\)/)
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'))
  assert.equal(manifest.peerDependencies['@deepseek-ai/schemastery'],'3.21.0')
  assert.match(code,/configForms.get\('dsh-ojingjing'\)/)
  assert.deepEqual([...code.matchAll(/form\.set\(([^)]+)\)/g)].map(m=>m[1]),["'appearance',mode"])
  const slots = [...code.matchAll(/add\('((?:conversation|sidebar|shell|settings)\.[^']+)'/g)].map(m=>m[1])
  assert.equal(new Set(slots).size,11)
  assert.ok(slots.includes('settings.general.item'))
  assert.ok(slots.includes('conversation.chat.turnTail') && slots.includes('shell.overlay'))
})

// Exercise the actual helpers in isolation. No simulated DSH or React environment.
function selector(name, context) {
  const start = code.indexOf('function ' + name + '(')
  assert.ok(start >= 0)
  const end = code.indexOf('\n    }', start)
  return runInNewContext('(' + code.slice(start, end + 6) + ')',context)
}
const phaseFor = selector('phaseFor')
const latestReason = selector('latestReason')

test('deep is the default on any host, only system tracks OS color changes',()=>{
  const resolve=selector('skinScheme')
  for(const dark of [false,true]){
    for(const mode of [undefined,null,'unknown','deep'])assert.equal(resolve(mode,dark),'dark')
    assert.equal(resolve('dawn',dark),'light')
    assert.equal(resolve('system',dark),dark?'dark':'light')
  }
})

test('the skin layer pins both host modes, updates once and is disposed with listeners',()=>{
  let appearance, changed, systemChanged, layer, revisions=0
  const media={matches:false,addEventListener(_,fn){systemChanged=fn},removeEventListener(_,fn){
    assert.equal(fn,systemChanged);systemChanged=null
  }}
  const form={getSnapshot:()=>({value:{appearance}}),subscribe(fn){changed=fn;return ()=>{changed=null}}}
  const theme={overrideTokens(id,tokens){
    assert.equal(id,manifest.name)
    revisions++
    layer=tokens
    return ()=>{if(layer===tokens)layer=null}
  }}
  const watch=runInNewContext(code.slice(code.indexOf('const pair ='),code.indexOf('function Appearance('))+
    '\n;followAppearance',{matchMedia:q=>{assert.equal(q,'(prefers-color-scheme: dark)');return media}})
  const dispose=watch(theme,form)
  const check=(scheme,sidebar)=>{
    for(const pair of Object.values(layer))assert.equal(pair.light,pair.dark)
    assert.equal(layer['--dsw-ojingjing-scheme'].light,scheme)
    assert.equal(layer['--dsw-specific-sidebar-fill'].dark,sidebar)
  }
  check('dark','#061326')
  appearance='dawn';changed();check('light','#e1f2fd')
  media.matches=true;systemChanged();assert.equal(revisions,2)
  appearance='system';changed();changed();check('dark','#061326')
  media.matches=false;systemChanged();check('light','#e1f2fd')
  assert.equal(revisions,4)
  dispose()
  assert.deepEqual([changed,systemChanged,layer],[null,null,null])
})

test('artwork fits its own slot and clears the headline across aspect ratios',()=>{
  const calc=selector('homeGeometry')
  const wide=calc(1615,950,359)
  assert.equal(wide.height,337)
  assert.ok(wide.span>350 && wide.span<360)
  for(const width of [255,345,600,720,800,975,1120,1440,1615,2560]){
    for(const height of [420,558,906,1440,2100]){
      const ceiling=height*.38
      const g=calc(width,height,ceiling)
      assert.ok(g.ay>=0 && g.ay+g.height<=ceiling-13)
      assert.ok(g.ax+g.height*.32<width)
      assert.ok(g.lane-g.span*.6>=0)
      assert.ok(g.lane+g.span*.55<=g.ax-g.height*.28)
    }
  }
  assert.equal(calc(900,500,9).height,0)
  assert.doesNotMatch(code,/rgba\(219,246,255,\.8\)|#021a3c9e/)
})

test('zero-height input overlay measures its own composer card for the quick dock',()=>{
  const tide={}, card={getBoundingClientRect:()=>({height:116,bottom:648})}
  const marker={closest:s=>s==='[data-composer-card]'?card:null,getBoundingClientRect:()=>({height:0,bottom:532})}
  const effects=[]
  const input=selector('InputLight',{
    React:{useContext:()=>tide},Tide:{},useRef:value=>({current:value??marker}),
    useLayoutEffect:fn=>effects.push(fn),usePending:()=>false,el:()=>null,
  })
  input({useInput:()=>undefined,useSession:()=>false})
  const cleanup=effects[0]()
  assert.equal(tide.entry.card,card)
  const rect=tide.entry.card.getBoundingClientRect()
  assert.equal(selector('dockGeometry')(1310,0,1080-rect.bottom).bottom,84)
  cleanup()
  assert.equal(tide.entry,null)
})

test('dock keeps its hover area below the input and above the clipped viewport edge',()=>{
  const dock=selector('dockGeometry')
  assert.equal(dock(254,0,300),null)
  assert.equal(dock(970,0,115),null)
  for(const width of [255,345,380,960,1615]){
    for(const gap of [116,130,151,152,195,342,660]){
      for(const clipped of [0,44,73.5]){
        const d=dock(width,clipped,gap)
        assert.ok(d.bottom>=clipped+12)
        assert.ok(d.bottom-clipped+(d.compact?103:135)<=gap)
        assert.equal(d.compact,gap<152||width<380)
      }
    }
  }
  assert.equal(dock(1615,44,342).bottom,123)
})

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
  for(const locale of ['zh','en'])for(const key of ['appearance','deep','dawn','system','skinHint','unsaved','loading','readonly']){
    assert.ok(messages[locale][key])
  }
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
  assert.match(code, /\.ojingjing-sea,\.ojingjing-flight,\.ojingjing-hotspots\s*\{[^}]+pointer-events:none/)
  assert.match(code, /clearPose, 'ojingjing: release transition'/)
  assert.match(code, /observer\.disconnect\(\)/)
  assert.match(code, /media\.removeEventListener\('change',refresh\)/)
  assert.match(code, /Math.sqrt\(6000000\//)
  assert.match(code, /tide.rings.length >= 4/)
})

test('all three whale controls share a visible localized reply without motion', () => {
  const button = code.slice(code.indexOf('function WhaleButton('), code.indexOf('function Scene('))
  assert.equal(code.match(/el\(WhaleButton,/g).length, 3)
  const handler = button.match(/function greet\(event\)\{[\s\S]*?\n      \}/)[0]
  for (const detail of [0, 1]) {
    let reply = false
    const greet = runInNewContext('(' + handler + ')', { reduced: () => true, setReply(value) { reply = value } })
    greet({detail})
    assert.equal(reply, true)
  }
  const state = {greet:-30}
  runInNewContext('(' + handler + ')', { reduced: () => false, secondsNow:()=>2, state })({ detail:1 })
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

test('the only eligible report is the newest successful turn', () => {
  const show = selector('isLastSuccess')
  const timeline = { turnOrder: [], turns: new Map() }
  for(let i=1;i<=102;i++) {
    timeline.turnOrder.push(i)
    timeline.turns.set(i,{end:{data:{reason:{kind:'completed'}}}})
  }
  assert.deepEqual(timeline.turnOrder.filter(i=>show({timeline},i)),[102])
  timeline.turnOrder.push(103)
  assert.equal(show({timeline},102),false)
  for(const kind of ['aborted','error','interrupted',undefined]){
    timeline.turns.set(103,{end:{data:{reason:{kind}}}})
    assert.equal(show({timeline},103),false)
  }
})

test('a live finish cheers once, historical mounts and switches never cheer',()=>{
  const makeCrew=selector('makeCrew')
  const update=runInNewContext('('+code.match(/function updateCrew\([\s\S]*?\n    \}/)[0]+')',{makeCrew})
  const actor=makeCrew()
  update(actor,'a',101,'done',false,1)
  assert.ok(actor.cheer<0)
  update(actor,'a',102,'running',true,2)
  update(actor,'a',102,'running',false,3)
  assert.equal(actor.surface,3)
  update(actor,'a',102,'approval',false,4)
  update(actor,'a',102,'done',false,5)
  assert.equal(actor.cheer,5)
  update(actor,'a',102,'done',false,6)
  assert.equal(actor.cheer,5)
  update(actor,'a',102,'running',false,7)
  update(actor,'a',102,'done',false,8)
  assert.ok(actor.cheer<0)
  update(actor,'a',103,'running',false,9)
  update(actor,'b',103,'done',false,10)
  assert.ok(actor.cheer<0)
})

test('header fallback follows the visible dock, including cleanup and sessions side by side',()=>{
  const {publishDock,subscribeDocks,visibleDocks}=runInNewContext(code.slice(
    code.indexOf('const visibleDocks='),code.indexOf('function useDockSeat(')
  ) + '\n;({publishDock,subscribeDocks,visibleDocks})')
  let changes=0
  const stop=subscribeDocks(()=>changes++)
  publishDock(1,'a',true)
  publishDock(1,'a',true)
  publishDock(2,'b',true)
  publishDock(1,'a',false)
  assert.deepEqual([...visibleDocks.values()],['b'])
  assert.equal(changes,3)
  stop()
  publishDock(2,'b',false)
  assert.equal(changes,3)
  assert.equal(visibleDocks.size,0)
})

test('semantic button effects ignore editing, blank space and disabled controls',()=>{
  const action=selector('actionOnPath')
  for(const item of [{localName:'button'},{role:'tab'},{role:'treeitem'},{role:'menuitem'}]){
    assert.equal(action([{localName:'path'},item]),item)
    assert.equal(action([{...item,disabled:true}]),null)
    assert.equal(action([{...item,ariaDisabled:'true'}]),null)
  }
  assert.equal(action([{role:'textbox'},{localName:'div'}]),null)
  const surface=code.slice(code.indexOf('function SurfaceLight('),code.indexOf('function RowBeam('))
  assert.doesNotMatch(surface,/preventDefault|stopPropagation|\.closest\(|innerText|\.value\b|getBoundingClientRect/)
  assert.match(surface,/capture:true,passive:true/)
  assert.match(surface,/document.hidden\|\|media.matches/)
  for(const e of ['pointerover','pointerdown','blur','visibilitychange','change']){
    assert.ok(surface.includes("removeEventListener('"+e+"'"))
  }
})

function contrast(a,b){
  function luminance(hex){
    const [r,g,b]=hex.match(/\w\w/g).map(pair=>parseInt(pair,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    return r*.2126+g*.7152+b*.0722+.05
  }
  const ratio=luminance(a)/luminance(b)
  return Math.max(ratio,1/ratio)
}
const colors=runInNewContext(code.slice(code.indexOf('const pair ='),code.indexOf('const appearances ='))+'\n;palette')

test('send and hover fills meet 4.5:1 with the installed white on-color glyph',()=>{
  for(const key of ['fill','hover'])for(const mode of ['light','dark']){
    assert.ok(contrast(colors['--dsw-alias-button-info-'+key][mode],'#ffffff')>=4.5)
  }
})

test('opposite host scheme preserves terminal, code and attachment contrast (#131)',()=>{
  for(const mode of ['light','dark']){
    const token=key=>colors['--dsw-alias-'+key][mode]
    const bg=token('markdown-code-block')
    assert.equal(colors['--shiki-background'][mode],bg)
    for(const k of ['primary','secondary','tertiary']){
      assert.ok(contrast(token('label-'+k),bg)>=4.5,mode+' '+k)
    }
    for(const [key,pair] of Object.entries(colors)){
      if(key.startsWith('--shiki-token-')||key.startsWith('--dsw-alias-json-tree-')||key==='--shiki-foreground')
        assert.ok(contrast(pair[mode],bg)>=4.5,mode+' '+key)
    }
    assert.ok(contrast(token('button-contrast-fill'),token('label-primary-inverted'))>=4.5)
  }
})
