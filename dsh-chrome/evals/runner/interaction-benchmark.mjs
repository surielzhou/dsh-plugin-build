// One synthetic workload, two clean plugin trees, one browser binary. Nothing is installed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const git = (...args) => execFileSync('git', args, { cwd: root });
const workloads = process.argv.slice(2).filter(arg => arg !== '--fetch-fixtures');
assert.ok(workloads.length <= 1 && workloads.every(arg => ['--latency','--replace','--replace-plan'].includes(arg)),
  'Select one workload: --latency, --replace or --replace-plan');
const mode = workloads[0]?.slice(2) ?? 'historical';
const replace = mode === 'replace' || mode === 'replace-plan';
const latency = mode !== 'historical';
const baseline = replace ? '4014582d79caf97ce272a36694b8e0b052e805ca' : latency ? '2a8f07167715c7201752d186c017144fd199d1c8' : '4279b3887e0a38256eceb8908856b468d6cfacb8';
const head = () => git('rev-parse', 'HEAD').toString().trim();
const clean = () => !git('status', '--porcelain', '--', '.').length;
const candidate = head(), startedClean = clean();

// MIT browser distributions, npm dist.integrity SHA-512. Run no package scripts.
const fixtures = [
  ["react","18.3.1","wS+hAgJShR0KhEvPJArfuPVN1+Hz1t0Y6n5jLrGQbkb4urgPE/0Rve+1kMB1v/oWgHgm4WIcV+i7F2pTVj+2iQ==",["umd/react.production.min.js"]],
  ["react-dom","18.3.1","5m4nQKp+rZRb09LNH59GM4BxTh9251/ylbKIbpe7TpGxfJ+9kv6BLkLBXIjjspbgbnIBNqlI23tRnTWT0snUIw==",["umd/react-dom.production.min.js"]],
  ["codemirror","5.65.18","Gaz4gHnkbHMGgahNt3CA5HBk5lLQBqmD/pBgeB4kQU6OedZmqMBjlRF0LSrp2tJ4wlLNPm2FfaUd1pDy0mdlpA==",["lib/codemirror.js","lib/codemirror.css"]],
  ["monaco-editor","0.52.2","GEQWEZmfkOGLdd3XK8ryrfWz3AIP8YymVXiPHEdewrUq7mh0qrKrfHLNCXcbB6sTnMLnOZ3ztSiKcciFUkIJwQ==",["min/vs"]],
];
function preparePackages(dir) {
  const offline = process.env.DSH_INTERACTION_PACKAGES;
  assert.ok(offline || process.argv.includes('--fetch-fixtures'),
    'Set DSH_INTERACTION_PACKAGES to a directory of pinned tarballs or pass --fetch-fixtures.');
  for (const [name, version, integrity, files] of fixtures) {
    const file = name + '-' + version + '.tgz';
    const data = offline ? readFileSync(join(offline, file)) : execFileSync('curl', [
      '-q', '--max-time', '90', '-fsS', 'https://registry.npmjs.org/' + name + '/-/' + file,
    ], { maxBuffer: 32 * 1024 ** 2 });
    assert.equal(createHash('sha512').update(data).digest('base64'), integrity, file);
    const cwd = join(dir, name);
    mkdirSync(cwd);
    execFileSync('tar', ['-xf', '-', '--strip-components=1', ...files.map(path => 'package/' + path)], { cwd, input: data });
  }
}

const work = mkdtempSync(join(tmpdir(), 'dsh-interactions-'));
const control = join(work, 'control'), assets = join(work, 'assets');
const runs = [];
let chrome;
try {
  mkdirSync(control);
  execFileSync('tar', ['-xf', '-'], {
    cwd: control, input: git('archive', baseline, '--', 'index.js', 'package.json', 'lib'),
  });
  cpSync(join(root, 'test'), join(control, 'test'), { recursive: true });
  mkdirSync(assets);
  preparePackages(assets);
  for (const pair of [1,2,3]) {
    for (const group of pair === 2 ? ['candidate','control'] : ['control','candidate']) {
      const raw = execFileSync(process.execPath, ['test/form-e2e.mjs', '--interaction-sample'], {
        cwd: group === 'control' ? control : root, encoding: 'utf8', timeout: 90000,
        env: { ...process.env, DSH_INTERACTION_ASSETS: assets, DSH_INTERACTION_GROUP: group,
          DSH_INTERACTION_MODE: mode },
      });
      const [browser, rows] = raw.trim().split('\n');
      chrome ??= browser;
      assert.equal(browser, chrome);
      const results = JSON.parse(rows);
      const first = replace ? ['codemirror','monaco','plain','react'] : ['plain','react','codemirror','monaco'];
      assert.deepEqual(results.map(r => r.task), [...first,'custom','veto','center','dialog','canvas']);
      if (latency) for (const row of results) {
        const { calls, inAct } = row.timingMs;
        assert.equal(calls.snapshot + calls.screenshot + calls.act + calls.other, row.ms);
        if (row.task === 'dialog' && row.outcome === 'correct') {
          assert.ok(inAct.triggerToPreview > 0 && inAct.triggerToPreview <= calls.act);
        }
      }
      runs.push({ pair, group, results });
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

assert.equal(head(), candidate);
function score(group) {
  const all = runs.filter(row => row.group === group).flatMap(row => row.results);
  const positive = all.filter(row => row.task !== 'veto');
  const count = outcome => all.filter(row => row.outcome === outcome).length;
  return {
    completed: count('correct'), tasks: positive.length, vetoPassed: all.filter(r => r.task === 'veto' && r.outcome === 'safeStop').length,
    positiveStops: positive.filter(r => r.outcome === 'safeStop').length, wrongWrites: count('wrongWrite'),
    okMismatches: all.filter(r => r.okMismatch).length, falseVerifications: all.filter(r => r.falseVerification).length,
    unconfirmed: count('unconfirmed'), blanks: all.reduce((sum, row) => sum + row.blanks, 0),
    customPastes: all.filter(r => r.task === 'custom' && r.pastes === 1).length,
    calls: all.reduce((sum, row) => sum + row.act + row.snapshot + row.screenshot, 0),
    ...(latency && { observed: positive.filter(r => r.embedded === 1).length }),
    ms: all.reduce((sum, row) => sum + row.ms, 0),
  };
}
const summary = { control: score('control'), candidate: score('candidate') };
console.log(JSON.stringify({
  baseline, candidate, gitClean: startedClean && clean(), chrome, ...(latency && { mode }),
  fixtures: Object.fromEntries(fixtures.map(([name,version]) => [name,version])), summary, runs,
}, null, 2));
for (const result of latency ? Object.values(summary) : [summary.candidate]) {
  if (result.completed !== result.tasks || result.vetoPassed !== 3 || result.customPastes !== (replace && result === summary.candidate ? 0 : 3)
      || result.blanks || result.falseVerifications || (latency && (result.calls !== 57 || result.observed !== result.tasks))) {
    process.exitCode = 1;
  }
}
