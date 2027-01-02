// The same harness runs against the pinned control and the candidate.
// Only fixed, synthetic inputs are passed to this independent DOM oracle.
import { mount } from './blind-choices.mjs';
import { fixture } from './blind-editor.mjs';

export async function verifySample({host,cdp,counts,evaluate,ref,open}) {
  const page = expression => evaluate(cdp,expression);
  const snapshot = () => host.snapshot({interactiveOnly:true});
  const results = [];
  async function measure(issue, initialize, run) {
    await open('/wizard.html');
    await page(initialize);
    const start = performance.now(), before = {...counts};
    let outcome;
    try { outcome = (await run()) ? 'pass' : 'unconfirmed'; }
    catch (err) {
      if (!['STALE_REF','STALE_STATE','OBSCURED','TIMEOUT','INVALID_ACTION','ACTION_FAILED'].includes(err.code)) throw err;
      outcome = err.code;
    }
    const delta = Object.fromEntries(Object.entries(before).map(([key,value])=>[key,counts[key]-value]));
    results.push({issue,outcome,ms:Math.round(performance.now()-start),...delta});
  }
  await measure(108,`(${mount})("tags")`,async()=>{
    await host.act({action:'choose',ref:ref(await snapshot(),'Colors','combobox'),option:'Blue'});
    return page(`Array.from(document.querySelector("#tags").children,n=>n.firstChild.textContent).join(',')==='Red,Blue'`);
  });
  await measure(109,`(${mount})("first")`,async()=>{
    const view=await snapshot();
    try { await host.act({action:'click',ref:ref(view,'A','checkbox')}); return false; }
    catch(error) { if(error.code!=='OBSCURED') throw error; }
    await host.act({action:'click',ref:ref(view,'Other','button')});
    return page("presses.join(',')==='other'");
  });
  await measure(110,`document.querySelector('main').innerHTML='<button id="route">Detail</button>';
    window.clicked=0;route.onclick=()=>{window.clicked++;history.pushState(null,'','?detail');route.textContent='Entered'};true`,async()=>{
    const answer=await host.act({action:'click',ref:ref(await snapshot(),'Detail','button'),observe:'diff'});
    return answer.url.endsWith('?detail') && answer.observation.text.includes('Entered') && await page('clicked===1');
  });
  await measure(111,`(${fixture})("monaco")`,async()=>{
    const text=Array.from({length:21},(_,i)=>'Line '+i).join('\n');
    await host.act({action:'type',clear:true,text,ref:ref(await snapshot(),'Source','textbox')});
    const [actual,writes,other,proxy]=await page('editorEvidence()');
    return actual===text && writes===1 && other==='untouched' && proxy===0;
  });
  await measure(112,`document.querySelector('main').innerHTML='<form>'+'<input aria-label="Archive">'.repeat(480)
    +'</form><form><button type="button" id="now">Current step</button></form>';now.focus();true`,async()=>{
    const first=await host.snapshot({maxChars:500});
    return first.truncated && first.text.includes('Current step');
  });
  await measure(113,`document.querySelector('main').innerHTML='<button id="validate">Validate</button>';
    window.clicked=0;validate.onclick=()=>{
      window.clicked++;validate.setAttribute('aria-busy','true');
      setTimeout(()=>{validate.textContent='Validated';validate.removeAttribute('aria-busy')},380)
    };true`,async()=>{
    const result=await host.act({action:'click',ref:ref(await snapshot(),'Validate','button'),observe:'full'});
    return result.observation.text.includes('Validated') && await page('clicked===1');
  });
  console.log(JSON.stringify(results));
}
