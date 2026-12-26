/**
 * Lifecycle helpers for registrations that return their own disposer.
 * Kept dependency-free so the L1 contract test can exercise mount/unmount
 * without booting DSH's runtime module resolver.
 */

/**
 * Register the dsh-chrome system prompt section through ctx.effect so its
 * disposer is called when the plugin is disabled, unloaded or reloaded.
 *
 * @param {object} ctx
 * @param {object} section
 */
export function registerSystemPromptSection(ctx, section) {
  return ctx.effect(() => ctx.systemPrompt.section(section), 'dsh-chrome: system prompt');
}
