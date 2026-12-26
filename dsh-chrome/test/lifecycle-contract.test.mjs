import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerSystemPromptSection } from '../lib/lifecycle.js';

// A fake ctx with the same disposal contract as DSH's Cordis context:
// ctx.effect(callback) stores callback's returned disposer and runs it on
// plugin disable/unload; systemPrompt.section returns its own unsubscribe.
const sections = new Map();
const effects = [];
let effectRuns = 0;
const ctx = {
  effect(callback, label) {
    effectRuns += 1;
    const dispose = callback();
    effects.push({ label, dispose });
    return dispose;
  },
  systemPrompt: {
    section(section) {
      sections.set(section.name, section);
      return () => { sections.delete(section.name); };
    },
  },
};

registerSystemPromptSection(ctx, { name: 'plugin:dsh-chrome', order: 160, text: 'prompt' });
assert.equal(effectRuns, 1, 'system prompt registration must go through ctx.effect');
assert.equal(sections.has('plugin:dsh-chrome'), true);
assert.match(effects.at(-1).label, /system prompt/i);

// Simulate plugin disable / unload: the effect disposer must remove the section.
for (const { dispose } of effects.toReversed()) dispose();
assert.equal(sections.has('plugin:dsh-chrome'), false, 'system prompt section leaked after unload');

// Keep the entry point honest: it must use the lifecycle helper, not a bare
// ctx.systemPrompt.section(...) call that discards its disposer.
const source = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
assert.match(source, /registerSystemPromptSection\(ctx,\s*\{/);
assert.doesNotMatch(source, /ctx\.systemPrompt\.section\(/);

console.log('LIFECYCLE_CONTRACT_OK');
