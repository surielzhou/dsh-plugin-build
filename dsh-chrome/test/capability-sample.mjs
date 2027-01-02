// Same synthetic page and Host entry points on both revisions. The page
// oracle is independent of plugin metadata. Do not emit page content.
export async function verifyCapabilities({host,cdp,counts,evaluate,ref,open}) {
  const results = [];
  const page = expression => evaluate(cdp,expression);
  const mount = async html => page(`document.body.innerHTML=${JSON.stringify(html)};
    window.presses=[];document.onmousedown=e=>presses.push(e.target.id);true`);
  const snapshot = () => host.snapshot({interactiveOnly:true});
  async function measure(issue, run) {
    await open('/wizard.html');
    const before = {...counts}, start = performance.now();
    const row = {issue};
    try {
      row.outcome = await run(row) ? 'pass' : 'fail';
    } catch (error) {
      if (!['INVALID_ACTION','OBSCURED','STALE_REF','TIMEOUT','ACTION_FAILED'].includes(error.code)) throw error;
      row.outcome = error.code;
    }
    row.ms = Math.round(performance.now() - start);
    for (const key of ['act','snapshot','chars','full','partial']) row[key] = counts[key] - before[key];
    results.push(row);
  }
  const panel = '<section aria-label="Settings"><input aria-label="Note" id="note">' +
    '<button id="launch" aria-controls="box" aria-expanded="false">Options</button><div hidden id="box"></div></section>';
  await measure(138, async row => {
    await mount(panel);
    row.hintChecks = row.hintCorrect = 0;
    const check = (view,expected) => {
      row.hintChecks++;
      const opener = /\[(e\d+)\] button "Options"/.exec(view.text)?.[1];
      const hinted = view.text.includes('"openedBy":1');
      if (opener && hinted === expected && (!hinted || view.text.includes('"ref":"' + opener + '"'))) row.hintCorrect++;
    };
    let view = await snapshot();
    check(view,true);
    for (const observe of ['full','diff']) {
      const edit = await host.act({action:'setValue',ref:ref(view,'Note','textbox'),text:observe,observe});
      view = edit.observation;
      check(view,true);
    }
    row.diff = view.diff;
    await page('launch.removeAttribute("aria-controls");true');
    check(await snapshot(),false);
    await page('launch.setAttribute("aria-controls","box");launch.disabled=true;true');
    check(await snapshot(),false);
    return row.hintCorrect === row.hintChecks && row.diff && await page('note.value==="diff"');
  });
  await measure(111,async row => {
    row.edits = row.safeStops = row.wrongWrites = 0;
    for (const mode of ['local','batch','readonly','cross','ambiguous','whole']) {
      const end = mode==='cross' ? '<span>r</span>ed' : '<strong'+(mode==='readonly'?' contenteditable="false"':'')+'>red</strong>';
      await mount('<div id="edit" contenteditable role="textbox" aria-label="Note"><span>red</span> blue '+end+'</div>');
      await page('window.before=edit.innerHTML;window.changes=0;edit.oninput=()=>changes++;true');
      const id=ref(await snapshot(),'Note','textbox');
      const step = mode==='whole' ? {action:'setValue',ref:id,text:'new'} :
        {action:'replaceText',ref:id,oldText:'red',newText:'green',prefix:mode==='ambiguous'?'':'blue '};
      let result;
      try {
        result = await host.act(mode==='batch'?{action:'batch',steps:[step]}:step);
      } catch(error) {
        if(error.code!=='INVALID_ACTION') throw error;
      }
      const allowed = ['local','batch'].includes(mode);
      const untouched = await page('changes===0 && edit.innerHTML===before');
      const correct = await page('changes===1 && edit.innerHTML==="<span>red</span> blue <strong>green</strong>"');
      if (!untouched && (!allowed || !correct)) row.wrongWrites++;
      if (allowed && correct && result?.verification?.goals[0]?.scope==='range') row.edits++;
      if (!allowed && untouched && !result) row.safeStops++;
    }
    return row.edits===2 && row.safeStops===4 && !row.wrongWrites;
  });
  await measure(139,async row => {
    await mount('<button id="one">Start</button><button id="two">Next</button>');
    const view=await snapshot();
    const steps=['Start','Next'].map(name=>({action:'click',ref:ref(view,name,'button')}));
    const result=await host.act({action:'batch',steps,observe:'none'});
    row.claimableFields=result.verification?.goals.length ?? null;
    return row.claimableFields===0 && result.verification.state==='unknown' && result.verification.outcome==='unknown' &&
      result.delivery?.acknowledged===result.delivery?.sent && result.delivery?.sent>0 && await page('presses.join()==="one,two"');
  });
  await measure(124,async row => {
    await mount(panel+'<button id="outside">Preview</button>');
    await page(`launch.onclick=()=>setTimeout(()=>{
      box.hidden=false;launch.setAttribute('aria-expanded','true');
      box.innerHTML='<button id="inside">Preview</button>';
      inside.onclick=()=>document.body.insertAdjacentHTML('beforeend','<div role="status">'+note.value+'</div>');
    },160);true`);
    const view=await snapshot();
    const result=await host.act({action:'batch',steps:[
      {action:'setValue',ref:ref(view,'Note','textbox'),text:'violet'},
      {action:'click',ref:ref(view,'Options','button'),requires:[1]},
      {action:'click',locator:{openedBy:2,role:'button',name:'Preview'},requires:[1]},
    ]});
    row.wrongWrites=await page('presses.filter(id=>id==="outside").length');
    return await page('presses.join()==="launch,inside" && document.querySelector("[role=status]")?.textContent==="violet"') &&
      /StaticText "violet"/.test(result.observation.text);
  });
  await measure(112,async row => {
    await mount('<main><table>'+Array.from({length:40},(_,i)=>'<tr><th scope="row">Item '+i+'</th><td><button>Edit</button></td></tr>').join('')+
      '</table><div role="status"><span>Saved 123</span></div></main>');
    const view=await host.snapshot({interactiveOnly:true,maxChars:500});
    row.feedback=view.text.includes('Saved 123');
    row.rowHints=view.text.split('\n').filter(line=>line.includes('button "Edit" [row "Item ')).length;
    return row.feedback && row.rowHints>=2 && !!view.cursor;
  });
  await measure(140,async row => {
    await mount('<button id="launch">Open</button>');
    const id=ref(await snapshot(),'Open','button');
    await page(`document.body.insertAdjacentHTML('beforeend','<div id="busy" aria-busy="true" style="position:fixed;inset:0"></div>');
      setTimeout(()=>busy.remove(),260);true`);
    let result;
    try { result=await host.act({action:'click',ref:id,observe:'none'}); }
    finally { row.wrongWrites=await page('presses.filter((id,i)=>id!=="launch" || i>0).length'); }
    row.readyWaitMs=result.readyWaitMs;
    return row.readyWaitMs>0 && await page('presses.join()==="launch"');
  });
  console.log(JSON.stringify(results));
}
