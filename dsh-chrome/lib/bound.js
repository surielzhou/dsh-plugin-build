/** Bounded JSON serialization for high-risk tool results. */

/**
 * Keep the canonical tool value lossless JSON, but replace an oversized result
 * with a bounded JSON text preview (string) instead of dumping megabytes into
 * model context.
 * @param {unknown} value
 * @param {number} maxChars
 */
export function boundJsonValue(value, maxChars = 12000) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    text = undefined;
  }
  if (text === undefined) text = JSON.stringify(String(value));
  if (text.length > maxChars) {
    return {
      value: text.slice(0, maxChars),
      text: text.slice(0, maxChars),
      truncated: true,
      originalLength: text.length,
    };
  }
  return { value: JSON.parse(text), text, truncated: false };
}
