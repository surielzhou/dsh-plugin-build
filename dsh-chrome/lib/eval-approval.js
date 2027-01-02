import { ChromeBridgeError } from './errors.js';

// Hints for the human approver only. Absence of a match never grants access.
const signals = [
  ['click', /\bclick\b['"\x60\]\s?.]*\(/i],
  ['submit', /\b(?:requestSubmit|submit)\b['"\x60\]\s?.]*\(/i],
  ['network', /\b(?:fetch|sendBeacon|XMLHttpRequest|WebSocket)\b/i],
  ['value', /\b(?:value|checked|selected|selectedIndex)\b['"\x60\]\s]*[+?&|]*=(?!=|>)/i],
  ['DOM', /\b(?:dispatchEvent|setAttribute|insertAdjacentHTML|replaceChildren|innerHTML|textContent|appendChild|removeChild)\b/i],
  ['navigation', /\b(?:location|history|window\s*\.\s*open)\b/i],
];

export function evalRequest(args) {
  if (typeof args.expression !== 'string' || !args.expression.trim()) {
    throw new ChromeBridgeError('INVALID_ARGS', 'chrome_eval requires a non-empty expression.');
  }
  if (args.summary !== undefined && (typeof args.summary !== 'string' || !args.summary.trim()
      || args.summary.length > 120 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(args.summary))) {
    throw new ChromeBridgeError('INVALID_ARGS', 'Give a single-line summary of the intended action and target (1–120 characters).');
  }
  // Capture the exact script and options before the first approval or await.
  return { ...args };
}

export function evalApproval({ expression, summary }, tabId, site) {
  const risks = signals.filter(([,pattern]) => pattern.test(expression)).map(([name]) => name);
  const purpose = summary?.trim() || '(unspecified / 未提供)';
  const target = 'Tab ' + tabId + ' · ' + site;
  const preview = expression.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').slice(0, 200);
  const sample = preview + (expression.length > preview.length ? '…' : '');
  return {
    en: 'Agent intent: ' + purpose + '\nPossible effects: ' + (risks.join(', ') || 'unknown')
      + ' (heuristic only). Check target and scope.\n' + target + '\nJS preview: ' + sample,
    zh: '模型说明：' + purpose + '\n可能的副作用：' + (risks.join('、') || '未知')
      + '。仅为提示，请核实目标与授权范围。\n' + target + '\n脚本预览：' + sample,
  };
}
