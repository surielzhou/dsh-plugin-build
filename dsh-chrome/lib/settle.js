// Fixed, read-only probe in the document. Never return page content, use
// arbitrary selectors from the caller, or treat quiet as task completion.
function observeQuiet(href, initialWindow, verifiedEdit) {
  if (location.href !== href) return 'changed';
  return new Promise(resolve => {
    let quiet, updated = false;
    const visible = selector => Array.from(document.querySelectorAll(selector)).some(el =>
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    function finish(result) {
      observer.disconnect();
      document.removeEventListener('readystatechange', reset);
      clearTimeout(quiet);
      clearTimeout(limit);
      resolve(location.href === href ? result : 'changed');
    }
    function sample() {
      if (document.readyState === 'loading' || visible('[aria-busy="true"]')) return;
      // A portal may be a sibling of the old form. A scoped AX query
      // around the trigger cannot tell us about its new controls.
      const popup = visible('dialog[open], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], :popover-open, [aria-modal="true"]');
      finish(updated || popup ? 'widen' : 'quiet');
    }
    function reset() {
      updated = true;
      clearTimeout(quiet);
      quiet = setTimeout(sample, 100);
    }
    const observer = new MutationObserver(reset);
    const limit = setTimeout(() => finish('busy'), 500);
    document.addEventListener('readystatechange', reset);
    observer.observe(document, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['hidden','open','aria-hidden','aria-expanded','aria-busy','aria-modal','class','style','role'],
    });
    // Automatic text readback has already waited for navigation and checked
    // the value. Retain the late-update window for asynchronous feedback.
    const staticField = verifiedEdit && document.readyState === 'complete'
      && document.activeElement?.matches('textarea, input:is(:not([type]),[type="text"],[type="tel"],[type="url"])')
      && !document.querySelector(
        '[aria-busy="true"],[aria-live],[role="status"],[role="alert"],[role="progressbar"],' +
        'dialog,[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-modal="true"],[popover],' +
        ':focus:is([aria-controls],[aria-expanded],[aria-haspopup],[aria-autocomplete],[list],[role="combobox"])'
      );
    if (initialWindow && !staticField) quiet = setTimeout(sample, initialWindow);
    else sample();
  });
}

export async function settleSpa({binding, tabId, url, signal, timeoutMs, dispatchedAt, verifiedEdit}) {
  // Click/type/key already spend 250 ms looking for navigation. Cover
  // late updates without appending a second full wait to every action.
  const elapsed = Number.isFinite(dispatchedAt) ? Date.now() - dispatchedAt : 0;
  const initialWindow = Math.max(0, Math.min(100, 300 - elapsed));
  try {
    const { result } = await binding.send('cdp', { tabId, method: 'Runtime.evaluate', params: {
      expression: `(${observeQuiet})(${JSON.stringify(url)},${initialWindow},${!!verifiedEdit && elapsed >= 250})`, awaitPromise: true, returnByValue: true,
    } }, { signal, timeoutMs: Math.min(timeoutMs, 800) });
    const status = result?.result?.value;
    return !result?.exceptionDetails && ['quiet','widen','busy','changed'].includes(status) ? status : 'busy';
  } catch (error) {
    // An inactive tab may throttle JS timers. Its read still requires the
    // complete post-probe grant, document and version checks in observePage.
    if (['TIMEOUT','CDP_COMMAND_FAILED'].includes(error?.code)) return 'busy';
    throw error;
  }
}
