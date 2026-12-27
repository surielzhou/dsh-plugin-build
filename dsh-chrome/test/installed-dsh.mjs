// Optional desktop check. Exercise DSH's bundle loader in a disposable
// directory, without starting a second bridge or editing a live profile.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire, registerHooks } from 'node:module';

export async function checkInstalledDsh() {
  const plugin = fileURLToPath(new URL('../', import.meta.url));
  const manifest = JSON.parse(fs.readFileSync(path.join(plugin, 'package.json'), 'utf8'));
  const installDir = process.env.DSH_INSTALL_DIR || path.resolve(path.dirname(process.execPath),
    '../Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh');
  const anchor = path.join(installDir, 'package.json');
  const cli = JSON.parse(fs.readFileSync(anchor, 'utf8'));
  assert.equal(cli.name, '@deepseek-ai/dsh');
  await checkDesktopLoader(anchor, cli.version, plugin, manifest);
  const peers = new Set(Object.keys(manifest.peerDependencies));
  return registerHooks({
    resolve(specifier, context, next) {
      return next(specifier, peers.has(specifier) ? { ...context, parentURL: pathToFileURL(anchor).href } : context);
    },
  });
}

// The loader API is specific to the installed DSH release. Keep it outside
// the plugin and the portable tests, and report API drift before creating a profile.
async function checkDesktopLoader(anchor, version, plugin, manifest) {
  const loader = createRequire(anchor).resolve('@deepseek-ai/dsh-app-boot');
  const boot = await import(pathToFileURL(loader).href);
  for (const name of ['getDshRuntimeVersion', 'resolveProfileDir', 'initProfile', 'loadProfile',
    'composeEntries', 'evaluatePluginCompatibility']) {
    assert.equal(typeof boot[name], 'function', `DSH ${version} loader lacks ${name}. Update the installed-dsh test.`);
  }
  assert.equal(boot.getDshRuntimeVersion(), version);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chrome-check-'));
  try {
    const dir = boot.resolveProfileDir('chrome-check', home);
    boot.initProfile(dir, [manifest.name]);
    fs.mkdirSync(path.join(dir, 'node_modules'));
    fs.symlinkSync(plugin, path.join(dir, 'node_modules', manifest.name), 'dir');
    const profile = boot.loadProfile('dsh', 'chrome-check', anchor, home);
    assert.deepEqual(profile.skippedBundles, []);
    const entries = boot.composeEntries(profile.layers.map(layer => layer.patches));
    assert.ok(entries.some(e => e.name === manifest.name && !e.disabled));
    for (const supported of ['0.3.0-rc.5', '0.4.0-rc.1']) {
      assert.equal(boot.evaluatePluginCompatibility(manifest, {}, supported), undefined);
    }
    assert.ok(boot.evaluatePluginCompatibility(manifest, {}, '0.5.0-rc.1'));
    console.log('DSH_BUNDLE_OK', version, manifest.engines.dsh);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}
