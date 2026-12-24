/** Error helpers for the dsh-chrome Host plugin. */

// The Host resolves DSH's own packages. The fallback to Error keeps standalone
// unit tests (which do not boot DSH's module resolver) runnable.
let HarnessBase = Error;
try {
  const dshLlm = await import('@deepseek-ai/dsh-llm');
  if (dshLlm.HarnessError) HarnessBase = dshLlm.HarnessError;
} catch {
  // Fall through to Error for a plain-Node import.
}

/**
 * Stable-code error carried through DSH tool failures. The codes are part of
 * the spec contract (section 8.3) and must stay machine-readable for the model.
 */
export class ChromeBridgeError extends HarnessBase {
  /**
   * @param {string} code
   * @param {string} message
   * @param {{ hint?: string, retryable?: boolean, cause?: unknown }=} options
   */
  constructor(code, message, options = {}) {
    super(message, code);
    this.name = 'ChromeBridgeError';
    this.code = code;
    if (options.hint !== undefined) this.hint = options.hint;
    this.retryable = Boolean(options.retryable);
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

export function toToolErrorInfo(error, fallbackCode = 'INTERNAL') {
  const code = typeof error?.code === 'string' && error.code.length > 0 ? error.code : fallbackCode;
  return {
    name: error?.name ?? 'ChromeBridgeError',
    code,
  };
}

export function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
