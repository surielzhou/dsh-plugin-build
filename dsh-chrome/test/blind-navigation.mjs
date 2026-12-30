import assert from 'node:assert/strict';

export async function verifyNavigation({ host, cdp, evaluate, ref, open }) {
  const page = expression => evaluate(cdp, expression);
  for (const kind of ['link','route','delayed']) {
    await open('/wizard.html');
    await page(`(() => {
      const kind = '${kind}';
      const target = document.createElement(kind === 'link' ? 'a' : 'button');
      target.textContent = 'Open detail';
      const url = '/wizard.html?to=' + kind;
      if (kind === 'link') target.href = url;
      sessionStorage.setItem('count','0');
      target.onclick = () => {
        sessionStorage.setItem('count', Number(sessionStorage.getItem('count')) + 1);
        const go = () => {
          history.pushState({},'',url);
          document.querySelector('main').textContent = 'New detail';
        };
        if (kind === 'route') go();
        if (kind === 'delayed') setTimeout(go,275);
      };
      document.querySelector('main').replaceChildren(target);
      return true;
    })()`);
    const start = await host.snapshot({ interactiveOnly:true });
    const target = ref(start,'Open detail');
    const result = await host.act({action:'click',ref:target,observe:'diff'});
    assert.equal(result.navigated,true,kind);
    assert.equal(result.url,await page('location.href'));
    assert.ok(result.url.endsWith('?to='+kind));
    assert.equal(result.observation.url,result.url);
    assert.ok(result.refsInvalidated && result.observation.snapshotId !== start.snapshotId);
    assert.equal(await page("sessionStorage.getItem('count')"),'1');
    await assert.rejects(host.act({action:'click',ref:target}),{code:'STALE_REF'});
  }
  await open('/wizard.html');
  await host.snapshot();
  const outcome = await host.navigateFixture();
  assert.ok(outcome.navigated && outcome.refsInvalidated && outcome.resultKnown === false);
  assert.ok(outcome.url.endsWith('?to=eval'));
  assert.equal(await page("sessionStorage.getItem('evalCount')"),'1');
  console.log('BLIND_NAVIGATION_OK');
}
