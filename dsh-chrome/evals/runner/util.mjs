import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateAssertions } from './trace.mjs';

export const runnerDir = path.dirname(fileURLToPath(import.meta.url));
export const evalsDir = path.resolve(runnerDir, '..');
export const pluginRoot = path.resolve(evalsDir, '..');
export const repoRoot = path.resolve(pluginRoot, '..');
export const casesDir = path.join(evalsDir, 'cases');
export const casesetsDir = path.join(evalsDir, 'casesets');
export const runsDir = path.join(evalsDir, 'runs');
export const reportsDir = path.join(evalsDir, 'reports');
export const CURRENT_CASESET = 'v26';

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

export function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function loadCaseset(name = CURRENT_CASESET) {
  const file = path.join(casesetsDir, `${name}.json`);
  const raw = fs.readFileSync(file);
  const manifest = JSON.parse(raw);
  const manifestSha = sha256Hex(raw);
  if (manifest.agentAssertions !== undefined) {
    validateAssertions(manifest.agentAssertions, name + '.agentAssertions');
  }
  const seen = new Set();
  for (const entry of manifest.cases ?? []) {
    if (seen.has(entry.id)) throw new Error(`duplicate id in caseset: ${entry.id}`);
    seen.add(entry.id);
    const c = loadCase(entry.id);
    const actual = sha256Hex(fs.readFileSync(path.join(casesDir, entry.id, 'case.json')));
    if (actual !== entry.sha256) throw new Error(`case hash mismatch: ${entry.id}`);
    for (const key of ['version', 'kind', 'bucket']) {
      if (c[key] !== entry[key]) throw new Error(`manifest ${key} mismatch for ${entry.id}`);
    }
  }
  return { manifest, manifestSha, file };
}

export function loadCase(id) {
  const dir = path.join(casesDir, id);
  const file = path.join(dir, 'case.json');
  const c = readJson(file);
  if (c.id !== id) throw new Error(`case id ${c.id} does not match directory ${id}`);
  if (!c.version || !c.kind || !c.bucket) throw new Error(`case ${id} missing version/kind/bucket`);
  if (c.kind !== 'script' && c.kind !== 'agent') throw new Error(`case ${id}: bad kind ${c.kind}`);
  if (c.kind === 'script' && !c.scriptFile) throw new Error(`script case ${id} has no scriptFile`);
  if (c.kind === 'agent') {
    if (typeof c.prompt !== 'string' || c.prompt.length === 0) throw new Error(`agent case ${id} has no prompt`);
    validateAssertions(c.assertions, id + '.assertions');
  }
  return { ...c, _dir: dir };
}

export function listCaseIds() {
  return fs.readdirSync(casesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((id) => fs.existsSync(path.join(casesDir, id, 'case.json')))
    .sort();
}

export function validateAll(casesetName = CURRENT_CASESET) {
  const { manifest, manifestSha } = loadCaseset(casesetName);
  const ids = manifest.cases.map((c) => c.id);
  const byBucket = {};
  for (const id of ids) {
    const c = loadCase(id);
    byBucket[c.bucket] = (byBucket[c.bucket] ?? 0) + 1;
    if (c.kind === 'script' && !fs.existsSync(path.resolve(pluginRoot, c.scriptFile))) {
      throw new Error(`scriptFile missing for ${id}: ${c.scriptFile}`);
    }
  }
  for (const bucket of ['l1_script', 'positive_browser_execution', 'permission_boundary', 'negative']) {
    if (!byBucket[bucket]) throw new Error(`bucket ${bucket} is empty in ${casesetName}`);
  }
  const testDir = path.join(pluginRoot, 'test');
  const testFiles = fs.readdirSync(testDir).filter((f) => f.endsWith('.test.mjs')).sort();
  const scriptFiles = manifest.cases
    .filter((c) => c.kind === 'script')
    .map((entry) => {
      const c = loadCase(entry.id);
      const cwd = path.resolve(pluginRoot, c.scriptFile);
      if (!cwd.startsWith(testDir + path.sep)) throw new Error(`L1 script must live under test/: ${c.id}`);
      return path.relative(testDir, cwd);
    })
    .sort();
  for (const file of testFiles) {
    if (!scriptFiles.includes(file)) throw new Error(`L1 caseset ${casesetName} is missing test/${file}`);
  }
  for (const file of scriptFiles) {
    if (!testFiles.includes(file)) throw new Error(`L1 caseset ${casesetName} references a non-test script: ${file}`);
  }
  return { manifest, manifestSha, byBucket };
}

export function makeRunId(label, caseId, repeat = 1) {
  const now = new Date().toISOString().replace(/[:.]/g, '-');
  return `${label}__${caseId}__r${repeat}__${now}__${process.pid}`;
}

export function getDshHome() {
  return process.env.DSH_HOME ?? path.join(process.env.HOME ?? '', '.dsh');
}

export function getEvalProfileDir() {
  const name = process.env.DSH_CHROME_EVAL_PROFILE ?? 'dsh-chrome-eval';
  return path.join(getDshHome(), 'profiles', name);
}

export function evalStateFile() {
  const dir = path.resolve(getEvalProfileDir());
  const suffix = crypto.createHash('sha256').update(dir).digest('hex').slice(0, 16);
  return {
    profileDir: dir,
    suffix,
    file: path.join(getDshHome(), 'storages', `dsh_chrome_bridge_${suffix}.json`),
    unitName: `dsh_chrome_bridge_${suffix}`,
  };
}
