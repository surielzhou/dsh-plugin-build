// Compare the same isolated Chrome tasks without changing a checkout or a DSH profile.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const git = (...args) => execFileSync('git',args,{cwd:root});
const baseline = '31fd55a5a4746fc3e41ea0878d956759547473e8';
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
      const raw=execFileSync(process.execPath,['test/form-e2e.mjs','--blind','--case=sample'],{
        cwd:group==='control'?control:root,encoding:'utf8',timeout:60000,
      });
      const [version,rows]=raw.trim().split('\n');
      chrome ??= version;
      assert.equal(version,chrome);
      const results=JSON.parse(rows);
      assert.deepEqual(results.map(r=>r.issue),[108,109,110,111,112,113]);
      runs.push({pair,group,results});
    }
  }
} finally {
  rmSync(control,{recursive:true,force:true});
}
assert.equal(git('rev-parse','HEAD').toString().trim(),candidate);
const passed = group => runs.filter(r=>r.group===group).flatMap(r=>r.results).filter(r=>r.outcome==='pass').length;
const summary = {control:passed('control'),candidate:passed('candidate'),perGroup:18};
console.log(JSON.stringify({baseline,candidate,gitClean:clean && !dirty(),chrome,summary,runs},null,2));
if(summary.candidate!==summary.perGroup) process.exitCode=1;
