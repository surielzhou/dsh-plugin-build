// Compare the same isolated Chrome tasks without changing a checkout or a DSH profile.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const git = (...args) => execFileSync('git',args,{cwd:root});
const capabilities = process.argv.includes('--capabilities');
const baseline = capabilities ? 'b2705a2a0e44383da64a99078026508ea16aebab' : '31fd55a5a4746fc3e41ea0878d956759547473e8';
const issues = capabilities ? [138,111,139,124,112,140] : [108,109,110,111,112,113];
const candidate = git('rev-parse','HEAD').toString().trim();
const dirty = () => Boolean(git('status','--porcelain','--','.').length);
const clean = !dirty();
const control = mkdtempSync(join(tmpdir(),'dsh-blind-'));
const runs = [];
let chrome;
try {
  const archive=git('archive',baseline,'--','index.js','package.json','lib');
  execFileSync('tar',['-xf','-'],{cwd:control,input:archive});
  cpSync(join(root,'test'),join(control,'test'),{recursive:true});
  for(const pair of [1,2,3]){
    for(const group of pair===2?['candidate','control']:['control','candidate']){
      const args = capabilities ? ['--capabilities'] : ['--blind','--case=sample'];
      const raw=execFileSync(process.execPath,['test/form-e2e.mjs',...args],{
        cwd:group==='control'?control:root,encoding:'utf8',timeout:60000,
      });
      const [version,rows]=raw.trim().split('\n');
      chrome ??= version;
      assert.equal(version,chrome);
      const results=JSON.parse(rows);
      assert.deepEqual(results.map(r=>r.issue),issues);
      runs.push({pair,group,results});
    }
  }
} finally {
  rmSync(control,{recursive:true,force:true});
}
assert.equal(git('rev-parse','HEAD').toString().trim(),candidate);
const passed = group => runs.filter(r=>r.group===group).flatMap(r=>r.results).filter(r=>r.outcome==='pass').length;
const summary = {control:passed('control'),candidate:passed('candidate'),perGroup:issues.length*3};
if (capabilities) for (const group of ['control','candidate']) {
  const rows = runs.filter(r=>r.group===group).flatMap(r=>r.results);
  const sum = key => rows.reduce((n,r)=>n+(r[key]??0),0);
  const checks = sum('hintChecks');
  summary[group+'Metrics'] = {
    hintChecks:checks, hintCorrect:sum('hintCorrect'), hintAccuracy:checks ? sum('hintCorrect')/checks : null,
    localEdits:sum('edits'), safeStops:sum('safeStops'), wrongWrites:sum('wrongWrites'),
    readyWaitMs:sum('readyWaitMs'), act:sum('act'), snapshot:sum('snapshot'), chars:sum('chars'), ms:sum('ms'),
    byIssue:Object.fromEntries(issues.map(id=>[id,rows.filter(r=>r.issue===id && r.outcome==='pass').length])),
  };
}
console.log(JSON.stringify({baseline,candidate,gitClean:clean && !dirty(),chrome,summary,runs},null,2));
if(summary.candidate!==summary.perGroup) process.exitCode=1;
