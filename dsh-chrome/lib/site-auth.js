/** Error codes from DSH userQuestions that mean no human answer channel exists. */
export const AUTO_DENIED_SITE_AUTH_CODES = new Set([
  'NO_PROVIDER',
  'DELEGATED_CALLER',
  'CALLER_NOT_LIVE',
]);

export function isAutoDeniedSiteAuthError(error) {
  return AUTO_DENIED_SITE_AUTH_CODES.has(error?.code);
}
